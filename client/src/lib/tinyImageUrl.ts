/**
 * Image delivery: store photos live on Cloudinary, which resizes them itself, so each photo
 * is requested from there at the size it is shown. The web server never processes images.
 */

/** Local photos that have pre-made smaller copies next to them (name-<width>.webp). */
const LOCAL_RENDITIONS: Record<string, number[]> = {
  "/campaign/fandom-podium.webp": [480, 828],
};

function resizedUrl(src: string, width: number, quality: string): string {
  if (!src || /^(data:|blob:)/i.test(src) || /\.svg(?:[?#]|$)/i.test(src)) return src;

  const renditions = LOCAL_RENDITIONS[src];
  if (renditions) {
    const fit = renditions.find((w) => w >= width);
    return fit ? src.replace(/\.webp$/, `-${fit}.webp`) : src;
  }

  if (/^https?:\/\/res\.cloudinary\.com\//i.test(src) && src.includes("/image/upload/")) {
    const marker = src.indexOf("/image/upload/") + "/image/upload/".length;
    const tail = src.slice(marker);
    // Append after any existing transforms (before the version), so an earlier w_1600
    // cannot undo the smaller size. Without a version, transforms can only go first.
    const version = /(?:^|\/)v\d+\//.exec(tail);
    const offset = version ? version.index + (tail[version.index] === "/" ? 1 : 0) : 0;
    return `${src.slice(0, marker)}${tail.slice(0, offset)}c_limit,w_${width},q_${quality},f_auto/${tail.slice(offset)}`;
  }

  if (/^https:\/\/images\.unsplash\.com\//i.test(src)) {
    const url = new URL(src);
    url.searchParams.set("w", String(width));
    url.searchParams.set("auto", "format");
    return url.toString();
  }

  return src;
}

/** Small delivery URLs for decorative image washes and aspect-ratio probes. */
export function tinyImageUrl(src: string, width: 32 | 64, quality = 25): string {
  return resizedUrl(src, width, String(quality));
}

/** Store photo at a given width (used by framework/Image). */
export function optimizedImageUrl({ src, width }: { src: string; width: number; quality?: number }): string {
  return resizedUrl(src, width, "auto");
}
