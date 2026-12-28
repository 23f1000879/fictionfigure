import Image from "@/framework/Image";
import Link from "@/framework/Link";
import { BookOpen, Sparkles, ArrowRight } from "lucide-react";

export interface GiftBudget { price: number; count: number | null; image: string }

export function GiftFinder({ budgets }: { budgets: GiftBudget[] }) {
  if (!budgets.length) return null;
  return <section aria-labelledby="gift-title">
    <h2 id="gift-title" className="concept-section-title">Good gifts, without the guesswork.</h2>
    <ul className="gifts">{budgets.map(({ price, count, image }) => <li key={price}><Link href={`/shop?maxPrice=${price}`} className="ff-media">
      <Image src={image} alt="" fill sizes="(max-width: 767px) 100vw, 460px" />
      <span className="gift-copy"><span>Under</span><strong>₹{price}</strong>{count && <small>{count} to choose from</small>}</span>
      <ArrowRight aria-hidden />
    </Link></li>)}</ul>
  </section>;
}

const articles = [
  { slug: "your-first-anime-figure", title: "Your first anime figure: a simple guide", text: "New to collecting? Find a piece you love, at a price that feels right.", icon: BookOpen },
  { slug: "style-a-small-collection", title: "How to style a small collection", text: "A few thoughtful touches can turn a shelf into your favourite corner.", icon: Sparkles },
];

export function CollectorJournal({ photo }: { photo?: string }) {
  return <section className="concept-journal" aria-labelledby="journal-title"><h2 id="journal-title" className="concept-section-title">From the collector journal</h2><div className="concept-journal-grid">
    {articles.map(({slug, title, text, icon: Icon}, index) => <Link href={`/journal/${slug}`} key={slug} className="concept-journal-card">
      <div className={`concept-journal-image concept-journal-image-${index}`}><Image src={index === 0 && photo ? photo : "/campaign/fandom-podium.webp"} alt="" fill sizes="(max-width: 767px) 45vw, 340px" className="object-cover" /><Icon aria-hidden /></div>
      <div><h3>{title}</h3><p>{text}</p><span className="concept-text-link">Read the guide</span></div>
    </Link>)}
  </div></section>;
}
