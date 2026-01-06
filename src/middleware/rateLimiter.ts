import { Request, Response, NextFunction } from "express";
import { RateLimitConfig } from "../types";

interface RequestRecord {
  timestamps: number[];
  burstTimestamps: number[];
}

/**
 * Advanced rate limiting middleware with burst capacity
 * Tracks requests per IP address
 */
export class RateLimiter {
  private requests: Map<string, RequestRecord>;
  private config: RateLimitConfig;

  constructor(config: RateLimitConfig) {
    this.requests = new Map();
    this.config = config;

    // Cleanup old entries every minute to prevent memory leak
    setInterval(() => this.cleanup(), 60000);
  }

  /**
   * Middleware function to check rate limits
   */
  middleware() {
    return (req: Request, res: Response, next: NextFunction): void => {
      const ip = req.ip || req.socket.remoteAddress || "unknown";
      const now = Date.now();

      // Get or create request record for this IP
      let record = this.requests.get(ip);
      if (!record) {
        record = { timestamps: [], burstTimestamps: [] };
        this.requests.set(ip, record);
      }

      // Clean old timestamps outside the windows
      record.timestamps = record.timestamps.filter(
        (ts) => now - ts < this.config.windowMs
      );
      record.burstTimestamps = record.burstTimestamps.filter(
        (ts) => now - ts < this.config.burstWindowMs
      );

      // Check burst limit (5 requests in 10 seconds)
      if (record.burstTimestamps.length >= this.config.burstMax) {
        res.status(429).json({
          error: "Too many requests",
          message: `Burst limit exceeded: Maximum ${this.config.burstMax} requests allowed in ${this.config.burstWindowMs / 1000} seconds. Please try again later.`,
          retryAfter: Math.ceil(
            (this.config.burstWindowMs -
              (now - record.burstTimestamps[0])) /
              1000
          ),
        });
        return;
      }

      // Check general rate limit (10 requests per minute)
      if (record.timestamps.length >= this.config.maxRequests) {
        res.status(429).json({
          error: "Too many requests",
          message: `Rate limit exceeded: Maximum ${this.config.maxRequests} requests allowed per ${this.config.windowMs / 1000} seconds. Please try again later.`,
          retryAfter: Math.ceil(
            (this.config.windowMs - (now - record.timestamps[0])) / 1000
          ),
        });
        return;
      }

      // Record this request
      record.timestamps.push(now);
      record.burstTimestamps.push(now);

      next();
    };
  }

  /**
   * Cleanup old entries to prevent memory leak
   */
  private cleanup(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];

    for (const [ip, record] of this.requests.entries()) {
      // Remove timestamps outside windows
      record.timestamps = record.timestamps.filter(
        (ts) => now - ts < this.config.windowMs
      );
      record.burstTimestamps = record.burstTimestamps.filter(
        (ts) => now - ts < this.config.burstWindowMs
      );

      // Delete record if no timestamps remain
      if (
        record.timestamps.length === 0 &&
        record.burstTimestamps.length === 0
      ) {
        keysToDelete.push(ip);
      }
    }

    keysToDelete.forEach((key) => this.requests.delete(key));
  }
}

