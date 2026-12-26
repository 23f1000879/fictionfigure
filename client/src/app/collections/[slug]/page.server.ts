import { OG_IMAGE, absoluteUrl, breadcrumbSchema, cleanText, metaDescription, titleCase } from "@/lib/seo";
import { getCategories, getProducts } from "@/lib/services/productService";
import { cardProduct } from "@/server/cardProduct";
import { optionalNumber, pageNumber } from "@/server/listingQuery";
import type { Metadata } from "@/server/metadata";
import type { PageRequest, PageResult } from "@/server/page";

export const query = ["brand", "franchise", "minPrice", "maxPrice", "inStockOnly", "sortBy", "page"];

function collectionMetadata(cat: any, query: PageRequest["query"]): Metadata {
  if (!cat) return { title: "Collection Not Found", robots: { index: false, follow: true } };
  const name = titleCase(cat.name);
  const title = `${name} — Shop Online in India`;
  const description = metaDescription(
    cat.description,
    `Shop ${name} at Fiction Figures: anime figures, collectibles and merchandise with pan-India delivery, Cash on Delivery and UPI.`
  );
  const canonical = `/collections/${cat.slug}`;
  return {
    title,
    description,
    canonical,
    // Filtered / sorted variants share the clean canonical; only the unfiltered view is indexed.
    robots: { index: !Object.keys(query).some((k) => k !== "page"), follow: true },
    openGraph: { title, description, url: canonical, image: cat.imageUrl ? { url: cat.imageUrl, alt: name } : OG_IMAGE },
  };
}

export async function load({ params: { slug }, query }: PageRequest): Promise<PageResult> {
  const [categories, { products, failed, categories: _all, ...listing }] = await Promise.all([
    getCategories(),
    getProducts({
      category: slug,
      brand: query.brand,
      franchise: query.franchise,
      minPrice: optionalNumber(query.minPrice),
      maxPrice: optionalNumber(query.maxPrice),
      inStockOnly: query.inStockOnly === "true",
      sortBy: query.sortBy || "newest",
      page: pageNumber(query.page),
      limit: 12,
    }),
  ]);
  const cat = categories.find((c: any) => c.slug === slug || c.id === slug);
  const name = titleCase(cat?.name || slug);

  const jsonLd: unknown[] = [
    breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Collections", path: "/collections" },
      { name, path: `/collections/${cat?.slug || slug}` },
    ]),
  ];
  if (products.length > 0) {
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name,
      itemListElement: products.map((p: any, i: number) => ({
        "@type": "ListItem",
        position: i + 1,
        url: absoluteUrl(`/products/${p.slug}`),
        name: cleanText(p.name),
      })),
    });
  }

  return {
    // No categories at all means the API did not answer.
    incomplete: failed || categories.length === 0,
    props: {
      ...listing,
      categories,
      products: products.map(cardProduct),
      baseUrl: `/collections/${slug}`,
      title: cat?.name || slug.toUpperCase(),
      eyebrow: "Collection",
      description:
        cat?.description || `Explore products in the ${cat?.name || slug} collection currently available in the Fiction Figures catalogue.`,
      categoryImage: cat?.imageUrl || cat?.image || null,
      activeCategorySlug: slug,
    },
    jsonLd,
    metadata: collectionMetadata(cat, query),
  };
}
