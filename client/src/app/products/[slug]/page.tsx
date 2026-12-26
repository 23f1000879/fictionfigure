import React from "react";
import { Header } from "@/components/storefront/Header";
import { Footer } from "@/components/storefront/Footer";
import { SectionHeading } from "@/components/home/SectionHeading";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import { SearchModal } from "@/components/search/SearchModal";
import { CartDrawer } from "@/components/cart/CartDrawer";

export default function ProductPage({ product, relatedProducts }: { product: any; relatedProducts: any[] }) {
  return (
    <>
      <Header />
      <SearchModal />
      <CartDrawer />

      <main className="bg-background text-foreground pt-5 pb-16 lg:pt-6 lg:pb-20">
        <div className="ff-container space-y-14 lg:space-y-16">
          <ProductDetailClient product={product} />

          {relatedProducts && relatedProducts.length > 0 && (
            <section className="space-y-4 lg:space-y-5" aria-label="Related figures">
              <SectionHeading
                eyebrow="Same Universe"
                title="You May Also Like"
                linkText={product.category?.slug ? `View all ${product.category.name}` : undefined}
                linkUrl={product.category?.slug ? `/collections/${product.category.slug}` : undefined}
              />
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 3xl:grid-cols-6 gap-3 lg:gap-4">
                {relatedProducts.map((relProduct: any) => (
                  <ProductCard key={relProduct.id} product={relProduct} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}
