import type { PageRequest, PageResult } from "@/server/page";

const guides: Record<string, { title: string; intro: string; sections: string[][] }> = {
  "your-first-anime-figure": {
    title: "Your first anime figure: a simple guide",
    intro: "You don’t need a huge shelf or a huge budget to start collecting. Start with a character you love and a piece that makes you smile.",
    sections: [
      ["Start with your favourite world", "Think about the series, character or scene that means something to you. A collection feels more personal when it follows your interests rather than whatever happens to be popular."],
      ["Set a comfortable budget", "Compare the product price with the full delivered cost before you buy. Check the shipping threshold, payment options and any fees at checkout. Smaller desk figures and keychains can be an easy way to begin."],
      ["Look closely at the listing", "Check the photos, dimensions, material, variant and manufacturer information when provided. For a mystery item, read what is guaranteed and what is random. Don’t assume that a character shown in an example image is the one you will receive."],
      ["Choose a spot before it arrives", "Measure your shelf or desk, leave space around the figure and keep it away from direct sunlight and heat. Follow the maker’s care guidance, and keep the packaging if you might move or store the piece later."],
    ],
  },
  "style-a-small-collection": {
    title: "How to style a small collection",
    intro: "A small collection can make a big impression. Give each piece a little room and let your favourite characters do the talking.",
    sections: [
      ["Build around one favourite", "Choose a centrepiece and arrange a few smaller items around it. A figure, a manga volume and a simple backdrop can be enough to create a little corner of your favourite world."],
      ["Use different heights", "A stable display riser can make a back row easier to see. Check its weight capacity and make sure figures sit securely on a level surface. Keep fragile pieces away from shelf edges."],
      ["Leave breathing room", "You don’t have to fill every gap. A little empty space makes shapes and details easier to appreciate. Group by series, colour or size, then step back and see what feels balanced."],
      ["Keep your display easy to care for", "Avoid direct sun, damp areas and heat sources. Dust gently with a clean soft brush, following the manufacturer’s instructions. Rotate pieces when you want a fresh look rather than crowding more into the same space."],
    ],
  },
};

export function load({ params: { slug } }: PageRequest): PageResult {
  const guide = Object.hasOwn(guides, slug) ? guides[slug] : null;
  if (!guide) return { notFound: true };
  return { props: { guide }, metadata: { title: guide.title, description: guide.intro, canonical: `/journal/${slug}` } };
}
