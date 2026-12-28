import React, { useLayoutEffect, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import "./app/fonts.css";
import "./app/globals.css";
import "./app/redesign.css";
import "./app/concept.css";
import "./app/campaign.css";
import "./app/home.css";
import { App, type View } from "./framework/App";
import { loadPage } from "./framework/pages";
import { navigation, type NavigateOptions } from "./framework/router";

interface PageData {
  id: string;
  params: Record<string, string>;
  props: Record<string, any>;
  title: string;
  build: string;
}
interface Entry { view: View; title: string }

const initial: PageData = JSON.parse(document.getElementById("page-data")!.textContent!);

/** Pages loaded recently (including on hover) are reused for this long. */
const DATA_TTL = 30_000;
const dataCache = new Map<string, { at: number; entry: Promise<Entry> }>();

async function requestPage(path: string, search: string): Promise<Entry> {
  const response = await fetch(`/_data${path}${search}`);
  if (!response.ok && response.status !== 404) throw new Error(`Page responded ${response.status}`);
  const data: PageData = await response.json();
  // The site was updated since this tab opened: a full load picks up the new version.
  if (data.build !== initial.build) throw new Error("New version available");
  const loaded = await loadPage(data.id);
  return { title: data.title, view: { ...loaded, props: data.props, location: { path, search, params: data.params } } };
}

function getPage(path: string, search: string): Promise<Entry> {
  const key = path + search;
  const cached = dataCache.get(key);
  if (cached && Date.now() - cached.at < DATA_TTL) return cached.entry;
  const entry = requestPage(path, search);
  dataCache.delete(key);
  dataCache.set(key, { at: Date.now(), entry });
  if (dataCache.size > 40) dataCache.delete(dataCache.keys().next().value!);
  entry.catch(() => dataCache.delete(key));
  return entry;
}

const cleanPath = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") || "/" : path);

/** Pages by history entry, so Back and Forward are instant and return to the same spot. */
const visited = new Map<string, { entry: Entry; x: number; y: number }>();
const newKey = () => Math.random().toString(36).slice(2);

function Root({ first }: { first: Entry }) {
  const [current, setCurrent] = useState<{ entry: Entry; scroll: { x: number; y: number } | { hash: string } | null }>({ entry: first, scroll: null });
  const [pending, setPending] = useState(false);

  useLayoutEffect(() => {
    const { scroll } = current;
    if (!scroll) return;
    const target = "hash" in scroll ? document.getElementById(scroll.hash) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo({ left: "x" in scroll ? scroll.x : 0, top: "y" in scroll ? scroll.y : 0, behavior: "instant" });
  }, [current]);

  // A layout effect so navigation is ready before any page's own effects (e.g. sign-in redirects) run.
  useLayoutEffect(() => {
    let key: string = history.state?.key || newKey();
    let shown = { path: location.pathname, search: location.search, entry: first };
    let latest = 0;
    history.replaceState({ key }, "");
    history.scrollRestoration = "manual";

    const remember = () => {
      visited.delete(key);
      visited.set(key, { entry: shown.entry, x: window.scrollX, y: window.scrollY });
      if (visited.size > 20) visited.delete(visited.keys().next().value!);
    };
    const show = (entry: Entry, scroll: { x: number; y: number } | { hash: string } | null) => {
      shown = { path: location.pathname, search: location.search, entry };
      document.title = entry.title;
      setPending(false);
      setCurrent({ entry, scroll });
    };

    navigation.go = async (href: string, { replace = false, scroll = true }: NavigateOptions = {}) => {
      const url = new URL(href, location.href);
      if (url.origin !== location.origin) {
        if (/^https?:$/.test(url.protocol)) location.assign(url.href);
        return;
      }
      const run = ++latest;
      const path = cleanPath(url.pathname);
      setPending(true);
      try {
        const entry = await getPage(path, url.search);
        if (run !== latest) return;
        remember();
        if (replace || path + url.search + url.hash === location.pathname + location.search + location.hash) {
          history.replaceState({ key }, "", path + url.search + url.hash);
        } else {
          key = newKey();
          history.pushState({ key }, "", path + url.search + url.hash);
        }
        show(entry, url.hash ? { hash: decodeURIComponent(url.hash.slice(1)) } : scroll ? { x: 0, y: 0 } : null);
      } catch {
        if (run === latest) location.assign(url.href);
      }
    };
    navigation.prefetch = (href: string) => {
      const url = new URL(href, location.href);
      if (url.origin === location.origin) getPage(cleanPath(url.pathname), url.search).catch(() => {});
    };

    const onPopState = async (event: PopStateEvent) => {
      const run = ++latest;
      // Jumps to an anchor on the same page need no new content.
      if (location.pathname === shown.path && location.search === shown.search) {
        remember();
        key = event.state?.key || newKey();
        if (!event.state?.key) history.replaceState({ key }, "");
        const saved = visited.get(key);
        if (saved) window.scrollTo({ left: saved.x, top: saved.y, behavior: "instant" });
        setPending(false);
        return;
      }
      remember();
      key = event.state?.key || newKey();
      const saved = visited.get(key);
      if (saved) return show(saved.entry, saved);
      try {
        const entry = await getPage(cleanPath(location.pathname), location.search);
        if (run === latest) show(entry, { x: 0, y: 0 });
      } catch {
        if (run === latest) location.reload();
      }
    };
    // Let the browser restore the position itself on reload or when returning from another site.
    const onPageHide = () => { history.scrollRestoration = "auto"; };
    const onPageShow = () => { history.scrollRestoration = "manual"; };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  return (
    <>
      <App view={current.entry.view} pending={pending} />
      {/* Screen readers hear the new page's title after a navigation. */}
      <div aria-live="assertive" className="sr-only">{current.scroll ? current.entry.title : ""}</div>
    </>
  );
}

loadPage(initial.id).then((loaded) => {
  const first: Entry = {
    title: initial.title,
    view: { ...loaded, props: initial.props, location: { path: cleanPath(location.pathname), search: location.search, params: initial.params } },
  };
  hydrateRoot(document.getElementById("app")!, <Root first={first} />);
});
