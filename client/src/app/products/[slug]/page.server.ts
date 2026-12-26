import {
  OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  absoluteUrl,
  breadcrumbSchema,
  cleanText,
  displayBrand,
  getStoreFacts,
  merchantReturnPolicy,
  metaDescription,
  shippingDetails,
  titleCase,
} from "@/lib/seo";
import { getProductBySlug } from "@/lib/services/productService";
import { cardProduct } from "@/server/cardProduct";
import type { Metadata } from "@/server/metadata";
import type { PageRequest, PageResult } from "@/server/page";

function productMetadata(product: any): Metadata {
  const name = cleanText(product.name);
  const brand = displayBrand(product.brand);
  const title = brand === SITE_NAME ? name : `${brand} ${name}`;
  const description = metaDescription(
    product.shortDescription || product.description,
    `Buy ${name} online in India at Fiction Figures. Pan-India delivery, Cash on Delivery and UPI.`
  );
  const url = `/products/${product.slug}`;
  const image = product.images?.[0]?.url;
  return { title, description, canonical: url, openGraph: { title, description, url, image: image ? { url: image, alt: name } : OG_IMAGE } };
}

export async function load({ params }: PageRequest): Promise<PageResult> {
  const [data, storeFacts] = await Promise.all([getProductBySlug(params.slug), getStoreFacts()]);
  if (!data?.product) return { notFound: true };

  const { product, relatedProducts } = data;
  const productName = cleanText(product.name);
  const productUrl = absoluteUrl(`/products/${product.slug}`);

  const currentVariant = product.variants?.[0];
  const inStock = currentVariant ? currentVariant.inventoryCount > 0 : false;

  const productSchema: any = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${productUrl}#product`,
    "name": productName,
    "url": productUrl,
    "image": product.images?.map((img: any) => img.url) || [],
    "description": metaDescription(product.shortDescription || product.description, productName, 5000),
    "sku": cleanText(product.sku) || product.id,
    "brand": { "@type": "Brand", "name": displayBrand(product.brand) },
    ...(product.category?.name ? { "category": titleCase(product.category.name) } : {}),
    "offers": {
      "@type": "Offer",
      "url": productUrl,
      "priceCurrency": "INR",
      "price": product.price,
      "itemCondition": "https://schema.org/NewCondition",
      "availability": inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      "priceValidUntil": "2027-12-31",
      "seller": { "@id": `${SITE_URL}/#organization`, "@type": "Organization", "name": SITE_NAME },
      "shippingDetails": shippingDetails(storeFacts, Number(product.price) || 0),
      "hasMerchantReturnPolicy": merchantReturnPolicy(),
    },
  };

  if (product.reviewCount && product.reviewCount > 0 && product.rating) {
    productSchema.aggregateRating = {
      "@type": "AggregateRating",
      "ratingValue": product.rating,
      "reviewCount": product.reviewCount,
      "bestRating": "5",
      "worstRating": "1",
    };

    if (product.reviews && product.reviews.length > 0) {
      productSchema.review = product.reviews.slice(0, 3).map((r: any) => ({
        "@type": "Review",
        "author": {
          "@type": "Person",
          "name": r.authorName || "Anonymous Collector",
        },
        "datePublished": new Date(r.createdAt || Date.now())
          .toISOString()
          .split("T")[0],
        "reviewBody": r.comment || "",
        "name": r.title || "Collector Review",
        "reviewRating": {
          "@type": "Rating",
          "ratingValue": r.rating,
          "bestRating": "5",
          "worstRating": "1",
        },
      }));
    }
  }

  const crumbs = breadcrumbSchema([
    { name: "Home", path: "/" },
    { name: "Shop", path: "/shop" },
    ...(product.category?.slug ? [{ name: titleCase(product.category.name), path: `/collections/${product.category.slug}` }] : []),
    { name: productName, path: `/products/${product.slug}` },
  ]);

  return {
    props: { product, relatedProducts: (relatedProducts || []).map(cardProduct) },
    jsonLd: [productSchema, crumbs],
    metadata: productMetadata(product),
  };
}
