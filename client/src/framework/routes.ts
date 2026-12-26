/** File-based routes: src/app/<path>/page.tsx, with [name] folders as parameters. */
export interface RouteMatch {
  id: string;
  params: Record<string, string>;
}

export const NOT_FOUND = "/404";

export function routeIdFromFile(file: string): string {
  return file.replace(/^.*?\/app(?=\/)/, "").replace(/\/page(\.server)?\.tsx?$/, "") || "/";
}

/** Fixed paths win over parameters, e.g. /admin/products/new over /admin/products/[id]. */
export function createMatcher(ids: string[]) {
  const dynamicParts = (id: string) => id.split("[").length;
  const routes = [...ids]
    .sort((a, b) => dynamicParts(a) - dynamicParts(b))
    .map((id) => {
      const names: string[] = [];
      const source = id.replace(/[.*+?^${}()|\\]/g, "\\$&").replace(/\[(\w+)\]/g, (_, name) => {
        names.push(name);
        return "([^/]+)";
      });
      return { id, names, pattern: new RegExp(`^${source}$`) };
    });

  return (path: string): RouteMatch | null => {
    for (const { id, names, pattern } of routes) {
      const match = pattern.exec(path);
      if (!match) continue;
      try {
        return { id, params: Object.fromEntries(names.map((name, i) => [name, decodeURIComponent(match[i + 1])])) };
      } catch {
        return null; // malformed percent-encoding
      }
    }
    return null;
  };
}
