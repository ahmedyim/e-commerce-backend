# Halal E-Commerce API

A secure, production-ready backend for a halal-focused e-commerce platform, built with **Express.js** and **MongoDB**. Supports multi-vendor merchants, product catalog management, cart & order flow, reviews, and community ("Mejilis") features, with hardened security middleware out of the box.

## Features

- 🔐 **JWT Authentication** — access + refresh token strategy
- 👤 **Role-based access** — users, merchants, and admins
- 🛍️ **Product & Merchant management** — full CRUD for listings and vendor accounts
- 🛒 **Cart & Order system** — end-to-end purchase flow
- ⭐ **Reviews** — product feedback and ratings
- 🕌 **Mejilis** — community/discussion module
- 🛡️ **Security hardened**
  - [Helmet](https://helmetjs.github.io/) with a conservative Content Security Policy
  - NoSQL injection sanitization on `body`, `query`, and `params`
  - Tiered rate limiting (general API + stricter auth endpoints)
  - CORS with explicit origin allow-listing
  - Environment variable validation on boot (fails fast on missing/weak secrets)
- 📦 Request body size limits to reduce DoS surface
- 🩺 `/api/health` endpoint with DB connectivity and memory usage checks
- ♻️ Graceful shutdown on `SIGINT` / `SIGTERM`
- 🌱 Automatic admin seeding on first startup

## Tech Stack

| Layer          | Technology                          |
|----------------|--------------------------------------|
| Runtime        | Node.js                              |
| Framework      | Express.js                           |
| Database       | MongoDB (via Mongoose)               |
| Auth           | JSON Web Tokens (JWT)                |
| Security       | Helmet, express-rate-limit, express-mongo-sanitize, cors |
| Logging        | Custom request logger middleware     |

## Project Structure

```
.
├── config/
│   ├── db.js              # MongoDB connection logic
│   └── seedAdmin.js        # Seeds an initial admin user
├── middleware/
│   └── errorHandler.js     # Centralized error handler
├── routes/
│   ├── authRoutes.js
│   ├── userRoutes.js
│   ├── adminRoutes.js
│   ├── productRoutes.js
│   ├── merchantRoutes.js
│   ├── reviewRoutes.js
│   ├── orderRoutes.js
│   ├── cartRoutes.js
│   └── mejilisRoutes.js
├── utils/
│   └── logger.js           # Request logging utility
├── server.js                # App entry point
└── .env                      # Environment variables (not committed)
```

## Getting Started

### Prerequisites

- Node.js (v18+ recommended)
- MongoDB instance (local or [MongoDB Atlas](https://www.mongodb.com/atlas))
- npm or yarn

### Installation

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm install
```

### Environment Variables

Create a `.env` file in the project root:

```env
# Server
PORT=5000
NODE_ENV=development

# Database (either one is accepted, MONGO_ATLAS_URI is preferred)
MONGO_ATLAS_URI=your_mongodb_atlas_connection_string
# MONGO_URI=mongodb://localhost:27017/halal-ecommerce

# Auth (must be 32+ characters each)
JWT_SECRET=your_jwt_secret_min_32_chars
JWT_REFRESH_SECRET=your_jwt_refresh_secret_min_32_chars

# CORS
CLIENT_URL=http://localhost:3000
ALLOWED_ORIGINS=https://your-frontend.com,https://admin.your-frontend.com

# Rate limiting (optional overrides)
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
AUTH_RATE_LIMIT_WINDOW_MS=900000
AUTH_RATE_LIMIT_MAX_REQUESTS=20
```

> ⚠️ The server validates required env vars and JWT secret strength on startup and will **exit immediately** if they're missing or too short.

### Run the Server

```bash
# Development
npm run dev

# Production
npm start
```

On startup, the server:
1. Connects to MongoDB before accepting any traffic
2. Seeds an initial admin account if one doesn't exist
3. Starts listening on `PORT` (default `5000`)

## API Overview

| Base Route         | Description                          |
|---------------------|---------------------------------------|
| `/api/health`       | Health check (DB status, uptime, memory) |
| `/api/auth`         | Register, login, token refresh, etc. |
| `/api/users`        | User profile management              |
| `/api/admin`        | Admin-only operations                |
| `/api/products`     | Product catalog CRUD                 |
| `/api/merchants`    | Merchant/vendor management           |
| `/api/orders`       | Order creation and tracking          |
| `/api/reviews`      | Product reviews                      |
| `/api/cart`         | Shopping cart operations             |
| `/api/mejilis`      | Community/discussion module          |

### Health Check Example

```bash
curl http://localhost:5000/api/health
```

```json
{
  "success": true,
  "message": "Halal E-Commerce API is running",
  "timestamp": "2026-08-21T12:00:00.000Z",
  "database": "connected",
  "memoryUsage": "42.10%",
  "uptime": 128.5
}
```

## Security Notes

- **Rate limiting**: general API requests are capped per IP window; `/api/auth` has a stricter, separate limit to mitigate credential stuffing and brute-force attacks.
- **Body size limits**: JSON/urlencoded payloads are capped at 2MB globally. Routes needing larger payloads (e.g. bulk import, file upload) should implement their own scoped limits — prefer multipart streaming (e.g. Multer, direct-to-S3) over base64-in-JSON for file uploads.
- **CORS**: only origins in `CLIENT_URL` / `ALLOWED_ORIGINS` are permitted in production; `localhost` origins are allowed in development only.
- **NoSQL injection protection**: request `body`, `query`, and `params` are sanitized to strip MongoDB operator keys (e.g. `$ne`, `$gt`) before reaching Mongoose queries.

## Graceful Shutdown

The server listens for `SIGINT`/`SIGTERM` and will:
1. Stop accepting new connections
2. Close the MongoDB connection
3. Force-exit after 30 seconds if shutdown hangs

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes
4. Open a pull request

## License

Specify your license here (e.g. MIT).
