// Development server: `npm run dev` → http://localhost:3000
import { createServer } from "node:http";
import { createServer as createVite } from "vite";

const vite = await createVite({ server: { middlewareMode: true }, appType: "custom" });
const assets = { build: "dev", entry: "/src/entry-client.tsx", head: () => "" };

createServer((req, res) => {
  vite.middlewares(req, res, async () => {
    try {
      const { createPageHandler } = await vite.ssrLoadModule("/src/server/handler.ts");
      await createPageHandler(() => assets, (url, html) => vite.transformIndexHtml(url, html))(req, res);
    } catch (error) {
      vite.ssrFixStacktrace(error);
      console.error(error);
      res.writeHead(500).end(String(error.stack));
    }
  });
}).listen(process.env.PORT || 3000, () => console.log(`http://localhost:${process.env.PORT || 3000}`));
