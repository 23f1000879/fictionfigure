import React from "react";
import { Header } from "@/components/storefront/Header";
import { Footer } from "@/components/storefront/Footer";
import { SearchModal } from "@/components/search/SearchModal";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { GiftFinder, CollectorJournal } from "@/components/home/DiscoverySections";
import { CategoryShowcase } from "@/components/home/CategoryShowcase";
import { ProductSection } from "@/components/home/ProductSection";
import { BrandFaq } from "@/components/home/BrandFaq";
import type { HomeProps } from "./page.server";

export default function HomePage({ hero, worlds, products, more, faqs }: HomeProps) {
 return <><Header/><SearchModal/><CartDrawer/>
  <main className="concept-home flex-1 bg-background text-foreground"><h1 className="sr-only">Fiction Figures — Anime Figures, Manga &amp; Collectibles in India</h1>
   {hero && <HeroCarousel {...hero}/>}
   <div className="ff-container concept-home-body">
    {worlds && <CategoryShowcase categories={worlds} title="Find your world"/>}
    {products && <ProductSection title="Little finds. Big happiness." products={products} viewAllUrl="/shop?sortBy=newest" viewAllText="Explore new arrivals"/>}
    <GiftFinder/>
    {more.length>0 && <ProductSection title="More for your little universe." products={more}/>}
    <CollectorJournal/><BrandFaq faqs={faqs}/>
   </div>
  </main><Footer showValueStrip={false}/></>;
}
