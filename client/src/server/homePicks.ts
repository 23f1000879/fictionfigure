/** Choosing which products the homepage features. Pure functions, no imports, so tests run them directly. */

// The shelf shows single figures lit on black; boxes, books and wall art would look out of place on it.
const NOT_A_FIGURE = /mystery|manga|novel|book|tapestr|poster|keychain|sticker|cloth|shirt/i;

const inStock = (product: any) => (product.variants || []).some((variant: any) => variant.inventoryCount > 0);

/** Takes products one category at a time, so a big category can't crowd out the small ones. */
export function pickAcrossCategories(products: any[], count: number): any[] {
  const groups = new Map<string, any[]>();
  for (const product of products) {
    const key = product.category?.name || "";
    groups.set(key, [...(groups.get(key) || []), product]);
  }
  const queues = [...groups.values()];
  const picked: any[] = [];
  for (let round = 0; picked.length < count && queues.some((queue) => queue.length > round); round++) {
    for (const queue of queues) if (queue[round] && picked.length < count) picked.push(queue[round]);
  }
  return picked;
}

/** Figures for the shelf: in stock, with a photo, best photographed first. */
export function pickShelf(products: any[], chosenIds: string[] = [], count = 12): any[] {
  // The admin's own choice wins, in their order; sold-out figures step aside until they are back.
  const chosen = chosenIds.map((id) => products.find((product) => product.id === id)).filter((product) => product?.images?.length && inStock(product));
  if (chosen.length) return chosen.slice(0, count);
  const figures = products
    .filter((product) => product.images?.length && inStock(product) && !product.isClothing && !NOT_A_FIGURE.test(product.category?.name || ""))
    .sort((a, b) => Math.min(b.images.length, 3) - Math.min(a.images.length, 3));
  return pickAcrossCategories(figures, count);
}

/** The store's own mystery box, or null when it is sold out or removed. */
export function pickMysteryBox(products: any[]): any | null {
  return products.find((product) => /hidden drop/i.test(product.name) && product.images?.length && inStock(product)) || null;
}

/** Gift price bands with a figure that fits each. `complete` is false when only part of the catalogue was read, so no count is shown. */
export function giftBudgets(products: any[], shelf: any[], complete: boolean): { price: number; count: number | null; product: any }[] {
  const used = new Set<string>();
  return [199, 499, 999].flatMap((price) => {
    const affordable = products.filter((product) => product.price <= price && product.images?.length && inStock(product));
    const candidates = [...shelf, ...affordable].filter((product) => affordable.includes(product) && !used.has(product.id));
    // The dearest one that fits, so each band shows something different.
    const product = candidates.sort((a, b) => b.price - a.price)[0];
    if (!product) return [];
    used.add(product.id);
    return [{ price, count: complete ? affordable.length : null, product }];
  });
}

/** "Nami Egghead Arc PVC Figurine for Anime Fans & Desk Decor | One Piece" -> "Nami Egghead Arc PVC Figurine" */
export function shortName(name: string): string {
  return name.split("|")[0].replace(/\s+for Anime Fans.*$/i, "").replace(/\s*\([^)]*\)\s*$/, "").trim() || name;
}
