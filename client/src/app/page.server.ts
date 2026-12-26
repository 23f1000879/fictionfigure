import { DEFAULT_HOMEPAGE_CMS_CONFIG } from "@/types/cms";
import { API_BASE } from "@/lib/api";
import { fetchJsonOrThrow } from "@/lib/fetchJson";
import { type CampaignSlide, resolveHeroSlides } from "@/lib/heroSlides";
import { faqPageSchema, organizationSchema, storeFactsFromSettings, storeFaqs, websiteSchema } from "@/lib/seo";
import { getCategoriesOrThrow, getProductListOrThrow } from "@/lib/services/productService";
import { cardProduct } from "@/server/cardProduct";
import type { PageResult } from "@/server/page";

export interface HomeProps {
  hero: { slides: CampaignSlide[]; secondaryLabel?: string; secondaryUrl?: string } | null;
  worlds: any[] | null;
  products: any[] | null;
  more: any[];
  faqs: { q: string; a: string }[];
}

export async function load(): Promise<PageResult> {
  // These throw if the API is down, so the last good homepage stays up instead of an empty one.
  const [products, popular, categories, heroData] = await Promise.all([
    getProductListOrThrow({ sortBy: "newest", limit: 8 }),
    getProductListOrThrow({ limit: 8 }),
    getCategoriesOrThrow(),
    fetchJsonOrThrow(`${API_BASE}/settings`),
  ]);
  const settings = heroData?.settings || {};
  const config = heroData?.homepageCmsConfig || DEFAULT_HOMEPAGE_CMS_CONFIG;
  const seen = new Set(products.map((product: any) => product.id));
  const selected: string[] = config?.shopByCategory?.selectedCategoryIds || [];
  const overrides: Record<string, string> = config?.shopByCategory?.imageOverrides || {};
  const worlds = (selected.length ? selected.map((id) => categories.find((category: any) => category.id === id)).filter(Boolean) : categories)
    .map((category: any) => (overrides[category.id] ? { ...category, imageUrl: overrides[category.id] } : category));
  const heroSection = config.sectionsOrder?.find((section: any) => section.id === "hero");
  const showHero = settings.homepage_hero_enabled !== "false" && heroSection?.enabled !== false;
  const facts = storeFactsFromSettings(settings);
  const faqs = storeFaqs(facts);

  const props: HomeProps = {
    hero: showHero
      ? { slides: resolveHeroSlides(heroData || {}), secondaryLabel: settings.homepage_hero_secondary_label, secondaryUrl: settings.homepage_hero_secondary_url }
      : null,
    worlds: config?.shopByCategory?.enabled !== false ? worlds : null,
    products: config?.newArrivals?.enabled !== false ? products.map(cardProduct) : null,
    more: config?.moreToCollect?.enabled !== false ? popular.filter((product: any) => !seen.has(product.id)).map(cardProduct) : [],
    faqs,
  };

  return {
    props,
    jsonLd: [organizationSchema(facts), websiteSchema(), faqPageSchema(faqs)],
    metadata: {
      title: { absolute: "Fiction Figures | Anime Figures & Collectibles Store in India" },
      description:
        "Shop anime figures, action figures, collectible statues, keychains and mystery boxes at Fiction Figures (fictionfigures.in). Pan-India delivery, Cash on Delivery and UPI.",
      canonical: "/",
      openGraph: {
        url: "/",
        description:
          "Shop anime figures, action figures, collectible statues, keychains and mystery boxes at Fiction Figures. Pan-India delivery, Cash on Delivery and UPI.",
      },
    },
  };
}
