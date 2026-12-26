import React, { forwardRef } from "react";
import { navigation } from "./router";

interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  replace?: boolean;
  scroll?: boolean;
}

const isInternal = (href: string) => /^[/?](?!\/)/.test(href);

/** Same-site link: swaps the page without a full reload, and starts loading it on hover or touch. */
const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { href, replace, scroll, onClick, onPointerEnter, onTouchStart, onFocus, ...rest },
  ref
) {
  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if ((rest.target && rest.target !== "_self") || rest.download !== undefined || !isInternal(href)) return;
    event.preventDefault();
    navigation.go(href, { replace, scroll });
  };
  const prefetch = () => {
    if (isInternal(href)) navigation.prefetch(href);
  };

  return (
    <a
      {...rest}
      ref={ref}
      href={href}
      onClick={handleClick}
      onPointerEnter={(event) => { onPointerEnter?.(event); prefetch(); }}
      onTouchStart={(event) => { onTouchStart?.(event); prefetch(); }}
      onFocus={(event) => { onFocus?.(event); prefetch(); }}
    />
  );
});

export default Link;
