import express, { Express, Request, Response } from "express";
import cors from "cors";
import { RateLimiter } from "./middleware/rateLimiter";
import userRoutes from "./routes/users";
import cacheRoutes, { setCache } from "./routes/cache";
import { LRUCache } from "./services/lruCache";
import { User } from "./types";

const app: Express = express();
const PORT = process.env.PORT || 3000;

// Initialize cache
const userCache = new LRUCache<User>(100, 60000); // Max 100 entries, 60 second TTL
setCache(userCache);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Trust proxy for accurate IP addresses (important for rate limiting)
app.set("trust proxy", 1);

// Rate limiting configuration
// Max 10 requests per minute, burst: 5 requests in 10 seconds
const rateLimiter = new RateLimiter({
  maxRequests: 10,
  windowMs: 60000, // 1 minute
  burstMax: 5,
  burstWindowMs: 10000, // 10 seconds
});

// Apply rate limiting to all routes
app.use(rateLimiter.middleware());

// Health check endpoint
app.get("/health", (_req: Request, res: Response): void => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
  });
});

// API routes
app.use("/users", userRoutes);
app.use("/cache", cacheRoutes);

// Direct cache-status endpoint (as per requirements)
app.get("/cache-status", (_req: Request, res: Response): void => {
  const stats = userCache.getStats();
  res.json(stats);
});

// 404 handler
app.use((_req: Request, res: Response): void => {
  res.status(404).json({
    error: "Not found",
    message: "The requested endpoint does not exist",
  });
});

// Error handler
app.use(
  (
    err: Error,
    _req: Request,
    res: Response,
    _next: express.NextFunction
  ): void => {
    console.error("Error:", err);
    res.status(500).json({
      error: "Internal server error",
      message: err.message || "An unexpected error occurred",
    });
  }
);

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Users API: http://localhost:${PORT}/users/:id`);
  console.log(`Cache management: http://localhost:${PORT}/cache`);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("SIGTERM signal received: closing HTTP server");
  userCache.destroy();
  process.exit(0);
});

process.on("SIGINT", () => {
  console.log("SIGINT signal received: closing HTTP server");
  userCache.destroy();
  process.exit(0);
});

