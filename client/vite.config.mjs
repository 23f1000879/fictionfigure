import { defineConfig, loadEnv } from "vite";

// Baked into the build. Set them in the hosting panel (or .env.local) before building.
const PUBLIC_ENV = [
  "NEXT_PUBLIC_API_URL",
  "NEXT_PUBLIC_MSG91_WIDGET_ID",
  "NEXT_PUBLIC_MSG91_TOKEN_AUTH",
  "NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION",
  "NEXT_PUBLIC_BING_SITE_VERIFICATION",
];

// Browsers with native :is(). For older ones the minifier writes :-webkit-any(), which has a
// different priority and visibly changes the design.
const CSS_TARGET = ["chrome88", "edge88", "firefox85", "safari14"];

export default defineConfig(({ command, mode, isSsrBuild }) => {
  const env = loadEnv(mode, import.meta.dirname, "NEXT_PUBLIC_");
  if (command === "build" && !env.NEXT_PUBLIC_API_URL) {
    throw new Error("NEXT_PUBLIC_API_URL is not set. Add it to the environment variables, e.g. https://api.fictionfigures.in");
  }

  return {
    define: Object.fromEntries(PUBLIC_ENV.map((name) => [`process.env.${name}`, JSON.stringify(env[name] || "")])),
    resolve: {
      alias: [
        // Preact: same API as React at a fraction of the download.
        { find: /^react-dom\/server$/, replacement: "preact-render-to-string" },
        { find: /^react-dom\/client$/, replacement: "preact/compat/client" },
        { find: /^react-dom$/, replacement: "preact/compat" },
        { find: /^react$/, replacement: "preact/compat" },
        { find: /^@\//, replacement: `${import.meta.dirname.replace(/\\/g, "/")}/src/` },
      ],
    },
    oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
    // The production server bundle is self-contained: nothing from node_modules is needed to run it.
    ssr: { noExternal: command === "build" ? true : ["lucide-react"] },
    publicDir: isSsrBuild ? false : "public",
    build: isSsrBuild
      ? { outDir: "dist/server", ssr: "src/server/main.ts", target: "node20" }
      : { outDir: "dist/client", manifest: true, target: "es2020", cssTarget: CSS_TARGET, rollupOptions: { input: "src/entry-client.tsx" } },
  };
});
