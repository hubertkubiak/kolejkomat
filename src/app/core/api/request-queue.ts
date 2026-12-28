/**
 * Politeness towards the NFZ API: at most N concurrent requests and
 * exponential back-off on 429 / 5xx / network errors.
 */

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/** NFZ "Nieprawidłowa wartość atrybutu id – W systemie nie istnieje pozycja o wskazanym id". */
export const QUEUE_NOT_FOUND_CODE = 1200051;

/** The queue is no longer published: NFZ answers 400 with code 1200051 (or 404). */
export function isQueueGone(e: unknown): boolean {
  if (!(e instanceof HttpError)) return false;
  if (e.status === 404) return true;
  const errors = (e.body as { errors?: { 'error-code'?: number }[] } | undefined)?.errors;
  return e.status === 400 && !!errors?.some((x) => x['error-code'] === QUEUE_NOT_FOUND_CODE);
}

export class OfflineError extends Error {
  constructor(message = 'Brak połączenia z internetem') {
    super(message);
    this.name = 'OfflineError';
  }
}

export function isRetryable(err: unknown): boolean {
  if (err instanceof HttpError) return err.status === 429 || err.status >= 500 || err.status === 0;
  return err instanceof OfflineError || err instanceof TypeError;
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class RequestQueue {
  private active = 0;
  private waiting: (() => void)[] = [];

  constructor(
    private readonly maxConcurrent = 2,
    private readonly retries = 3,
    private readonly baseDelayMs = 600,
  ) {}

  private async acquire(): Promise<void> {
    if (this.active < this.maxConcurrent) {
      this.active++;
      return;
    }
    await new Promise<void>((resolve) => this.waiting.push(resolve));
    this.active++;
  }

  private release(): void {
    this.active--;
    const next = this.waiting.shift();
    if (next) next();
  }

  get inFlight(): number {
    return this.active;
  }

  /** Runs `task` within the concurrency limit, retrying transient failures. */
  async run<T>(task: () => Promise<T>): Promise<T> {
    let attempt = 0;
    for (;;) {
      await this.acquire();
      try {
        return await task();
      } catch (err) {
        if (attempt >= this.retries || !isRetryable(err)) throw err;
        if (err instanceof OfflineError) throw err;
      } finally {
        this.release();
      }
      const jitter = Math.random() * 200;
      await sleep(this.baseDelayMs * 2 ** attempt + jitter);
      attempt++;
    }
  }
}
