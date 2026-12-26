import React from "react";
import { Header } from "@/components/storefront/Header";
import { Footer } from "@/components/storefront/Footer";
import { SearchModal } from "@/components/search/SearchModal";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CollectionListingView } from "@/components/collection/CollectionListingView";

export default function CollectionPage(props: React.ComponentProps<typeof CollectionListingView>) {
  return (
    <>
      <Header />
      <SearchModal />
      <CartDrawer />

      <main className="flex-1 bg-background text-foreground pb-10 lg:pb-14">
        <CollectionListingView {...props} />
      </main>

      <Footer />
    </>
  );
}
