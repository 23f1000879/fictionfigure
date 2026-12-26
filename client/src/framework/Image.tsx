import React, { createContext, useContext, useEffect, useRef } from "react";
import { responsiveImage } from "./imageSizes";

export interface ImagePreload {
  src: string;
  srcSet?: string;
  sizes?: string;
}

/** The server collects priority photos here and preloads them from the page head. */
export const PreloadContext = createContext<((image: ImagePreload) => void) | null>(null);

type ImageEvent = { currentTarget: HTMLImageElement; target: HTMLImageElement };
interface ImageProps {
  src: string;
  alt: string;
  /** Every photo in the store fills its (positioned) parent. */
  fill: true;
  sizes?: string;
  priority?: boolean;
  /** Use the original file, e.g. for local previews. */
  unoptimized?: boolean;
  loading?: "lazy" | "eager";
  className?: string;
  style?: React.CSSProperties;
  onLoad?: (event: ImageEvent) => void;
  onError?: (event: ImageEvent) => void;
  onClick?: () => void;
}

const FILL: React.CSSProperties = { position: "absolute", height: "100%", width: "100%", left: 0, top: 0, right: 0, bottom: 0, color: "transparent" };

export default function Image({ src, alt, sizes, priority, unoptimized, loading, className, style, onLoad, onError, onClick }: ImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  const preload = useContext(PreloadContext);
  const source = unoptimized || !src ? { src } : responsiveImage(src, sizes);
  if (priority && src) preload?.(source);

  // Server-rendered photos can finish (or fail) before the page's scripts attach their handlers.
  useEffect(() => {
    const image = ref.current;
    if (!image?.complete || !image.currentSrc) return;
    (image.naturalWidth > 0 ? onLoad : onError)?.({ currentTarget: image, target: image });
  }, []);

  return (
    <img
      ref={ref}
      alt={alt}
      loading={priority ? undefined : loading || "lazy"}
      {...(priority ? { fetchPriority: "high" } : {})}
      decoding="async"
      className={className}
      style={{ ...FILL, ...style }}
      sizes={"sizes" in source ? source.sizes : undefined}
      srcSet={"srcSet" in source ? source.srcSet : undefined}
      src={source.src || undefined}
      onLoad={onLoad as any}
      onError={onError as any}
      onClick={onClick}
    />
  );
}
