import { breadcrumbSchema, titleCase } from "@/lib/seo";
import { getProducts } from "@/lib/services/productService";
import { cardProduct } from "@/server/cardProduct";
import { optionalNumber, pageNumber } from "@/server/listingQuery";
import type { PageRequest, PageResult } from "@/server/page";

export const query = ["query", "category", "brand", "franchise", "material", "scale", "minPrice", "maxPrice", "inStockOnly", "featuredOnly", "sortBy", "page"];

export async function load({ query }: PageRequest): Promise<PageResult> {
  const filters = {
    query: query.query,
    category: query.category,
    brand: query.brand,
    franchise: query.franchise,
    material: query.material,
    scale: query.scale,
    minPrice: optionalNumber(query.minPrice),
    maxPrice: optionalNumber(query.maxPrice),
    inStockOnly: query.inStockOnly === "true",
    featuredOnly: query.featuredOnly === "true",
    sortBy: (query.sortBy as any) || "newest",
    page: pageNumber(query.page),
    limit: 12,
  };

  const { products, failed, ...listing } = await getProducts(filters);
  const activeCategoryObj = listing.categories.find((c: any) => c.slug === filters.category);

  const categorySlug = query.category;
  const franchiseName = query.franchise;
  const brandName = query.brand;

  let title = "Shop Anime Figures & Collectibles Online in India";
  let desc =
    "Shop anime figures, action figures, collectible statues, keychains and mystery boxes online at Fiction Figures. Pan-India delivery, Cash on Delivery and UPI.";

  let isIndexable = true;
  let canonical = "/shop";

  if (categorySlug) {
    const cat = activeCategoryObj;
    if (cat) {
      title = `${titleCase(cat.name)} — Shop Online in India`;
      desc =
        cat.description ||
        `Browse our premium collection of ${cat.name} action figures, statues, and keychains.`;
      // The collection page is the indexable home for a category.
      canonical = `/collections/${categorySlug}`;
    }
  } else if (franchiseName) {
    title = `${franchiseName} Figures & Statues`;
    desc = `Browse our premium collection of ${franchiseName} scale figures and collectibles.`;
    isIndexable = false;
  } else if (brandName) {
    title = `${brandName} Collectibles`;
    desc = `Explore premium designer figures and collectibles from ${brandName}.`;
    isIndexable = false;
  } else {
    const hasOtherFilters = Object.keys(query).some(
      (k) => k !== "page" && k !== "sortBy"
    );
    if (hasOtherFilters) {
      isIndexable = false;
    }
  }

  return {
    incomplete: failed,
    props: {
      ...listing,
      products: products.map(cardProduct),
      baseUrl: "/shop",
      title: activeCategoryObj ? activeCategoryObj.name : "Shop All Collectibles",
      eyebrow: activeCategoryObj ? "Collection" : "Curated Collector Catalog",
      description:
        activeCategoryObj?.description ||
        "Curated museum-grade statues, anime scale figures, designer toys, and articulated pieces.",
      categoryImage: activeCategoryObj?.imageUrl || activeCategoryObj?.image || null,
      activeCategorySlug: filters.category || "",
    },
    jsonLd: [
      breadcrumbSchema([
        { name: "Home", path: "/" },
        { name: "Shop", path: "/shop" },
        ...(activeCategoryObj ? [{ name: activeCategoryObj.name, path: `/collections/${activeCategoryObj.slug}` }] : []),
      ]),
    ],
    metadata: { title, description: desc, canonical, robots: { index: isIndexable, follow: true } },
  };
}
