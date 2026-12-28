import { DEFAULT_FIGURE_SHELF, DEFAULT_HOMEPAGE_CMS_CONFIG } from "@/types/cms";
import { API_BASE } from "@/lib/api";
import { fetchJsonOrThrow } from "@/lib/fetchJson";
import { type CampaignSlide, resolveHeroSlides } from "@/lib/heroSlides";
import { faqPageSchema, organizationSchema, storeFactsFromSettings, storeFaqs, websiteSchema } from "@/lib/seo";
import { primaryImageUrl } from "@/lib/productImages";
import { getCategoriesOrThrow, getProductListOrThrow } from "@/lib/services/productService";
import type { ShelfFigure } from "@/components/home/FigureShelf";
import type { GiftBudget } from "@/components/home/DiscoverySections";
import type { MysteryBox } from "@/components/home/MysteryFeature";
import { cardProduct } from "@/server/cardProduct";
import { giftBudgets, pickAcrossCategories, pickMysteryBox, pickShelf, shortName } from "@/server/homePicks";
import type { PageResult } from "@/server/page";

export interface HomeProps {
  hero: { slides: CampaignSlide[]; secondaryLabel?: string; secondaryUrl?: string } | null;
  figures: ShelfFigure[];
  shelfTitle: [string, string];
  worlds: any[] | null;
  products: any[] | null;
  mystery: MysteryBox | null;
  more: any[];
  gifts: GiftBudget[];
  faqs: { q: string; a: string }[];
}

const CATALOGUE_LIMIT = 100;

function shelfFigure(product: any): ShelfFigure {
  const variant = product.variants.find((option: any) => option.inventoryCount > 0);
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    shortName: shortName(product.name),
    brand: product.brand,
    world: product.category?.name || "Collectibles",
    image: primaryImageUrl(product.images, variant.imageUrl),
    price: variant.price || product.price,
    compareAtPrice: variant.compareAtPrice || product.compareAtPrice,
    left: variant.inventoryCount <= 3 ? variant.inventoryCount : undefined,
    variant: { id: variant.id, title: variant.title, sku: variant.sku || "" },
  };
}

export async function load(): Promise<PageResult> {
  // These throw if the API is down, so the last good homepage stays up instead of an empty one.
  const [products, catalogue, categories, heroData] = await Promise.all([
    getProductListOrThrow({ sortBy: "newest", limit: 8 }),
    getProductListOrThrow({ limit: CATALOGUE_LIMIT }),
    getCategoriesOrThrow(),
    fetchJsonOrThrow(`${API_BASE}/settings`),
  ]);
  const settings = heroData?.settings || {};
  const config = heroData?.homepageCmsConfig || DEFAULT_HOMEPAGE_CMS_CONFIG;
  const shelfConfig = { ...DEFAULT_FIGURE_SHELF, ...config.figureShelf };
  const shelf = shelfConfig.enabled ? pickShelf(catalogue, shelfConfig.selectedProductIds) : [];
  const box = pickMysteryBox(catalogue);
  const shown = new Set([...products, ...shelf, box].map((product: any) => product?.id));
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
    figures: shelf.map(shelfFigure),
    shelfTitle: [shelfConfig.titleLine1, shelfConfig.titleLine2],
    worlds: config?.shopByCategory?.enabled !== false ? worlds : null,
    products: config?.newArrivals?.enabled !== false ? products.map(cardProduct) : null,
    mystery: box && { slug: box.slug, image: primaryImageUrl(box.images), price: box.price },
    more: config?.moreToCollect?.enabled !== false ? pickAcrossCategories(catalogue.filter((product: any) => !shown.has(product.id)), 4).map(cardProduct) : [],
    gifts: giftBudgets(catalogue, shelf, catalogue.length < CATALOGUE_LIMIT).map(({ price, count, product }) => ({ price, count, image: primaryImageUrl(product.images) })),
    faqs,
  };

  return {
    props,
    jsonLd: [organizationSchema(facts), websiteSchema(), faqPageSchema(faqs)],
    metadata: {
      title: { absolute: "Fiction Figures | Anime Figures & Collectibles Store in India" },
      description:
        "Shop anime figures, action figures, collectible statues, keychains and mystery boxes at Fiction Figures (fictionfigures.in). Pan-India delivery and easy UPI payment.",
      canonical: "/",
      openGraph: {
        url: "/",
        description:
          "Shop anime figures, action figures, collectible statues, keychains and mystery boxes at Fiction Figures. Pan-India delivery and easy UPI payment.",
      },
    },
  };
}
