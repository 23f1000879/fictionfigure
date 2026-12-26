import type { ComponentType, ReactNode } from "react";
import { NOT_FOUND, routeIdFromFile } from "./routes";

type Module<T> = () => Promise<{ default: T }>;

// Each page is its own file for the browser, so visitors only download the page they open.
const pages: Record<string, Module<ComponentType<any>>> = { [NOT_FOUND]: () => import("../app/not-found") };
for (const [file, load] of Object.entries(import.meta.glob<{ default: ComponentType<any> }>("../app/**/page.tsx"))) {
  pages[routeIdFromFile(file)] = load;
}

export interface LoadedPage {
  Page: ComponentType<any>;
  Layout: ComponentType<{ children: ReactNode }> | null;
}

export const routeIds = Object.keys(pages).filter((id) => id !== NOT_FOUND);

export async function loadPage(id: string): Promise<LoadedPage> {
  const isAdmin = id === "/admin" || id.startsWith("/admin/");
  const [page, layout] = await Promise.all([pages[id](), isAdmin ? import("../app/admin/layout") : null]);
  return { Page: page.default, Layout: layout?.default ?? null };
}
