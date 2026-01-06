# User Data API - Express.js Backend

A high-performance Express.js API with advanced caching strategies, rate limiting, and asynchronous processing for handling user data requests.

## Features

- **LRU Cache**: In-memory cache with 60-second TTL and automatic cleanup
- **Concurrent Request Handling**: Deduplicates simultaneous requests for the same user ID
- **Advanced Rate Limiting**: 10 requests/minute with burst capacity (5 requests/10 seconds)
- **Async Processing Queue**: Non-blocking database simulation with queue management
- **Cache Statistics**: Track hits, misses, size, and average response times
- **TypeScript**: Full type safety and better maintainability

## Prerequisites

- Node.js >= 18.x
- pnpm (or npm/yarn)

## Installation

```bash
cd backend
pnpm install
```

## Running the Application

### Development Mode (with hot reload)

```bash
pnpm dev
```

### Production Mode

```bash
# Build TypeScript
pnpm build

# Start server
pnpm start
```

The server will start on `http://localhost:3000` by default.

## API Endpoints

### Health Check

```http
GET /health
```

Returns server status and timestamp.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### Get User by ID

```http
GET /users/:id
```

Retrieves user data by ID. Uses caching for improved performance.

**Example:**
```bash
curl http://localhost:3000/users/1
```

**Response (200 OK):**
```json
{
  "id": 1,
  "name": "John Doe",
  "email": "john@example.com"
}
```

**Response (404 Not Found):**
```json
{
  "error": "User not found",
  "message": "User with ID 999 not found"
}
```

### Create User

```http
POST /users
Content-Type: application/json

{
  "name": "Bob Smith",
  "email": "bob@example.com"
}
```

Creates a new user and caches it immediately.

**Response (201 Created):**
```json
{
  "id": 4,
  "name": "Bob Smith",
  "email": "bob@example.com"
}
```

### Clear Cache

```http
DELETE /cache
```

Clears all entries from the cache.

**Response:**
```json
{
  "message": "Cache cleared successfully"
}
```

### Get Cache Status

```http
GET /cache/status
```

Returns cache statistics including hits, misses, size, and average response time.

**Response:**
```json
{
  "hits": 45,
  "misses": 10,
  "currentSize": 3,
  "totalRequests": 55,
  "averageResponseTime": 12.5
}
```

## Architecture & Implementation

### Caching Strategy

**LRU (Least Recently Used) Cache:**
- Maximum size: 100 entries
- TTL (Time To Live): 60 seconds
- Automatic eviction of least recently used entries when cache is full
- Background cleanup task runs every 10 seconds to remove expired entries
- Tracks cache hits, misses, and response times for statistics

**Cache Flow:**
1. Request arrives for user ID
2. Check cache first
3. If cached and not expired → return immediately
4. If not cached → check for in-flight request
5. If in-flight request exists → wait for it
6. If no in-flight request → add to async queue
7. Fetch from "database" (200ms simulated delay)
8. Cache result and return

### Concurrent Request Handling

The API implements request deduplication to handle concurrent requests efficiently:

- **In-flight Request Map**: Tracks ongoing requests by user ID
- **Promise Sharing**: Multiple requests for the same user ID share the same promise
- **Result Caching**: Once fetched, all waiting requests receive the cached result

**Example Scenario:**
```
Request 1: GET /users/1 → Not cached → Starts DB fetch
Request 2: GET /users/1 → Not cached → Waits for Request 1
Request 3: GET /users/1 → Not cached → Waits for Request 1
Result: Only ONE database call, all 3 requests get the same result
```

### Rate Limiting

**Two-tier rate limiting strategy:**

1. **Burst Limit**: 5 requests within 10 seconds
   - Prevents rapid-fire requests
   - Returns 429 immediately if exceeded

2. **General Limit**: 10 requests per minute
   - Prevents sustained high traffic
   - Returns 429 with retry-after header

**Rate Limit Response (429):**
```json
{
  "error": "Too many requests",
  "message": "Rate limit exceeded: Maximum 10 requests allowed per 60 seconds...",
  "retryAfter": 45
}
```

