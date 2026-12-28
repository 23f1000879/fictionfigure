import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "@/framework/Image";
import Link from "@/framework/Link";
import { useCart } from "@/context/CartContext";
import { collectionLabel } from "@/lib/collectionLabel";
import { formatPrice } from "@/lib/utils";

export interface ShelfFigure {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  brand?: string;
  world: string;
  image: string;
  price: number;
  compareAtPrice?: number | null;
  /** Set only when stock is nearly gone. */
  left?: number;
  variant: { id: string; title: string; sku: string };
}

/** The stage light takes on the colour of the front figure's world. */
const LIGHTS: Record<string, string> = {
  "Marvel": "#ff4a45", "Dragon Ball": "#ffa52e", "One Piece": "#3fb0ff", "Demon Slayer": "#3fd69b", "Doraemon": "#5a93ff",
};

const mod = (value: number, size: number) => ((value % size) + size) % size;
/** Shortest signed distance from `position` to figure `index` around the loop. */
const distance = (index: number, position: number, count: number) => mod(index - position + count / 2, count) - count / 2;

/** Where a figure stands, `r` places from the front: neighbours curve back into the dark. */
function placement(r: number, count: number) {
  const away = Math.abs(r);
  const side = Math.sign(r);
  const near = Math.min(away, 1);
  const far = Math.max(away - 1, 0);
  const shown = Math.max(0, Math.min(1, Math.min(3.7, count / 2) - away));
  return {
    transform: `translate3d(calc(var(--shelf-w) * ${(side * (near * 0.8 + far * 0.66)).toFixed(3)}), 0, calc(var(--shelf-w) * ${(-near * 0.6 - far * 0.34).toFixed(3)})) rotateY(${(-side * near * 26).toFixed(2)}deg)`,
    filter: `brightness(${Math.max(0.3, 1 - near * 0.42 - far * 0.12).toFixed(3)})`,
    opacity: shown.toFixed(3),
    zIndex: String(100 - Math.round(away * 10)),
    visibility: shown > 0 ? "visible" : "hidden",
  };
}

