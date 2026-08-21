**Halal E-Commerce API**

A secure, production-ready backend for a halal-focused e-commerce platform,
built with **Express.js** and **MongoDB**. 
Supports multi-vendor merchants, product catalog management, cart & order flow, reviews, and community ("Mejilis") features, 
with hardened security middleware out of the box.

**Features**
🔐 **JWT Authentication** — access + refresh token strategy
👤 **Role-based access** — users, merchants, and admins
🛍️ **Product & Merchant management** — full CRUD for listings and vendor accounts
🛒 **Cart & Order system** — end-to-end purchase flow
⭐ Reviews — product feedback and ratings
🕌 **Mejilis** — community/discussion module
🛡️ Security hardened
**Helmet with a conservative Content Security Policy**
**NoSQL injection sanitization** on body, query, and params
**Tiered rate limiting (general API + stricter auth endpoints)**
**CORS with explicit origin allow-listing**
Environment variable validation on boot (fails fast on missing/weak secrets)
📦 Request body size limits to reduce DoS surface
🩺 /api/health endpoint with DB connectivity and memory usage checks
♻️ Graceful shutdown on SIGINT / SIGTERM
🌱 Automatic admin seeding on first startup
