/**
 * Simple async queue implementation for managing database simulation requests
 * Ensures non-blocking async processing of requests
 */
export class AsyncQueue<T, R> {
  private queue: Array<{
    item: T;
    resolve: (value: R) => void;
    reject: (error: Error) => void;
  }> = [];
  private processing: boolean = false;

  /**
   * Add item to queue and process asynchronously
   */
  async enqueue(item: T, processor: (item: T) => Promise<R>): Promise<R> {
    return new Promise<R>((resolve, reject) => {
      this.queue.push({ item, resolve, reject });
      this.processQueue(processor);
    });
  }

  /**
   * Process queue items one at a time
   */
  private async processQueue(processor: (item: T) => Promise<R>): Promise<void> {
    if (this.processing || this.queue.length === 0) {
      return;
    }

    this.processing = true;

    while (this.queue.length > 0) {
      const { item, resolve, reject } = this.queue.shift()!;

      try {
        const result = await processor(item);
        resolve(result);
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    }

    this.processing = false;
  }

  /**
   * Get current queue length
   */
  getLength(): number {
    return this.queue.length;
  }

  /**
   * Clear all pending items in queue
   */
  clear(): void {
    this.queue.forEach(({ reject }) => {
      reject(new Error("Queue cleared"));
    });
    this.queue = [];
  }
}

