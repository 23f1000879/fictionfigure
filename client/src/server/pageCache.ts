export interface CachedPage {
  status: number;
  html: string;
  data: string;
  /** Set when the page must not be kept (some data was missing). */
  uncacheable?: boolean;
}

interface Slot {
  page: CachedPage;
  freshUntil: number;
  size: number;
}

/**
 * Keeps rendered pages in memory. A page past its lifetime is still served at once while a new
 * copy is built in the background; if that fails (e.g. the API is down) the last good copy stays.
 */
export function createPageCache({ ttlMs = 60_000, retryMs = 10_000, maxBytes = 24_000_000, now = Date.now } = {}) {
  const slots = new Map<string, Slot>();
  const building = new Map<string, Promise<CachedPage>>();
  let bytes = 0;

  const remove = (key: string) => {
    bytes -= slots.get(key)?.size ?? 0;
    slots.delete(key);
  };
  const store = (key: string, page: CachedPage) => {
    remove(key);
    const size = (page.html.length + page.data.length) * 2;
    slots.set(key, { page, size, freshUntil: now() + ttlMs });
    bytes += size;
    // Least recently used pages go first, so odd URLs cannot fill the server's memory.
    while (bytes > maxBytes && slots.size > 1) remove(slots.keys().next().value!);
  };

  const build = (key: string, render: () => Promise<CachedPage>) => {
    const running = building.get(key);
    if (running) return running;
    const job = render()
      .then((page) => {
        const slot = slots.get(key);
        if (!page.uncacheable) store(key, page);
        else if (slot) slot.freshUntil = now() + retryMs;
        return page;
      })
      .catch((error) => {
        const slot = slots.get(key);
        if (slot) slot.freshUntil = now() + retryMs;
        throw error;
      })
      .finally(() => building.delete(key));
    building.set(key, job);
    return job;
  };

  return async (key: string, render: () => Promise<CachedPage>): Promise<CachedPage> => {
    const slot = slots.get(key);
    if (!slot) return build(key, render);
    slots.delete(key);
    slots.set(key, slot); // most recently used
    if (now() >= slot.freshUntil) build(key, render).catch((error) => console.error(`[pages] Kept the last good copy of ${key}:`, error.message));
    return slot.page;
  };
}