export function FigureShelf({ figures, title }: { figures: ShelfFigure[]; title: [string, string] }) {
  const { addItem, isCartOpen } = useCart();
  const count = figures.length;
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState(0);
  const [reach, setReach] = useState(1);
  const [held, setHeld] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const root = useRef<HTMLElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const speed = useRef(7);
  const cards = useRef<(HTMLElement | null)[]>([]);
  const position = useRef(0);
  const target = useRef(0);
  const frame = useRef(0);
  const drag = useRef<{ x: number; y: number; from: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  const draw = () => cards.current.forEach((card, index) => {
    if (card) Object.assign(card.style, placement(distance(index, position.current, count), count));
  });

  /** Eases towards the target, and stops completely once it arrives. */
  const run = () => {
    if (frame.current) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      position.current += (target.current - position.current) * (1 - Math.exp(-(drag.current ? 20 : speed.current) * dt));
      const settled = Math.abs(target.current - position.current) < 0.001;
      if (settled) position.current = target.current;
      draw();
      frame.current = settled ? 0 : requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  // The front three photos load first; the ones further back wait until the page is ready.
  useEffect(() => {
    const widen = () => setReach(3);
    if (document.readyState === "complete") { widen(); return; }
    window.addEventListener("load", widen, { once: true });
    return () => window.removeEventListener("load", widen);
  }, []);

  const moveTo = (next: number) => {
    target.current = next;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { position.current = next; draw(); } else run();
    const front = mod(Math.round(next), count);
    if (front !== active) { setActive(front); setSeen((value) => value + 1); }
  };
  const step = (by: number, pace = 7) => { speed.current = pace; moveTo(Math.round(target.current) + by); };

  useEffect(() => {
    let inView = true;
    const update = () => setOnScreen(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; update(); }, { threshold: 0.35 });
    if (root.current) observer.observe(root.current);
    document.addEventListener("visibilitychange", update);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", update); cancelAnimationFrame(frame.current); };
  }, []);

  if (!count) return null;
  const figure = figures[active];
  const world = collectionLabel(figure.world);
  const off = figure.compareAtPrice && figure.compareAtPrice > figure.price ? Math.round((1 - figure.price / figure.compareAtPrice) * 100) : 0;
  const turning = !held && !dragging && onScreen && !isCartOpen;
  // Hold the figure still while someone is reading or using its details.
  const hold = {
    onPointerEnter: (event: React.PointerEvent) => { if (event.pointerType === "mouse") setHeld(true); },
    onPointerLeave: () => setHeld(false),
    onFocusCapture: (event: React.FocusEvent) => { if ((event.target as HTMLElement).matches(":focus-visible")) setHeld(true); },
    onBlurCapture: () => setHeld(false),
  };

  const release = () => {
    setDragging(false);
    if (drag.current?.moved) {
      suppressClick.current = true;
      setTimeout(() => { suppressClick.current = false; }, 0);
      const settle = Math.round(target.current);
      drag.current = null;
      moveTo(settle);
    }
    drag.current = null;
  };

  return (
    <section ref={root} className="shelf ff-media" aria-roledescription="carousel" aria-labelledby="shelf-title" style={{ "--light": LIGHTS[world] || "#ffb36b" } as React.CSSProperties}>
      <h2 id="shelf-title" className="shelf-title" style={{ "--longest": Math.max(14, ...title.map((line) => line.length)), "--all": Math.max(24, title.join(" ").length) } as React.CSSProperties}>{title.filter(Boolean).map((line) => <React.Fragment key={line}><span>{line}</span> </React.Fragment>)}</h2>

      <div
        className="shelf-stage"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          drag.current = { x: event.clientX, y: event.clientY, from: target.current, moved: false };
        }}
        onPointerMove={(event) => {
          // The whole line-up leans a little towards the mouse.
          if (event.pointerType === "mouse") row.current?.style.setProperty("--lean", ((event.clientX / window.innerWidth - 0.5) * 2).toFixed(2));
          const start = drag.current;
          if (!start) return;
          const dx = event.clientX - start.x;
          if (!start.moved) {
            if (Math.abs(dx) < 7) return;
            start.moved = true;
            setDragging(true);
            speed.current = 7;
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          moveTo(start.from - dx / (event.currentTarget.clientWidth < 700 ? 170 : 260));
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={() => { if (!drag.current?.moved) drag.current = null; }}
      >
        <div className="shelf-beam" aria-hidden />
        <div className="shelf-floor" aria-hidden />
        <div ref={row} className="shelf-row">
          {figures.map((item, index) => {
            const front = index === active;
            const close = Math.abs(distance(index, active, count)) <= reach;
            return (
              <Link
                key={item.id}
                ref={(element: HTMLAnchorElement | null) => { cards.current[index] = element; }}
                href={`/products/${item.slug}`}
                className="shelf-figure"
                style={placement(distance(index, 0, count), count) as React.CSSProperties}
                aria-label={front ? `See ${item.shortName}` : undefined}
                aria-hidden={front ? undefined : true}
                tabIndex={front ? undefined : -1}
                draggable={false}
                onClick={(event: React.MouseEvent) => {
                  if (suppressClick.current) event.preventDefault();
                  else if (!front) { event.preventDefault(); step(distance(index, active, count)); }
                }}
              >
                {(close || seen > 2) && <Image src={item.image} alt="" fill priority={index === 0} loading="eager" sizes="(max-width: 767px) 310px, 620px" />}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="shelf-caption" {...hold}>
        <button type="button" className="shelf-arrow" onClick={() => step(-1)} aria-label="Previous figure"><ChevronLeft aria-hidden /></button>
        <div className="shelf-details" aria-live={turning ? "off" : "polite"}>
          <div key={figure.id} className="shelf-swap">
            <h3>{figure.shortName}</h3>
            <p><span className="shelf-from">{world}</span><strong>{formatPrice(figure.price)}</strong>{figure.compareAtPrice && figure.compareAtPrice > figure.price ? <s>{formatPrice(figure.compareAtPrice)}</s> : null}{off > 0 && <em>{off}% off</em>}{figure.left ? <em>Only {figure.left} left</em> : null}</p>
          </div>
        </div>
        <button type="button" className="shelf-arrow" onClick={() => step(1)} aria-label="Next figure"><ChevronRight aria-hidden /></button>
      </div>
      <div className="shelf-actions" {...hold}>
        <button
          type="button"
          className="shelf-buy"
          data-sakuga="primary"
          aria-label={`Add to bag: ${figure.shortName}`}
          onClick={() => addItem({
            variantId: figure.variant.id, productId: figure.id, title: figure.name, variantTitle: figure.variant.title,
            price: figure.price, image: figure.image, quantity: 1, sku: figure.variant.sku, brand: figure.brand || figure.world,
          })}
        >Add to bag</button>
        <Link href="/shop" className="shelf-all">Shop all</Link>
      </div>
      {count > 1 && <div className="shelf-progress">
        {figures.map((item, index) => (
          <button key={item.id} type="button" className="shelf-tick" onClick={() => step(distance(index, active, count))} aria-label={`Show ${item.shortName}`} aria-current={index === active || undefined}>
            <span>{index === active && <i key={seen} style={{ animationPlayState: turning ? "running" : "paused" }} onAnimationEnd={() => step(1, 3.4)} />}</span>
          </button>
        ))}
      </div>}
    </section>
  );
}
