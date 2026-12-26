import { optimizedImageUrl } from "../lib/tinyImageUrl.ts";

// Few widths on purpose: every photo x width is one Cloudinary transformation.
const DEVICE_WIDTHS = [640, 828, 1200, 1920];
const ALL_WIDTHS = [64, 128, 256, 384, ...DEVICE_WIDTHS];

/** src/srcset for a photo that fills its frame, limited to widths its `sizes` could need. */
export function responsiveImage(src: string, sizes?: string) {
  let widths = DEVICE_WIDTHS;
  if (sizes) {
    const percents = [...sizes.matchAll(/(^|\s)(1?\d?\d)vw/g)].map((match) => Number(match[2]));
    const smallest = percents.length ? DEVICE_WIDTHS[0] * Math.min(...percents) * 0.01 : 0;
    widths = ALL_WIDTHS.filter((width) => width >= smallest);
  }
  return {
    src: optimizedImageUrl({ src, width: widths[widths.length - 1] }),
    srcSet: widths.map((width) => `${optimizedImageUrl({ src, width })} ${width}w`).join(", "),
    sizes: sizes || "100vw",
  };
}
