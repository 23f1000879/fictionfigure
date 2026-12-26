interface FetchJsonOptions {
  revalidate: number;
  /** One try per entry in this list plus one; each value is the pause before the next try. */
  retryDelaysMs?: number[];
  timeoutMs?: number;
}

/**
 * GET JSON for cached (ISR) pages. Retries short API outages such as a restart or cold start,
 * then throws. Callers must let the error through: Next.js then keeps serving the last good
 * page, whereas returning empty data would publish a page with no products on it.
 */
export async function fetchJsonOrThrow(url: string, options: FetchJsonOptions): Promise<any> {
  const { revalidate, retryDelaysMs = [1000, 3000], timeoutMs = 15000 } = options;
  let lastError: unknown;
  for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attempt - 1]));
    try {
      const init = { next: { revalidate }, signal: AbortSignal.timeout(timeoutMs) };
      const res = await fetch(url, init as RequestInit);
      if (res.ok) return await res.json();
      lastError = new Error(`API responded ${res.status}`);
    } catch (e) {
      lastError = e;
    }
  }
  throw new Error(`Could not load ${url}: ${lastError instanceof Error ? lastError.message : lastError}`);
}
