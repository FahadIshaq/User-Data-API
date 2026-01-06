import { Router, Request, Response } from "express";
import { LRUCache } from "../services/lruCache";
import { AsyncQueue } from "../services/asyncQueue";
import {
  fetchUserFromDB,
  getUserById,
  createUser,
  userExists,
} from "../services/userService";
import { User } from "../types";

const router: Router = Router();

// Initialize cache with 60 second TTL
const userCache = new LRUCache<User>(100, 60000);

// Initialize async queue for database operations
const dbQueue = new AsyncQueue<number, User>();

// In-flight requests map to handle concurrent requests for the same user ID
const inFlightRequests = new Map<number, Promise<User>>();

/**
 * GET /users/:id
 * Retrieve user data by ID with caching and concurrent request handling
 */
router.get("/:id", async (req: Request, res: Response): Promise<void> => {
  const startTime = Date.now();
  const userId = parseInt(req.params.id, 10);

  if (isNaN(userId)) {
    res.status(400).json({
      error: "Invalid user ID",
      message: "User ID must be a valid number",
    });
    return;
  }

  // Check cache first
  const cacheKey = `user:${userId}`;
  const cachedUser = userCache.get(cacheKey);

  if (cachedUser) {
    const responseTime = Date.now() - startTime;
    userCache.recordResponseTime(responseTime);
    res.json(cachedUser);
    return;
  }

  // Check if there's already an in-flight request for this user ID
  let userPromise = inFlightRequests.get(userId);

  if (!userPromise) {
    // Create new promise for fetching user
    userPromise = dbQueue.enqueue(userId, async (id: number) => {
      try {
        const user = await fetchUserFromDB(id);
        // Cache the result
        userCache.set(cacheKey, user);
        return user;
      } finally {
        // Remove from in-flight requests when done
        inFlightRequests.delete(id);
      }
    });

    // Store promise in in-flight requests
    inFlightRequests.set(userId, userPromise);
  }

  try {
    const user = await userPromise;
    const responseTime = Date.now() - startTime;
    userCache.recordResponseTime(responseTime);
    res.json(user);
  } catch (error) {
    const responseTime = Date.now() - startTime;
    userCache.recordResponseTime(responseTime);

    if (error instanceof Error && error.message.includes("not found")) {
      res.status(404).json({
        error: "User not found",
        message: error.message,
      });
    } else {
      res.status(500).json({
        error: "Internal server error",
        message: "Failed to fetch user data",
      });
    }
  }
});

/**
 * POST /users
 * Create a new user and cache it immediately
 */
router.post("/", (req: Request, res: Response): void => {
  const { name, email } = req.body;

  if (!name || !email) {
    res.status(400).json({
      error: "Validation error",
      message: "Name and email are required",
    });
    return;
  }

  // Validate email format (basic)
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.status(400).json({
      error: "Validation error",
      message: "Invalid email format",
    });
    return;
  }

  const newUser = createUser(name, email);

  // Cache the new user immediately
  const cacheKey = `user:${newUser.id}`;
  userCache.set(cacheKey, newUser);

  res.status(201).json(newUser);
});

export default router;

