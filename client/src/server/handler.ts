import type { IncomingMessage, ServerResponse } from "node:http";
import { createHash } from "node:crypto";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";
import { getPage, type Assets } from "./render";
import { llmsTxt } from "./llms";
import { sitemapXml } from "./sitemap";
import { createPageCache } from "./pageCache";

const SECURITY_HEADERS: Record<string, string> = {
  // Stop other sites framing our pages (clickjacking on admin/checkout). Same-origin frames still work.
  "X-Frame-Options": "SAMEORIGIN",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

const ERROR_PAGE = `<!DOCTYPE html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Back in a moment | Fiction Figures</title></head><body style="font-family:system-ui,sans-serif;text-align:center;padding:20vh 24px"><h1>We'll be back in a moment</h1><p>This page couldn't be loaded. Please try again shortly.</p><p><a href="">Try again</a></p></body></html>`;

const brotli = promisify(brotliCompress);
const gzipAsync = promisify(gzip);

/** Compressed copies, forgotten automatically when their page leaves the cache. */
const compressed = new WeakMap<object, Record<string, Promise<Buffer>>>();

function compress(owner: object, kind: string, encoding: "br" | "gzip", body: string | Buffer, quality: number): Promise<Buffer> {
  let copies = compressed.get(owner);
  if (!copies) compressed.set(owner, (copies = {}));
  return (copies[kind + encoding] ??= encoding === "br"
    ? brotli(body, { params: { [constants.BROTLI_PARAM_QUALITY]: quality } })
    : gzipAsync(body));
}

export interface Body {
  /** Identifies the cached item the content belongs to. */
  owner: object;
  kind: string;
  content: string | Buffer;
  type: string;
  cacheControl: string;
  status?: number;
  quality?: number;
  headers?: Record<string, string>;
}

const etags = new WeakMap<object, Record<string, string>>();

export async function send(req: IncomingMessage, res: ServerResponse, body: Body): Promise<void> {
  let tags = etags.get(body.owner);
  if (!tags) etags.set(body.owner, (tags = {}));
  const etag = (tags[body.kind] ??= `W/"${createHash("sha1").update(body.content).digest("base64url")}"`);

  res.statusCode = body.status ?? 200;
  for (const [name, value] of Object.entries({ ...SECURITY_HEADERS, ...body.headers })) res.setHeader(name, value);
  if (req.headers["x-forwarded-proto"] === "https") res.setHeader("Strict-Transport-Security", "max-age=63072000");
  res.setHeader("Content-Type", body.type);
  res.setHeader("Cache-Control", body.cacheControl);
  res.setHeader("ETag", etag);
  if (res.statusCode === 200 && req.headers["if-none-match"] === etag) {
    res.statusCode = 304;
    res.end();
    return;
  }

  let content: string | Buffer = body.content;
  if (/^(text|application)\/|svg/.test(body.type) && content.length > 1000) {
    res.setHeader("Vary", "Accept-Encoding");
    const accepted = String(req.headers["accept-encoding"] || "");
    const encoding = /\bbr\b/.test(accepted) ? "br" : /\bgzip\b/.test(accepted) ? "gzip" : null;
    if (encoding) {
      content = await compress(body.owner, body.kind, encoding, content, body.quality ?? 5);
      res.setHeader("Content-Encoding", encoding);
    }
  }
  res.setHeader("Content-Length", Buffer.byteLength(content));
  res.end(req.method === "HEAD" ? undefined : content);
}

const textFiles: Record<string, { type: string; make: () => Promise<string> }> = {
  "/sitemap.xml": { type: "application/xml; charset=utf-8", make: sitemapXml },
  "/llms.txt": { type: "text/plain; charset=utf-8", make: llmsTxt },
};
const textCache = createPageCache({ ttlMs: 3_600_000 });

export function createPageHandler(getAssets: () => Assets, transformHtml?: (url: string, html: string) => Promise<string>) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { Allow: "GET, HEAD" }).end();
        return;
      }
      const [rawPath, ...rest] = (req.url || "/").split("?");
      const query = rest.join("?");

      const file = textFiles[rawPath];
      if (file) {
        const page = await textCache(rawPath, async () => ({ status: 200, html: await file.make(), data: "" }));
        return await send(req, res, { owner: page, kind: "text", content: page.html, type: file.type, cacheControl: "public, max-age=3600" });
      }

      const isData = rawPath.startsWith("/_data/");
      const path = isData ? rawPath.slice("/_data".length) : rawPath;
      // One address per page. Repeated slashes are collapsed so "//evil.example/" cannot redirect off-site.
      const clean = path.replace(/[/\\]{2,}/g, "/").replace(/(.)\/$/, "$1");
      if (clean !== path) {
        res.writeHead(308, { Location: (isData ? "/_data" : "") + clean + (query ? `?${query}` : "") }).end();
        return;
      }

      const page = await getPage(getAssets(), path, new URLSearchParams(query));
      const common = { owner: page, status: page.status, cacheControl: "public, max-age=0, must-revalidate" };
      if (isData) {
        return await send(req, res, { ...common, kind: "data", content: page.data, type: "application/json; charset=utf-8", headers: { "X-Robots-Tag": "noindex" } });
      }
      const html = transformHtml ? await transformHtml(path, page.html) : page.html;
      await send(req, res, { ...common, owner: transformHtml ? {} : page, kind: "html", content: html, type: "text/html; charset=utf-8" });
    } catch (error) {
      console.error(`[pages] ${req.url}:`, error);
      if (res.headersSent) return void res.end();
      res.writeHead(503, { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "30" }).end(ERROR_PAGE);
    }
  };
}
