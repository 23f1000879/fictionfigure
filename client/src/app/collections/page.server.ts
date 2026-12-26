import { API_BASE } from "@/lib/api";
import { fetchJsonOrThrow } from "@/lib/fetchJson";
import { getCategoriesOrThrow } from "@/lib/services/productService";
import type { PageResult } from "@/server/page";

/**
 * Cinematic backdrop for the universe browser, in priority order:
 * 1. `collections_hero_image_url` store setting (Admin → Settings → Universes page background)
 * 2. the first homepage hero slide's cinematic background (existing campaign art)
 * Nothing is invented: with neither set, the section falls back to a plain dark atmosphere.
 */
async function getBackdrop(): Promise<string | null> {
  const data = await fetchJsonOrThrow(`${API_BASE}/settings`);
  const configured = data?.settings?.collections_hero_image_url;
  if (typeof configured === "string" && configured.trim()) return configured.trim();
  const slide = (data?.carouselSlides || []).find((s: any) => s?.backgroundImage);
  return slide?.backgroundImage || null;
}

export async function load(): Promise<PageResult> {
  const [categories, backdrop] = await Promise.all([getCategoriesOrThrow(), getBackdrop()]);
  return {
    props: { categories, backdrop },
    metadata: {
      title: "Anime Collections & Universes",
      description:
        "Explore all authentic anime figure collections, scale statues, keychains, and exclusive merchandise at Fiction Figures.",
      canonical: "/collections",
    },
  };
}
