import Image from "@/framework/Image";
import Link from "@/framework/Link";
import { formatPrice } from "@/lib/utils";

export interface MysteryBox { slug: string; image: string; price: number }

export function MysteryFeature({ box }: { box: MysteryBox }) {
  return (
    <section className="mystery ff-media" aria-labelledby="mystery-title">
      <div className="mystery-photo"><Image src={box.image} alt="The Hidden Drop mystery box, tied with a red ribbon" fill sizes="(max-width: 767px) 100vw, 900px" /></div>
      <div className="mystery-copy">
        <h2 id="mystery-title">One box.<br />No spoilers.</h2>
        <p>The Hidden Drop is a random mix of fandom goodies: mini figures, keychains, stickers and more. Contents vary from box to box.</p>
        <Link href={`/products/${box.slug}`} className="shelf-buy">Get the box, {formatPrice(box.price)}</Link>
      </div>
    </section>
  );
}
