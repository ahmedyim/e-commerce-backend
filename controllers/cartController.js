import Cart from '../models/Cart.js';
import Product from '../models/Product.js';

/**
 * @desc    Get current user's cart
 * @route   GET /api/cart
 * @access  Private
 * @fix     Ensures newly created cart is populated with product data
 */
export const getCart = async (req, res, next) => {
    try {
        let cart = await Cart.findOne({ user: req.user._id }).populate(
            'items.product',
            'name images price discountPrice stock isActive merchant'
        );

        if (!cart) {
            // Create empty cart if none exists
            cart = await Cart.create({ user: req.user._id, items: [] });
            // Newly created cart may be empty; populate to keep consistent response shape
            cart = await cart.populate('items.product', 'name images price discountPrice stock isActive merchant');
        }

        // Ensure cart does not contain items referencing soft-deleted products
        const originalLength = cart.items.length;
        cart.items = cart.items.filter((item) => item.product !== null && item.product.isDeleted !== true);
        if (cart.items.length < originalLength) {
            await cart.save();
        }

        res.status(200).json({
            success: true,
            cart,
        });
    } catch (error) {
        next(error);
    }
};
 
/**
 * @desc    Add item to cart
 * @route   POST /api/cart
 * @access  Private
 * @fix     Uses atomic findOneAndUpdate instead of read-modify-write (find -> mutate -> save).
 *          Previously, two concurrent add-to-cart requests for the same user (double-click,
 *          two tabs, retry-on-timeout) could both read the cart before either write landed,
 *          causing one write to silently overwrite the other ("lost update"). Now the
 *          increment/push happens atomically in a single MongoDB operation, so concurrent
 *          requests for the same user are serialized correctly by the database itself.
 */
export const addToCart = async (req, res, next) => {
    try {
        const { productId, quantity = 1 } = req.body;

        // Validate product
        const product = await Product.findById(productId);
        if (!product || !product.isActive) {
            return res.status(404).json({
                success: false,
                message: 'Product not found or is unavailable',
            });
        }

        if (product.stock < quantity) {
            return res.status(400).json({
                success: false,
                message: `Only ${product.stock} items available in stock`,
            });
        }

        const itemPrice = product.discountPrice || product.price;

        // Step 1: Try to atomically bump quantity + refresh price if this
        // product is already a line item in the user's cart.
        // The positional $ operator ('items.$.quantity') targets the
        // matched array element directly, so this is a single atomic
        // document update — no separate read + in-memory mutate + save.
        let cart = await Cart.findOneAndUpdate(
            { user: req.user._id, 'items.product': productId },
            {
                $inc: { 'items.$.quantity': quantity },
                $set: { 'items.$.price': itemPrice },
            },
            { new: true }
        );

        // Step 2: If the product wasn't already in the cart (no match in step 1),
        // atomically push a new line item. `upsert: true` also creates the cart
        // document itself if the user has no cart yet, avoiding a separate
        // find-or-create step.
        if (!cart) {
            cart = await Cart.findOneAndUpdate(
                { user: req.user._id },
                {
                    $push: { items: { product: productId, quantity, price: itemPrice } },
                },
                { new: true, upsert: true }
            );
        }

        // Populate for response
        await cart.populate('items.product', 'name images price discountPrice stock isActive');

        res.status(200).json({
            success: true,
            message: 'Item added to cart',
            cart,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Update cart item quantity
 * @route   PUT /api/cart/:itemId
 * @access  Private
 * @fix     Handle null product references gracefully.
 * @fix     Stock/product-availability check still requires a read first (since we need to
 *          know which product the item points to and check live stock), but the actual
 *          mutation is now a single atomic findOneAndUpdate targeting the subdocument by
 *          _id, instead of read -> mutate in memory -> save(). This removes the lost-update
 *          window between reading the cart and writing it back.
 */
export const updateCartItem = async (req, res, next) => {
    try {
        const { quantity } = req.body;

        if (!quantity || quantity < 1) {
            return res.status(400).json({
                success: false,
                message: 'Quantity must be at least 1',
            });
        }

        const cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            return res.status(404).json({
                success: false,
                message: 'Cart not found',
            });
        }

        const item = cart.items.id(req.params.itemId);
        if (!item) {
            return res.status(404).json({
                success: false,
                message: 'Cart item not found',
            });
        }

        // Check stock (handle null product gracefully)
        const product = await Product.findById(item.product);
        if (!product || !product.isActive) {
            return res.status(400).json({
                success: false,
                message: 'Product is no longer available',
            });
        }

        if (product.stock < quantity) {
            return res.status(400).json({
                success: false,
                message: `Only ${product.stock} items available in stock`,
            });
        }

        // Atomic update: match the specific subdocument by _id and update it
        // in place with the positional $ operator, in one DB round trip.
        const updatedCart = await Cart.findOneAndUpdate(
            { user: req.user._id, 'items._id': req.params.itemId },
            {
                $set: {
                    'items.$.quantity': quantity,
                    'items.$.price': product.discountPrice || product.price,
                },
            },
            { new: true }
        ).populate('items.product', 'name images price discountPrice stock isActive');

        if (!updatedCart) {
            // Item may have been removed by a concurrent request between our
            // read above and this update — treat as not found rather than
            // throwing.
            return res.status(404).json({
                success: false,
                message: 'Cart item not found',
            });
        }

        res.status(200).json({
            success: true,
            message: 'Cart item updated',
            cart: updatedCart,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Remove item from cart
 * @route   DELETE /api/cart/:itemId
 * @access  Private
 * @fix     Uses atomic $pull instead of find -> filter in memory -> save. Two concurrent
 *          removals (or a removal racing an addToCart) can no longer clobber each other.
 */
export const removeFromCart = async (req, res, next) => {
    try {
        const cart = await Cart.findOneAndUpdate(
            { user: req.user._id },
            { $pull: { items: { _id: req.params.itemId } } },
            { new: true }
        ).populate('items.product', 'name images price discountPrice stock isActive');

        if (!cart) {
            return res.status(404).json({
                success: false,
                message: 'Cart not found',
            });
        }

        res.status(200).json({
            success: true,
            message: 'Item removed from cart',
            cart,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Clear entire cart
 * @route   DELETE /api/cart
 * @access  Private
 * @fix     Uses atomic $set instead of mutate-then-save. Low risk either way since it's a
 *          full overwrite, but kept consistent with the atomic pattern used elsewhere in
 *          this file, and avoids an unnecessary extra read.
 */
export const clearCart = async (req, res, next) => {
    try {
        const cart = await Cart.findOneAndUpdate(
            { user: req.user._id },
            { $set: { items: [] } },
            { new: true }
        );

        if (!cart) {
            return res.status(404).json({
                success: false,
                message: 'Cart not found',
            });
        }

        res.status(200).json({
            success: true,
            message: 'Cart cleared',
            cart,
        });
    } catch (error) {
        next(error);
    }
};