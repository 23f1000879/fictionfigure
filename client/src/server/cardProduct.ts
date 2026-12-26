/** Only what a product card shows, so listing pages don't send every description to the visitor. */
export function cardProduct(product: any) {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    brand: product.brand,
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    rating: product.rating,
    reviewCount: product.reviewCount,
    category: product.category && { name: product.category.name },
    images: (product.images || []).map((image: any) => ({ url: image.url, altText: image.altText, sortOrder: image.sortOrder, isPrimary: image.isPrimary })),
    variants: product.variants?.map((variant: any) => ({
      id: variant.id,
      title: variant.title,
      price: variant.price,
      compareAtPrice: variant.compareAtPrice,
      sku: variant.sku,
      inventoryCount: variant.inventoryCount,
      imageUrl: variant.imageUrl,
    })),
  };
}
