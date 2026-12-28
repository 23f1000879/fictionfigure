import { collectionLabel } from "@/lib/collectionLabel";
import React from "react";
import Image from "@/framework/Image";
import Link from "@/framework/Link";
import { Sparkles } from "lucide-react";
import { CategoryTileData } from "@/components/collection/CategoryTile";
export type CategoryItem = CategoryTileData & { description?: string | null };
interface CategoryShowcaseProps { categories: CategoryItem[]; eyebrow?: string; title?: string; description?: string; viewAllText?: string; viewAllUrl?: string; layout?: "full"|"compact"; }
export function CategoryShowcase({categories,title="Find your world",viewAllUrl="/collections"}:CategoryShowcaseProps) {
 if(!categories.length)return null;
 const shown = categories.slice(0, 8);
 // Rows of four slanted panels, like a manga page.
 const rows = [shown.slice(0, 4), shown.slice(4)].filter(row => row.length);
 return <section className="manga" aria-labelledby="worlds-title">
  <div className="ff-container manga-heading"><h2 id="worlds-title" className="concept-section-title">{title}</h2>{categories.length > 8 && <Link href={viewAllUrl} className="concept-text-link">Explore all</Link>}</div>
  {rows.map((row, index) => <div key={index} className="manga-row">
   {row.map(category => <Link key={category.id} href={`/collections/${category.slug}`} className="manga-panel ff-media">
    <div className="manga-art">{category.imageUrl || category.image ? <Image src={(category.imageUrl || category.image)!} alt="" fill sizes="(max-width: 767px) 70vw, 640px"/> : <Sparkles aria-hidden/>}</div>
    <div className="manga-label"><h3>{collectionLabel(category.name)}</h3>{category._count?.products ? <p>{category._count.products} {category._count.products === 1 ? "item" : "items"}</p> : null}</div>
   </Link>)}
  </div>)}
 </section>;
}
