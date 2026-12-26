import React from "react";
import { renderToString } from "react-dom/server";
import { App } from "@/framework/App";
import { PreloadContext, type ImagePreload } from "@/framework/Image";
import { loadPage, routeIds } from "@/framework/pages";
import { NOT_FOUND, createMatcher, routeIdFromFile } from "@/framework/routes";
import { API_BASE } from "@/lib/api";
import { jsonLd } from "@/lib/seo";
import { escapeHtml, metadataTags, pageTitle } from "./metadata";
import type { PageResult, ServerPage } from "./page";
import { createPageCache, type CachedPage } from "./pageCache";
import { staticPageMetadata } from "./staticPages";

/** Where the built scripts and styles are (from the build manifest). */
export interface Assets {
  build: string;
  head(routeId: string): string;
  entry: string;
}

const serverPages = Object.fromEntries(
  Object.entries(import.meta.glob<ServerPage>("../app/**/page.server.ts", { eager: true })).map(([file, page]) => [routeIdFromFile(file), page])
);
const match = createMatcher(routeIds);
const cached = createPageCache();

const THEME_SCRIPT = `(function(){try{var n=localStorage.getItem("fictionfigure_theme")==="night",d=document.documentElement;d.classList.toggle("dark",n);d.setAttribute("data-theme",n?"night":"day")}catch(e){}})()`;

const HEAD_START = `<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">`
  + `<link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>`
  + `<link rel="preload" href="/fonts/oswald-latin.woff2" as="font" type="font/woff2" crossorigin>`
  + `<link rel="preconnect" href="https://res.cloudinary.com">`
  + `<link rel="preconnect" href="${new URL(API_BASE).origin}" crossorigin>`;
const HEAD_END = `<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#19162E">`
  + `<meta name="theme-color" media="(prefers-color-scheme: light)" content="#FFFFFF">`
  + `<meta name="color-scheme" content="light dark">`
  + `<link rel="manifest" href="/manifest.webmanifest">`
  + `<link rel="icon" href="/favicon.ico" type="image/x-icon" sizes="16x16">`
  + `<link rel="icon" href="/icon.png" type="image/png" sizes="512x512">`
  + `<link rel="apple-touch-icon" href="/apple-icon.png" type="image/png" sizes="180x180">`
  + `<script>${THEME_SCRIPT}</script>`;

const imagePreload = ({ src, srcSet, sizes }: ImagePreload) =>
  srcSet
    ? `<link rel="preload" as="image" imagesrcset="${escapeHtml(srcSet)}" imagesizes="${escapeHtml(sizes)}" fetchpriority="high">`
    : `<link rel="preload" as="image" href="${escapeHtml(src)}" fetchpriority="high">`;

async function build(assets: Assets, path: string, search: string, id: string, params: Record<string, string>): Promise<CachedPage> {
  const query = Object.fromEntries(new URLSearchParams(search));
  let result: PageResult = serverPages[id] ? await serverPages[id].load({ params, query }) : { metadata: staticPageMetadata(id) };
  let status = 200;
  if (id === NOT_FOUND || result.notFound) {
    status = 404;
    id = NOT_FOUND;
    result = { metadata: { robots: { index: false, follow: false } } };
  }

  const { props = {}, metadata = {}, jsonLd: schemas = [] } = result;
  const loaded = await loadPage(id);
  const preloads = new Map<string, ImagePreload>();
  const body = renderToString(
    <PreloadContext.Provider value={(image) => preloads.set(image.src, image)}>
      <App view={{ ...loaded, props, location: { path, search, params } }} />
    </PreloadContext.Provider>
  );

  const data = JSON.stringify({ id, params, props, title: pageTitle(metadata), build: assets.build });
  const html = `<!DOCTYPE html><html lang="en-IN" class="h-full antialiased"><head>${HEAD_START}${assets.head(id)}`
    + [...preloads.values()].map(imagePreload).join("")
    + metadataTags(metadata) + HEAD_END
    + schemas.map((schema) => `<script type="application/ld+json">${jsonLd(schema).__html}</script>`).join("")
    + `</head><body class="min-h-full flex flex-col bg-background text-foreground font-sans selection:bg-[#F5C518] selection:text-[#0A0A0C]">`
    // display:contents keeps the page's own elements as direct flex children of <body>.
    + `<div id="app" style="display:contents">${body}</div>`
    + `<script type="application/json" id="page-data">${jsonLd(JSON.parse(data)).__html}</script>`
    + `<script type="module" src="${assets.entry}"></script></body></html>`;
  return { status, html, data, uncacheable: result.incomplete };
}

export function getPage(assets: Assets, path: string, requestQuery: URLSearchParams): Promise<CachedPage> {
  const route = match(path);
  // All unknown addresses share one cached "not found" page.
  if (!route) return cached(NOT_FOUND, () => build(assets, "/404", "", NOT_FOUND, {}));

  const used = new URLSearchParams();
  for (const name of serverPages[route.id]?.query ?? []) {
    const value = requestQuery.get(name);
    if (value) used.set(name, value);
  }
  const search = used.size ? `?${used}` : "";
  return cached(path + search, () => build(assets, path, search, route.id, route.params));
}
