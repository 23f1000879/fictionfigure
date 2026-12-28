import React from "react";
import { Header } from "@/components/storefront/Header";
import { Footer } from "@/components/storefront/Footer";
import { SearchModal } from "@/components/search/SearchModal";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { FigureShelf } from "@/components/home/FigureShelf";
import { MysteryFeature } from "@/components/home/MysteryFeature";
import { GiftFinder, CollectorJournal } from "@/components/home/DiscoverySections";
import { CategoryShowcase } from "@/components/home/CategoryShowcase";
import { ProductSection } from "@/components/home/ProductSection";
import { BrandFaq } from "@/components/home/BrandFaq";
import type { HomeProps } from "./page.server";

export default function HomePage({ hero, figures, shelfTitle, worlds, products, mystery, more, gifts, faqs }: HomeProps) {
 return <><Header/><SearchModal/><CartDrawer/>
  <main className="concept-home flex-1 bg-background text-foreground"><h1 className="sr-only">Fiction Figures — Anime Figures, Manga &amp; Collectibles in India</h1>
   {hero && <HeroCarousel {...hero}/>}
   <FigureShelf figures={figures} title={shelfTitle}/>
   {worlds && <CategoryShowcase categories={worlds} title="Find your world"/>}
   <div className="ff-container concept-home-body">
    {products && <ProductSection title="Little finds. Big happiness." products={products} viewAllUrl="/shop?sortBy=newest" viewAllText="Explore new arrivals"/>}
   </div>
   {mystery && <MysteryFeature box={mystery}/>}
   <div className="ff-container concept-home-body">
    {more.length>0 && <ProductSection title="More for your little universe." products={more}/>}
    <GiftFinder budgets={gifts}/>
    <CollectorJournal photo={figures[1]?.image}/><BrandFaq faqs={faqs}/>
   </div>
  </main><Footer /></>;
}
