/** Shared limit for actual sample transfers, including transfers from different packs. */
export class DownloadLimiter {
  private running = 0;
  private waiting: (() => void)[] = [];
  private readonly limit: () => number;

  constructor(limit: () => number) { this.limit = limit; }

  refresh() {
    while (this.running < Math.max(1, this.limit()) && this.waiting.length > 0) {
      this.waiting.shift()!();
    }
  }

  async run<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    signal?.throwIfAborted();
    await new Promise<void>((resolve, reject) => {
      const start = () => {
        signal?.removeEventListener("abort", cancel);
        this.running++;
        resolve();
      };
      const cancel = () => {
        const index = this.waiting.indexOf(start);
        if (index >= 0) this.waiting.splice(index, 1);
        reject(signal?.reason);
      };
      this.waiting.push(start);
      signal?.addEventListener("abort", cancel, { once: true });
      this.refresh();
    });
    try {
      signal?.throwIfAborted();
      return await task();
    } finally {
      this.running--;
      this.refresh();
    }
  }
}
