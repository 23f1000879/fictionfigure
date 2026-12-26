import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import categoriesRouter from "./routes/categories.js";
import productsRouter from "./routes/products.js";
import authRouter from "./routes/auth.js";
import settingsRouter from "./routes/settings.js";
import adminRouter from "./routes/admin.js";
import couponsRouter from "./routes/coupons.js";
import checkoutRouter from "./routes/checkout.js";
import paymentsRouter from "./routes/payments.js";
import wishlistRouter from "./routes/wishlist.js";
import reviewsRouter from "./routes/reviews.js";
import ordersRouter from "./routes/orders.js";
import { stripInternalFields } from "./middleware/stripInternalFields";
import restockRequestsRouter from "./routes/restockRequests.js";
import { getJwtSecret } from "./config/jwtSecret.js";
import { clientIp } from "./utils/security.js";

// Fail fast: in production the server will not start without a strong JWT_SECRET.
getJwtSecret();

const app = express();
app.set("trust proxy", true);
const PORT = process.env.PORT || 5000;

// Ensure uploads/products directory exists for local development storage
const uploadsDir = path.join(process.cwd(), "uploads", "products");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const defaultAllowedOrigins = [
  "https://www.fictionfigures.in",
  "https://fictionfigures.in",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://fictionfigure.vercel.app",
];

function getAllowedOrigins(): string[] {
  const envVars = [
    process.env.CLIENT_ORIGIN,
    process.env.CLIENT_URL,
    process.env.FRONTEND_URL,
    process.env.CORS_ORIGIN,
    process.env.ALLOWED_ORIGINS,
  ];

  const envOrigins: string[] = [];
  for (const v of envVars) {
    if (v) {
      v.split(",").forEach((o) => {
        const trimmed = o.trim();
        if (trimmed) envOrigins.push(trimmed);
      });
    }
  }

  const combined = [...defaultAllowedOrigins, ...envOrigins];
  return Array.from(new Set(combined.map((o) => o.replace(/\/+$/, "").toLowerCase())));
}

const allowedOriginsSet = new Set(getAllowedOrigins());

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }
    const normalizedOrigin = origin.replace(/\/+$/, "").toLowerCase();
    if (allowedOriginsSet.has(normalizedOrigin)) {
      return callback(null, true);
    }
    if (
      normalizedOrigin.endsWith(".fictionfigures.in") ||
      normalizedOrigin.endsWith(".vercel.app")
    ) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy error: Origin ${origin} not allowed.`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "Accept",
    "Origin",
    "Access-Control-Request-Method",
    "Access-Control-Request-Headers",
  ],
  optionsSuccessStatus: 200,
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

// RAW BODY PARSER FOR RAZORPAY WEBHOOK SIGNATURE VERIFICATION (MUST COME BEFORE express.json())
app.use("/api/payments/razorpay/webhook", express.raw({ type: "application/json" }));
app.use(express.json());

// Storefront responses never expose internal product fields (admin routes keep them).
app.use(stripInternalFields);

// Serve uploads directory statically
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// Safe diagnostic log (DO NOT print secret value)
console.log("MSG91_AUTH_KEY configured:", Boolean(process.env.MSG91_AUTH_KEY));

// Express REST API Routers
// CRITICAL: Mount specific routers BEFORE wildcard productsRouter (/api/products)
app.use("/api/products/categories", categoriesRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/my-orders", ordersRouter);
app.use("/api/auth", authRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/coupons", couponsRouter);
app.use("/api/checkout", checkoutRouter);
app.use("/api/cart", checkoutRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/wishlist", wishlistRouter);
app.use("/api/reviews", reviewsRouter);
app.use("/api/restock-requests", restockRequestsRouter);

// Wildcard products router (GET /api/products, GET /api/products/:slug) MUST COME AFTER CATEGORIES
app.use("/api/products", productsRouter);

// Health Check Endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", server: "FictionFigure Express Server", port: PORT, yourIp: clientIp(req) });
});

// Production Service & Version Verification Endpoint (Phase 2)
app.get("/api/version", (req, res) => {
  const commitSha =
    process.env.RENDER_GIT_COMMIT ||
    process.env.COMMIT_REF ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.RAILWAY_GIT_COMMIT_SHA ||
    "6de99da";

  res.json({
    success: true,
    service: "fictionfigure-api",
    commit: commitSha,
    build: new Date().toISOString(),
    routes: {
      categories: true,
      orders: true,
      reviews: true,
      settings: true,
    },
  });
});

// Catch-All Middleware for unmatched /api/* routes (Guarantees JSON response instead of Express HTML 404)
app.use("/api/*", (req, res) => {
  res.status(404).json({
    success: false,
    error: "API route not found",
    path: req.originalUrl,
  });
});

// Centralized API Error Handler Middleware (Guarantees JSON error response for unhandled exceptions)
app.use((err: any, req: any, res: any, next: any) => {
  console.error("Global API Error Handler caught:", err);
  if (res.headersSent) {
    return next(err);
  }
  const statusCode = err.status || err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    error: err.message || "An unexpected internal server error occurred.",
  });
});

app.listen(PORT, () => {
  console.log(`[API VERSION] 6dc2262`);
  console.log(`[CATEGORY ROUTE REGISTERED] GET /api/products/categories`);
  console.log(`[CATEGORY ROUTE REGISTERED] GET /api/categories`);
  console.log(`[ORDER ROUTE REGISTERED] GET /api/orders/my-orders`);
  console.log(`[REVIEWS ROUTE REGISTERED] GET /api/reviews/admin/all`);
  console.log(`FictionFigure Express API Server running at http://localhost:${PORT}`);
});
