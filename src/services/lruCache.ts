import { CacheEntry, CacheStats } from "../types";

/**
 * LRU Cache implementation with TTL (Time To Live) support
 * Automatically evicts least recently used entries when cache is full
 * and removes expired entries via background cleanup task
 */
export class LRUCache<T> {
  private cache: Map<string, CacheEntry<T>>;
  private maxSize: number;
  private ttl: number; // Time to live in milliseconds
  private stats: {
    hits: number;
    misses: number;
    totalRequests: number;
    responseTimes: number[];
  };
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(maxSize: number = 100, ttl: number = 60000) {
    this.cache = new Map();
    this.maxSize = maxSize;
    this.ttl = ttl;
    this.stats = {
      hits: 0,
      misses: 0,
      totalRequests: 0,
      responseTimes: [],
    };

    // Start background cleanup task to remove expired entries
    this.startCleanupTask();
  }

  /**
   * Get value from cache
   * Updates access order (LRU)
   */
  get(key: string): T | null {
    const entry = this.cache.get(key);

    if (!entry) {
      this.stats.misses++;
      this.stats.totalRequests++;
      return null;
    }

    // Check if entry has expired
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.stats.misses++;
      this.stats.totalRequests++;
      return null;
    }

    // Move to end (most recently used)
    this.cache.delete(key);
    this.cache.set(key, entry);

    this.stats.hits++;
    this.stats.totalRequests++;
    return entry.data;
  }

  /**
   * Set value in cache
   * Evicts least recently used entry if cache is full
   */
  set(key: string, value: T): void {
    const now = Date.now();
    const expiresAt = now + this.ttl;

    // If key already exists, update it
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }
    // If cache is full, remove least recently used (first entry)
    else if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }

    this.cache.set(key, {
      data: value,
      timestamp: now,
      expiresAt,
    });
  }

  /**
   * Check if key exists and is not expired
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return false;
    }
    return true;
  }

  /**
   * Delete specific key from cache
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * Clear all entries from cache
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Get current cache size
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const totalRequests = this.stats.totalRequests;
    const averageResponseTime =
      this.stats.responseTimes.length > 0
        ? this.stats.responseTimes.reduce((a, b) => a + b, 0) /
          this.stats.responseTimes.length
        : 0;

    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      currentSize: this.cache.size,
      totalRequests,
      averageResponseTime: Math.round(averageResponseTime * 100) / 100,
    };
  }

  /**
   * Record response time for statistics
   */
  recordResponseTime(time: number): void {
    this.stats.responseTimes.push(time);
    // Keep only last 1000 response times to prevent memory bloat
    if (this.stats.responseTimes.length > 1000) {
      this.stats.responseTimes.shift();
    }
  }

  /**
   * Start background task to clean up expired entries
   * Runs every 10 seconds
   */
  private startCleanupTask(): void {
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      const keysToDelete: string[] = [];

      for (const [key, entry] of this.cache.entries()) {
        if (now > entry.expiresAt) {
          keysToDelete.push(key);
        }
      }

      keysToDelete.forEach((key) => this.cache.delete(key));
    }, 10000); // Run every 10 seconds
  }

  /**
   * Stop the cleanup task
   */
  stopCleanupTask(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Cleanup on destruction
   */
  destroy(): void {
    this.stopCleanupTask();
    this.clear();
  }
}

