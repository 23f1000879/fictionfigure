import { API_BASE } from "@/lib/api";
import { fetchJsonOrThrow } from "@/lib/fetchJson";
import { expandCatalogSearch } from "@/lib/typoSearch";

export interface ProductFilters {
  query?: string;
  category?: string;
  brand?: string;
  franchise?: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  sortBy?: string;
  page?: number;
  limit?: number;
}

/** For cached pages: throws when the API is down so an empty page is never saved. */
export async function getCategoriesOrThrow(): Promise<any[]> {
  const data = await fetchJsonOrThrow(`${API_BASE}/products/categories`);
  return data.categories || [];
}

/** For cached pages: throws when the API is down so an empty page is never saved. */
export async function getProductListOrThrow(params: { sortBy?: string; limit: number }): Promise<any[]> {
  const query = new URLSearchParams();
  if (params.sortBy) query.set("sortBy", params.sortBy);
  query.set("limit", String(params.limit));
  const data = await fetchJsonOrThrow(`${API_BASE}/products?${query.toString()}`);
  return data.products || [];
}

export async function getCategories() {
  try {
    const res = await fetch(`${API_BASE}/products/categories`, { signal: AbortSignal.timeout(15000) });
    if (res.ok) {
      const data = await res.json();
      return data.categories || [];
    }
  } catch (e) {
    console.error("getCategories error:", e);
  }
  return [];
}

export async function getProducts(filters: ProductFilters = {}) {
  const exact = await fetchProducts(filters);
  if (!filters.query?.trim() || exact.totalCount > 0) return { ...exact, searchExpanded: false };
  const expanded = await expandCatalogSearch(
    filters.query,
    page => fetchProducts({ ...filters, query: undefined, page, limit: 100 }),
    filters.page || 1,
    filters.limit || 12,
  );
  return expanded ? { ...exact, ...expanded, searchExpanded: true } : { ...exact, searchExpanded: false };
}

async function fetchProducts(filters: ProductFilters = {}) {
  try {
    const queryParams = new URLSearchParams();
    if (filters.query) queryParams.set("query", filters.query);
    if (filters.category) queryParams.set("category", filters.category);
    if (filters.brand) queryParams.set("brand", filters.brand);
    if (filters.franchise) queryParams.set("franchise", filters.franchise);
    if (filters.minPrice !== undefined) queryParams.set("minPrice", String(filters.minPrice));
    if (filters.maxPrice !== undefined) queryParams.set("maxPrice", String(filters.maxPrice));
    if (filters.inStockOnly) queryParams.set("inStockOnly", "true");
    if (filters.sortBy) queryParams.set("sortBy", filters.sortBy);
    if (filters.limit) queryParams.set("limit", String(filters.limit));
    if (filters.page) queryParams.set("page", String(filters.page));

    const res = await fetch(`${API_BASE}/products?${queryParams.toString()}`, { signal: AbortSignal.timeout(15000) });
    if (res.ok) {
      const data = await res.json();
      return {
        products: data.products || [],
        totalCount: data.totalCount || 0,
        totalPages: data.totalPages || 1,
        currentPage: data.currentPage || 1,
        categories: data.categories || [],
        brands: data.brands || [],
        franchises: data.franchises || [],
        failed: false,
      };
    }
  } catch (e) {
    console.error("getProducts error:", e);
  }

  return {
    products: [],
    totalCount: 0,
    totalPages: 1,
    currentPage: 1,
    categories: [],
    brands: [],
    franchises: [],
    /** The API did not answer, so "no products" may be wrong. */
    failed: true,
  };
}

/**
 * Product pages are cached, so a temporary API failure must not be mistaken for "no such
 * product": that would cache a 404. Only a real 404 returns product: null; any other failure
 * throws, and visitors keep seeing the last good cached page instead.
 */
export async function getProductBySlug(slug: string) {
  const res = await fetch(`${API_BASE}/products/${encodeURIComponent(slug)}`, { signal: AbortSignal.timeout(15000) });
  if (res.ok) return await res.json();
  if (res.status === 404 || res.status === 400) {
    return { product: null, relatedProducts: [] };
  }
  throw new Error(`getProductBySlug: API responded ${res.status}`);
}
