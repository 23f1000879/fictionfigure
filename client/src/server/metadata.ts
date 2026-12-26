import { OG_IMAGE, OPEN_GRAPH_DEFAULTS, SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_URL } from "@/lib/seo";

export interface Metadata {
  /** Shown as "<title> | Fiction Figures"; use absolute to opt out. */
  title?: string | { absolute: string };
  description?: string;
  canonical?: string;
  robots?: { index: boolean; follow: boolean };
  openGraph?: { title?: string; description?: string; url?: string; image?: { url: string; alt?: string; width?: number; height?: number } };
}

const DEFAULT_TITLE = "Fiction Figures | Anime Figures & Collectibles Store in India";

export const escapeHtml = (value: unknown) =>
  String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const absolute = (url: string) => (url === "/" ? SITE_URL : url.startsWith("/") ? `${SITE_URL}${url}` : url);

export function pageTitle({ title }: Metadata): string {
  if (!title) return DEFAULT_TITLE;
  return typeof title === "string" ? `${title} | ${SITE_NAME}` : title.absolute;
}

export function metadataTags(page: Metadata): string {
  const title = pageTitle(page);
  const description = page.description || SITE_DESCRIPTION;
  const og = page.openGraph || {};
  const shareTitle = og.title || title;
  const shareDescription = og.description || description;
  const image = og.image || OG_IMAGE;
  const verification = {
    "google-site-verification": process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION,
  };

  const named: [string, string | undefined][] = [
    ["description", description],
    ["application-name", SITE_NAME],
    ["author", SITE_NAME],
    ["keywords", SITE_KEYWORDS.join(",")],
    ["creator", SITE_NAME],
    ["publisher", SITE_NAME],
    ["robots", page.robots ? `${page.robots.index ? "index" : "noindex"}, ${page.robots.follow ? "follow" : "nofollow"}` : "index, follow"],
    ["googlebot", page.robots ? undefined : "index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1"],
    ["category", "shopping"],
    ["format-detection", "telephone=no, address=no, email=no"],
    ...Object.entries(verification),
    ["twitter:card", "summary_large_image"],
    ["twitter:title", shareTitle],
    ["twitter:description", shareDescription],
    ["twitter:image", absolute(image.url)],
  ];
  const properties: [string, string | number | undefined][] = [
    ["og:title", shareTitle],
    ["og:description", shareDescription],
    ["og:url", og.url && absolute(og.url)],
    ["og:site_name", OPEN_GRAPH_DEFAULTS.siteName],
    ["og:locale", OPEN_GRAPH_DEFAULTS.locale],
    ["og:image", absolute(image.url)],
    ["og:image:width", image.width],
    ["og:image:height", image.height],
    ["og:image:alt", image.alt],
    ["og:type", OPEN_GRAPH_DEFAULTS.type],
  ];

  return [
    `<title>${escapeHtml(title)}</title>`,
    page.canonical ? `<link rel="canonical" href="${escapeHtml(absolute(page.canonical))}">` : "",
    `<link rel="author" href="${SITE_URL}">`,
    ...named.filter(([, value]) => value).map(([name, value]) => `<meta name="${name}" content="${escapeHtml(value)}">`),
    ...properties.filter(([, value]) => value).map(([name, value]) => `<meta property="${name}" content="${escapeHtml(value)}">`),
  ].join("");
}
