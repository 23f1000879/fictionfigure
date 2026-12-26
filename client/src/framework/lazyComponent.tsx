import React, { type ComponentType, useEffect, useState } from "react";

/** A component whose code is downloaded the first time it is shown in the browser. */
export function lazyComponent<P extends object>(load: () => Promise<ComponentType<P>>, Loading: ComponentType): ComponentType<P> {
  let loaded: ComponentType<P> | null = null;
  return function LazyComponent(props: P) {
    const [Component, setComponent] = useState<ComponentType<P> | null>(() => loaded);
    useEffect(() => {
      if (Component) return;
      let alive = true;
      load().then((component) => {
        loaded = component;
        if (alive) setComponent(() => component);
      }).catch((error) => console.error("Could not load part of the page:", error));
      return () => { alive = false; };
    }, [Component]);
    return Component ? <Component {...props} /> : <Loading />;
  };
}
