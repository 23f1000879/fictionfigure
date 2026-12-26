import type { Metadata } from "./metadata";

/** Titles and descriptions of pages that need no data from the API. */
const PUBLIC_PAGES: Record<string, Metadata> = {
  "/about": {
    title: "About Fiction Figures — Anime Collectibles Store",
    description: "Learn about Fiction Figures: sourcing 100% authentic designer statues and reinforced protective collector packing.",
  },
  "/contact": {
    title: "Contact Us — Customer Support",
    description: "Get in touch with the Fiction Figures support team. Reach us for order status, shipping inquiries, and replacement checks.",
  },
  "/privacy": {
    title: "Privacy Policy",
    description: "Understand how Fiction Figures collects, uses, and protects your personal account data and billing details.",
  },
  "/returns": {
    title: "Returns & Replacements Policy",
    description: "Review our replacement guidelines: 48-hour reporting window for transit damage, art box integrity, and support hours.",
  },
  "/shipping": {
    title: "Shipping & Delivery in India",
    description: "Read our delivery policies: Pan-India courier coverage, dispatching from Bikaner (Rajasthan), protective collector layering, and free shipping thresholds.",
  },
  "/terms": {
    title: "Terms & Conditions",
    description: "Read the official terms, user account responsibilities, order policies, and conditions governing the Fiction Figures storefront.",
  },
};

const PRIVATE_SECTIONS = ["account", "admin", "cart", "checkout", "design-system", "login", "order", "register"];

export function staticPageMetadata(id: string): Metadata {
  if (PUBLIC_PAGES[id]) return { ...PUBLIC_PAGES[id], canonical: id };
  if (PRIVATE_SECTIONS.includes(id.split("/")[1])) return { robots: { index: false, follow: false } };
  return {};
}
