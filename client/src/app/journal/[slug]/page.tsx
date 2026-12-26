import Link from "@/framework/Link";
import Image from "@/framework/Image";
import { Header } from "@/components/storefront/Header";
import { Footer } from "@/components/storefront/Footer";
import { SearchModal } from "@/components/search/SearchModal";
import { CartDrawer } from "@/components/cart/CartDrawer";

export default function JournalPage({ guide }: { guide: { title: string; intro: string; sections: string[][] } }) {
  return <><Header /><SearchModal /><CartDrawer /><main className="ff-container flex-1"><article className="concept-article">
    <nav className="concept-shop-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link> / Collector journal</nav>
    <span className="ff-eyebrow">The collector journal</span><h1>{guide.title}</h1><p>{guide.intro}</p>
    <div className="relative aspect-[2/1] rounded-2xl overflow-hidden my-8"><Image src="/campaign/fandom-podium.webp" alt="Anime-inspired figurines arranged at different heights" fill sizes="(max-width: 800px) 100vw, 800px" className="object-cover" /></div>
    {guide.sections.map(([heading, text]) => <section key={heading}><h2>{heading}</h2><p>{text}</p></section>)}
    <Link href="/shop" className="ff-btn ff-btn-gold">Find your next collectible</Link>
  </article></main><Footer showValueStrip={false} /></>;
}
