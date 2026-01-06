export interface User {
  id: number;
  name: string;
  email: string;
}

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  expiresAt: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  currentSize: number;
  totalRequests: number;
  averageResponseTime: number;
}

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  burstMax: number;
  burstWindowMs: number;
}

export interface RequestMetrics {
  responseTime: number;
  timestamp: number;
}

