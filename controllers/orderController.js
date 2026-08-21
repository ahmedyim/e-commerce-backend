import Order from '../models/Order.js';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import Merchant from '../models/Merchant.js';
import mongoose from 'mongoose';

// ── Valid order status transitions ──────────────────────
const VALID_TRANSITIONS = {
    'pending': ['confirmed', 'cancelled'],
    'confirmed': ['shipped', 'cancelled'],
    'shipped': ['delivered', 'returned'],
    'delivered': ['returned'],
    'cancelled': [],
    'returned': [],
};

/**
 * Validate order status transition
 * Prevents invalid state changes like: delivered -> pending
 */
const validateStatusTransition = (currentStatus, newStatus) => {
    if (currentStatus === newStatus) return true;
    const allowedTransitions = VALID_TRANSITIONS[currentStatus] || [];
    return allowedTransitions.includes(newStatus);
};

/**
 * Run a function inside a MongoDB transaction, retrying on transient
 * transaction errors (e.g. WriteConflict from concurrent updates to
 * the same document). This is what actually makes the "two customers,
 * same product, same instant" case safe under load.
 */
const runInTransactionWithRetry = async (fn, maxRetries = 3) => {
    const session = await mongoose.startSession();
    try {
        let attempt = 0;
        while (true) {
            attempt++;
            session.startTransaction();
            try {
                const result = await fn(session);
                await session.commitTransaction();
                return result;
            } catch (error) {
                await session.abortTransaction();

                const isTransient =
                    error.errorLabels?.includes('TransientTransactionError') ||
                    error.code === 112; // WriteConflict

                if (isTransient && attempt < maxRetries) {
                    // small jittered backoff before retrying
                    await new Promise((r) => setTimeout(r, 50 * attempt + Math.random() * 50));
                    continue;
                }
                throw error;
            }
        }
    } finally {
        session.endSession();
    }
};

/**
 * @desc    Create an order (from cart)
 * @route   POST /api/orders
 * @access  Private
 * @fix     Atomic conditional stock decrement (no decrement-then-undo),
 *          plus automatic retry on transient transaction conflicts.
 */
