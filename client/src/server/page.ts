import type { Metadata } from "./metadata";

export interface PageRequest {
  params: Record<string, string>;
  query: Record<string, string | undefined>;
}

export interface PageResult {
  props?: Record<string, any>;
  metadata?: Metadata;
  /** Structured data for search engines. */
  jsonLd?: unknown[];
  notFound?: boolean;
  /** Part of the data could not be loaded: show the page, but never keep it for other visitors. */
  incomplete?: boolean;
}

/** What a page.server.ts file exports. */
export interface ServerPage {
  /** Query parameters that change the page; all others are ignored. */
  query?: string[];
  load(request: PageRequest): PageResult | Promise<PageResult>;
}
