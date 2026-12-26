import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { tinyImageUrl, optimizedImageUrl } from "../src/lib/tinyImageUrl.ts";

const CDN = "https://res.cloudinary.com/demo/image/upload/";

test("decorative local photos request a small copy that exists, not the original", () => {
  const url = tinyImageUrl("/campaign/fandom-podium.webp", 64, 35);
  assert.equal(url, "/campaign/fandom-podium-480.webp");
  for (const w of [64, 828]) assert.ok(fs.existsSync(`public${optimizedImageUrl({ src: "/campaign/fandom-podium.webp", width: w })}`));
  assert.equal(optimizedImageUrl({ src: "/campaign/fandom-podium.webp", width: 1200 }), "/campaign/fandom-podium.webp");
});
test("Cloudinary output stays small even when the source already has a large transformation", () => {
  assert.equal(tinyImageUrl(`${CDN}w_1600,c_fill/v123/photo.webp`, 32), `${CDN}w_1600,c_fill/c_limit,w_32,q_25,f_auto/v123/photo.webp`);
});
test("versioned Cloudinary originals use the CDN's tiny delivery", () => {
  assert.equal(tinyImageUrl(`${CDN}v123/photo.webp`, 64, 35), `${CDN}c_limit,w_64,q_35,f_auto/v123/photo.webp`);
});
test("unversioned Cloudinary photos are resized by Cloudinary too", () => {
  assert.equal(tinyImageUrl(`${CDN}folder/photo.jpg`, 32), `${CDN}c_limit,w_32,q_25,f_auto/folder/photo.jpg`);
});
test("next/image photos come from Cloudinary at the requested width", () => {
  assert.equal(optimizedImageUrl({ src: `${CDN}v123/a/photo.jpg`, width: 640, quality: 75 }), `${CDN}c_limit,w_640,q_auto,f_auto/v123/a/photo.jpg`);
});
test("nothing is ever sent to the Vercel optimizer", () => {
  const wrapped = `/_next/image?url=${encodeURIComponent(`${CDN}v1/p.jpg`)}&w=1200&q=75`;
  for (const src of [wrapped, "/x.png", "https://example.com/p.jpg", `${CDN}v1/p.jpg`, "https://images.unsplash.com/photo-1?w=1200"]) {
    assert.ok(!optimizedImageUrl({ src, width: 640 }).includes("/_next/image"), src);
    assert.ok(!tinyImageUrl(src, 32).includes("/_next/image"), src);
  }
});
test("SVGs and temporary local previews keep their original delivery", () => {
  for (const src of ["/logo.svg", "data:image/png;base64,abc", "blob:https://example.com/preview"]) assert.equal(tinyImageUrl(src, 32), src);
});