export const createOrder = async (req, res, next) => {
    if (req.user.role === 'merchant') {
        return res.status(403).json({
            success: false,
            message: 'Merchants cannot place orders. Use your dashboard to manage products and orders instead.',
        });
    }

    try {
        const { shippingAddress, paymentMethod, customerNote } = req.body;

        const result = await runInTransactionWithRetry(async (session) => {
            // Get user's cart
            const cart = await Cart.findOne({ user: req.user._id })
                .populate('items.product')
                .session(session);

            if (!cart || cart.items.length === 0) {
                return { error: { status: 400, message: 'Your cart is empty' } };
            }

            // Build order items from cart and validate all products
            const orderItems = [];
            let itemsTotal = 0;

            for (const cartItem of cart.items) {
                const product = cartItem.product;

                if (!product || !product.isActive) {
                    return {
                        error: {
                            status: 400,
                            message: `Product "${cartItem.product?.name || 'Unknown'}" is no longer available`,
                        },
                    };
                }

                // Note: this is just a fast-fail pre-check for UX.
                // The REAL stock guarantee happens in the atomic
                // findOneAndUpdate below.
                if (product.stock < cartItem.quantity) {
                    return {
                        error: {
                            status: 400,
                            message: `Insufficient stock for "${product.name}". Available: ${product.stock}`,
                        },
                    };
                }

                const itemPrice = product.discountPrice || product.price;

                orderItems.push({
                    product: product._id,
                    name: product.name,
                    image: product.images?.[0]?.url || '',
                    price: itemPrice,
                    quantity: cartItem.quantity,
                    merchant: product.merchant,
                });

                itemsTotal += itemPrice * cartItem.quantity;
            }

            // Calculate totals
            const deliveryFee = req.body.deliveryFee || 0;
            const tax = Math.round(itemsTotal * 0.15 * 100) / 100; // 15% VAT
            const discount = req.body.discount || 0;
            const totalPrice = itemsTotal + deliveryFee + tax - discount;

            if (discount > itemsTotal) {
                return { error: { status: 400, message: 'Discount cannot exceed the order total' } };
            }

            // ── ATOMIC, CONDITIONAL stock decrement ──────────────────
            // findOneAndUpdate with the stock check baked into the FILTER
            // means MongoDB only applies the decrement if enough stock
            // exists at that exact instant. No window where stock can
            // go negative, and nothing to "undo" on failure.
            for (const item of orderItems) {
                const updatedProduct = await Product.findOneAndUpdate(
                    { _id: item.product, stock: { $gte: item.quantity } },
                    { $inc: { stock: -item.quantity } },
                    { new: true, session, runValidators: true }
                );

                if (!updatedProduct) {
                    return {
                        error: {
                            status: 409,
                            message: `Stock depleted for "${item.name}". Another order was placed simultaneously. Please try again.`,
                        },
                    };
                }
            }

            // Create the order
            const order = await Order.create(
                [{
                    user: req.user._id,
                    items: orderItems,
                    itemsTotal,
                    deliveryFee,
                    tax,
                    discount,
                    totalPrice,
                    shippingAddress,
                    paymentMethod,
                    customerNote,
                }],
                { session }
            );

            // Update merchant order counts (ATOMIC)
            const merchantIds = [...new Set(orderItems.map((i) => i.merchant.toString()))];
            for (const merchantId of merchantIds) {
                const merchantItemsTotal = orderItems
                    .filter((i) => i.merchant.toString() === merchantId)
                    .reduce((sum, i) => sum + i.price * i.quantity, 0);

                await Merchant.findByIdAndUpdate(
                    merchantId,
                    { $inc: { totalOrders: 1, totalRevenue: merchantItemsTotal } },
                    { session }
                );
            }

            // Clear the cart (atomic)
            await Cart.updateOne(
                { _id: cart._id },
                { items: [] },
                { session }
            );

            return { order: order[0] };
        });

        if (result.error) {
            return res.status(result.error.status).json({
                success: false,
                message: result.error.message,
            });
        }

        res.status(201).json({
            success: true,
            order: result.order,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get my orders
 * @route   GET /api/orders/my-orders
 * @access  Private
 */
export const getMyOrders = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const filter = { user: req.user._id };
        if (req.query.status) filter.status = req.query.status;

        const aggregatePipeline = [
            { $match: filter },
            { $sort: { createdAt: -1 } },
            { $skip: skip },
            { $limit: limit },
            { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'userDetails' } },
            { $unwind: { path: '$userDetails', preserveNullAndEmptyArrays: true } },
            { $project: { user: { _id: '$userDetails._id', firstName: '$userDetails.firstName', lastName: '$userDetails.lastName', email: '$userDetails.email', phone: '$userDetails.phone' }, items: 1, itemsTotal: 1, deliveryFee: 1, tax: 1, discount: 1, totalPrice: 1, status: 1, createdAt: 1 } }
        ];

        const [orders, total] = await Promise.all([
            Order.aggregate(aggregatePipeline),
            Order.countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            count: orders.length,
            total,
            totalPages: Math.ceil(total / limit),
            currentPage: page,
            orders,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get single order
 * @route   GET /api/orders/:id
 * @access  Private (owner / admin / merchant involved)
 */
export const getOrder = async (req, res, next) => {
    try {
        const order = await Order.findById(req.params.id)
            .populate('user', 'firstName lastName email phone')
            .populate('items.product', 'name images slug')
            .populate('items.merchant', 'businessName');

        if (!order) {
            return res.status(404).json({
                success: false,
                message: 'Order not found',
            });
        }

        const isOwner = order.user && order.user._id.toString() === req.user._id.toString();
        const isAdmin = req.user.role === 'admin';
        const merchant = await Merchant.findOne({ user: req.user._id });

        const isMerchant = merchant && order.items.some(
            (item) => item.merchant && item.merchant.toString() === merchant._id.toString()
        );

        if (!isOwner && !isAdmin && !isMerchant) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to view this order',
            });
        }

        res.status(200).json({
            success: true,
            order,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Update order status
 * @route   PUT /api/orders/:id/status
 * @access  Merchant / Admin
 */
export const updateOrderStatus = async (req, res, next) => {
    try {
        const { status, note } = req.body;

        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({
                success: false,
                message: 'Order not found',
            });
        }

        if (!validateStatusTransition(order.status, status)) {
            return res.status(400).json({
                success: false,
                message: `Cannot transition order status from '${order.status}' to '${status}'. Valid transitions are: ${VALID_TRANSITIONS[order.status]?.join(', ') || 'none'}`,
            });
        }

        order.status = status;

        order.timeline.push({
            status,
            note: note || `Status updated to ${status}`,
            timestamp: new Date(),
            updatedBy: req.user._id,
        });

        if (status === 'delivered') {
            order.deliveredAt = new Date();
        }

        if (status === 'shipped' && req.body.trackingNumber) {
            order.trackingNumber = req.body.trackingNumber;
            order.deliveryPartner = req.body.deliveryPartner;
            order.estimatedDelivery = req.body.estimatedDelivery;
        }

        await order.save();

        res.status(200).json({
            success: true,
            message: `Order status updated to '${status}'`,
            order,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Cancel an order
 * @route   PUT /api/orders/:id/cancel
 * @access  Private (owner only, before shipping)
 */
export const cancelOrder = async (req, res, next) => {
    try {
        const result = await runInTransactionWithRetry(async (session) => {
            const order = await Order.findById(req.params.id).session(session);

            if (!order) {
                return { error: { status: 404, message: 'Order not found' } };
            }

            if (
                order.user.toString() !== req.user._id.toString() &&
                req.user.role !== 'admin'
            ) {
                return { error: { status: 403, message: 'Not authorized to cancel this order' } };
            }

            if (!['pending', 'confirmed'].includes(order.status)) {
                return {
                    error: {
                        status: 400,
                        message: `Cannot cancel an order with status '${order.status}'`,
                    },
                };
            }

            order.status = 'cancelled';
            order.cancelReason = req.body.cancelReason || 'Cancelled by user';
            order.cancelledAt = new Date();
            order.cancelledBy = req.user._id;
            order.timeline.push({
                status: 'cancelled',
                note: order.cancelReason,
                timestamp: new Date(),
                updatedBy: req.user._id,
            });

            // Restore product stock (atomic)
            for (const item of order.items) {
                await Product.findByIdAndUpdate(
                    item.product,
                    { $inc: { stock: item.quantity } },
                    { session }
                );
            }

            // Decrement merchant metrics (atomic)
            const merchantIds = [...new Set(order.items.map((i) => i.merchant.toString()))];
            for (const merchantId of merchantIds) {
                const merchantItemsTotal = order.items
                    .filter((i) => i.merchant.toString() === merchantId)
                    .reduce((sum, i) => sum + i.price * i.quantity, 0);

                await Merchant.findByIdAndUpdate(
                    merchantId,
                    {
                        $inc: {
                            totalOrders: -1,
                            totalRevenue: -merchantItemsTotal,
                        },
                    },
                    { session }
                );
            }

            await order.save({ session });

            return { order };
        });

        if (result.error) {
            return res.status(result.error.status).json({
                success: false,
                message: result.error.message,
            });
        }

        res.status(200).json({
            success: true,
            message: 'Order cancelled successfully',
            order: result.order,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get orders for a merchant
 * @route   GET /api/orders/merchant
 * @access  Merchant
 */
export const getMerchantOrders = async (req, res, next) => {
    try {
        const merchant = await Merchant.findOne({ user: req.user._id });

        if (!merchant) {
            return res.status(403).json({
                success: false,
                message: 'Merchant profile not found',
            });
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const filter = { 'items.merchant': merchant._id };
        if (req.query.status) filter.status = req.query.status;

        const pipeline = [
            { $match: filter },
            { $sort: { createdAt: -1 } },
            { $skip: skip },
            { $limit: limit },
            { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'userDetails' } },
            { $unwind: { path: '$userDetails', preserveNullAndEmptyArrays: true } },
            { $project: { user: { _id: '$userDetails._id', firstName: '$userDetails.firstName', lastName: '$userDetails.lastName', email: '$userDetails.email', phone: '$userDetails.phone' }, items: 1, itemsTotal: 1, totalPrice: 1, status: 1, createdAt: 1 } }
        ];

        const [orders, total] = await Promise.all([
            Order.aggregate(pipeline),
            Order.countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            count: orders.length,
            total,
            totalPages: Math.ceil(total / limit),
            currentPage: page,
            orders,
        });
    } catch (error) {
        next(error);
    }
};