### Asynchronous Processing

**Async Queue Implementation:**
- Simple array-based queue for database simulation requests
- Processes requests sequentially to prevent overwhelming the system
- Non-blocking: API remains responsive while processing queue
- Automatic promise resolution/rejection handling

**Queue Flow:**
1. Request arrives → Check cache → Not found
2. Add to async queue with processor function
3. Queue processes items one at a time
4. Simulate 200ms database delay
5. Cache result and resolve promise
6. Return response to client

### Performance Optimizations

1. **Cache-first strategy**: Reduces database load by 80-90% after warm-up
2. **Request deduplication**: Prevents duplicate database calls
3. **Background cleanup**: Removes expired entries without blocking requests
4. **Response time tracking**: Maintains rolling average for monitoring
5. **Memory management**: Limits cache size and response time history

## Testing with Postman

### Test Cache Performance

1. **First Request** (cache miss):
   ```http
   GET http://localhost:3000/users/1
   ```
   - Response time: ~200ms (database simulation)

2. **Second Request** (cache hit):
   ```http
   GET http://localhost:3000/users/1
   ```
   - Response time: <5ms (from cache)

### Test Concurrent Requests

Send multiple simultaneous requests for the same user ID:
```http
GET http://localhost:3000/users/1
GET http://localhost:3000/users/1
GET http://localhost:3000/users/1
```

All should return the same result, but only one database call should occur.

### Test Rate Limiting

Send 6 rapid requests within 10 seconds:
```bash
for i in {1..6}; do curl http://localhost:3000/users/1; done
```

The 6th request should return 429 (burst limit exceeded).

### Test Cache Management

1. **Check cache status:**
   ```http
   GET http://localhost:3000/cache/status
   ```

2. **Clear cache:**
   ```http
   DELETE http://localhost:3000/cache
   ```

3. **Verify cache cleared:**
   ```http
   GET http://localhost:3000/cache/status
   ```
   Should show `currentSize: 0`

### Test User Creation

```http
POST http://localhost:3000/users
Content-Type: application/json

{
  "name": "Test User",
  "email": "test@example.com"
}
```

Then verify it's cached:
```http
GET http://localhost:3000/users/4
```

## Project Structure

```
backend/
├── src/
│   ├── index.ts              # Main server file
│   ├── types/
│   │   └── index.ts          # TypeScript type definitions
│   ├── services/
│   │   ├── lruCache.ts       # LRU cache implementation
│   │   ├── asyncQueue.ts     # Async queue for DB operations
│   │   └── userService.ts    # Mock user data service
│   ├── middleware/
│   │   └── rateLimiter.ts    # Rate limiting middleware
│   └── routes/
│       ├── users.ts          # User endpoints
│       └── cache.ts          # Cache management endpoints
├── package.json
├── tsconfig.json
└── README.md
```

## Error Handling

The API returns appropriate HTTP status codes:

- **200**: Success
- **201**: Created (user creation)
- **400**: Bad Request (invalid input)
- **404**: Not Found (user doesn't exist)
- **429**: Too Many Requests (rate limit exceeded)
- **500**: Internal Server Error

All error responses include a JSON body with `error` and `message` fields.

## Monitoring & Metrics

The cache status endpoint provides real-time metrics:

- **hits**: Number of cache hits
- **misses**: Number of cache misses
- **currentSize**: Current number of cached entries
- **totalRequests**: Total number of requests processed
- **averageResponseTime**: Average response time in milliseconds

## Future Enhancements

Potential improvements for production:

1. **Persistent Storage**: Replace mock data with real database (PostgreSQL, MongoDB)
2. **Distributed Caching**: Use Redis for multi-instance deployments
3. **Monitoring**: Integrate Prometheus for metrics collection
4. **Logging**: Add structured logging (Winston, Pino)
5. **Authentication**: Add JWT-based authentication
6. **API Documentation**: Add Swagger/OpenAPI documentation
7. **Unit Tests**: Add comprehensive test suite (Jest, Vitest)
8. **Docker**: Add Dockerfile for containerization

## License

ISC

