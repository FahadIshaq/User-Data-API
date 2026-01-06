import { Router, Request, Response } from "express";
import { LRUCache } from "../services/lruCache";
import { User } from "../types";

const router: Router = Router();

// Reference to the user cache (will be injected)
let userCache: LRUCache<User> | null = null;


export function setCache(cache: LRUCache<User>): void {
  userCache = cache;
}


router.delete("/", (_req: Request, res: Response): void => {
  if (!userCache) {
    res.status(500).json({
      error: "Cache not initialized",
      message: "Cache service is not available",
    });
    return;
  }

  userCache.clear();
  res.json({
    message: "Cache cleared successfully",
  });
});

/**
 * GET /cache-status
 * Get cache statistics
 */
router.get("/status", (_req: Request, res: Response): void => {
  if (!userCache) {
    res.status(500).json({
      error: "Cache not initialized",
      message: "Cache service is not available",
    });
    return;
  }

  const stats = userCache.getStats();
  res.json(stats);
});

export default router;

