# Fiction Figures

Online store: a storefront/admin website (`client`) and an API (`server`).

| Folder | What it is | Built with |
|---|---|---|
| `client` | Website and admin panel, rendered on the server | Preact, Vite, Tailwind, a small Node server |
| `server` | API: products, orders, payments, sign-in | Express, Prisma, PostgreSQL |

## Run locally

```bash
cd client && npm install && npm run dev     # http://localhost:3000
```

`npm test` and `npm run typecheck` check the code; `npm run build && npm start` runs the production version.

## Deploy `client` (Hostinger Node.js web app)

| Setting | Value |
|---|---|
| Framework | Other / Express (not Next.js) |
| Node version | 22.x |
| Root directory | `client` |
| Build command | `build` |
| Entry file | `server.js` |

Environment variables are read **when building**, so redeploy after changing one:
`NEXT_PUBLIC_API_URL` (required), `NEXT_PUBLIC_MSG91_WIDGET_ID`, `NEXT_PUBLIC_MSG91_TOKEN_AUTH`.
They kept their old names so existing settings keep working.

## How pages work

- `client/src/app/<path>/page.tsx` is a page; `[slug]` folders are parameters.
- `page.server.ts` next to it loads its data and sets its title, description and structured data. Pages without one are listed in `src/server/staticPages.ts`.
- Rendered pages are kept in memory for 60 seconds. If the API is down, the last good copy stays up (`src/server/pageCache.ts`).
- `src/framework` holds the router, `Link`, `Image` and on-demand loading.
