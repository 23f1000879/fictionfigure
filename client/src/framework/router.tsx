import { createContext, useContext, useMemo } from "react";

export interface Location {
  path: string;
  /** Query string including "?", or "". */
  search: string;
  params: Record<string, string>;
}

export interface NavigateOptions {
  replace?: boolean;
  scroll?: boolean;
}

export const LocationContext = createContext<Location>({ path: "/", search: "", params: {} });
export const PendingContext = createContext(false);

/** Filled in by the browser entry; on the server there is nothing to navigate. */
export const navigation = {
  go: (_href: string, _options?: NavigateOptions): void => {},
  prefetch: (_href: string): void => {},
};

const router = {
  push: (href: string, options?: Omit<NavigateOptions, "replace">) => navigation.go(href, options),
  replace: (href: string, options?: Omit<NavigateOptions, "replace">) => navigation.go(href, { ...options, replace: true }),
};

export const useRouter = () => router;
export const usePathname = () => useContext(LocationContext).path;
export const useParams = () => useContext(LocationContext).params;
/** True while the next page is loading. */
export const useNavigationPending = () => useContext(PendingContext);

export function useSearchParams(): URLSearchParams {
  const { search } = useContext(LocationContext);
  return useMemo(() => new URLSearchParams(search), [search]);
}
