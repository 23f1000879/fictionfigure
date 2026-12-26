import React from "react";
import { SakugaMotion } from "@/components/ui/SakugaMotion";
import { ThemeProvider } from "@/context/ThemeContext";
import { DeferredAssistant } from "@/components/ai/DeferredAssistant";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { SettingsProvider } from "@/context/SettingsContext";
import { ErrorBoundary } from "./ErrorBoundary";
import { LocationContext, PendingContext, type Location } from "./router";
import type { LoadedPage } from "./pages";

export interface View extends LoadedPage {
  location: Location;
  props: Record<string, any>;
}

export function App({ view, pending = false }: { view: View; pending?: boolean }) {
  const { Page, Layout, props, location } = view;
  // Keyed by path: filters on the same page keep their state, a different page starts fresh.
  const page = <ErrorBoundary key={location.path}><Page {...props} /></ErrorBoundary>;
  return (
    <LocationContext.Provider value={location}>
      <PendingContext.Provider value={pending}>
        <ThemeProvider>
          <SettingsProvider>
            <CartProvider>
              <WishlistProvider>
                {Layout ? <Layout>{page}</Layout> : page}
                <SakugaMotion />
                <DeferredAssistant />
              </WishlistProvider>
            </CartProvider>
          </SettingsProvider>
        </ThemeProvider>
      </PendingContext.Provider>
    </LocationContext.Provider>
  );
}
