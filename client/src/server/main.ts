import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { NOT_FOUND, routeIdFromFile } from "@/framework/routes";
import { createPageHandler, send } from "./handler";
import type { Assets } from "./render";

/** Production server: serves dist/client and renders pages. No packages needed at runtime. */
const clientDir = resolve(import.meta.dirname, "../client");

interface Chunk { file: string; src?: string; imports?: string[]; css?: string[]; isEntry?: boolean }
const manifest: Record<string, Chunk> = JSON.parse(readFileSync(join(clientDir, ".vite/manifest.json"), "utf8"));

function chunkFiles(key: string, scripts: Set<string>, styles: Set<string>): void {
  const chunk = manifest[key];
  if (!chunk || scripts.has(chunk.file)) return;
  scripts.add(chunk.file);
  chunk.imports?.forEach((name) => chunkFiles(name, scripts, styles));
  chunk.css?.forEach((file) => styles.add(file));
}

const ENTRY = "src/entry-client.tsx";
const pageFiles = new Map(Object.keys(manifest).filter((key) => key.endsWith("/page.tsx")).map((key) => [routeIdFromFile(key), key]));
pageFiles.set(NOT_FOUND, "src/app/not-found.tsx");

const heads = new Map<string, string>();
const assets: Assets = {
  build: manifest[ENTRY].file,
  entry: `/${manifest[ENTRY].file}`,
  head(id) {
    let head = heads.get(id);
    if (head === undefined) {
      const scripts = new Set<string>();
      const styles = new Set<string>();
      chunkFiles(ENTRY, scripts, styles);
      if (id === "/admin" || id.startsWith("/admin/")) chunkFiles("src/app/admin/layout.tsx", scripts, styles);
      chunkFiles(pageFiles.get(id)!, scripts, styles);
      head = [...styles].map((file) => `<link rel="stylesheet" href="/${file}">`).join("")
        + [...scripts].map((file) => `<link rel="modulepreload" href="/${file}">`).join("");
      heads.set(id, head);
    }
    return head;
  },
};

const TYPES: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp",
  ".ico": "image/x-icon", ".woff2": "font/woff2",
};

// Only files listed here at startup can ever be served, so no request can reach other files.
const files = new Map<string, { path: string; type: string; immutable: boolean }>();
for (const entry of readdirSync(clientDir, { recursive: true, withFileTypes: true })) {
  const path = join(entry.parentPath, entry.name);
  const url = path.slice(clientDir.length).replace(/\\/g, "/");
  const type = TYPES[extname(entry.name)];
  if (entry.isFile() && type && !url.startsWith("/.")) files.set(url, { path, type, immutable: /^\/(assets|fonts)\//.test(url) });
}
const loadedFiles = new Map<string, { content: Buffer }>();

const renderPage = createPageHandler(() => assets);

const server = createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];
  const file = files.get(url);
  if (!file || (req.method !== "GET" && req.method !== "HEAD")) return void renderPage(req, res);
  let owner = loadedFiles.get(url);
  if (!owner) loadedFiles.set(url, (owner = { content: readFileSync(file.path) }));
  send(req, res, {
    owner,
    kind: "file",
    content: owner.content,
    type: file.type,
    quality: 11,
    cacheControl: file.immutable ? "public, max-age=31536000, immutable" : "public, max-age=86400",
  }).catch((error) => {
    console.error(`[files] ${url}:`, error);
    res.destroy();
  });
});

server.listen(process.env.PORT || 3000, () => {
  const address = server.address();
  console.log("Fiction Figures is running on", address);
  // Prepare the busiest pages so the first visitor does not wait for them.
  if (address && typeof address === "object") {
    for (const path of ["/", "/shop", "/collections"]) fetch(`http://127.0.0.1:${address.port}${path}`).catch(() => {});
  }
});
