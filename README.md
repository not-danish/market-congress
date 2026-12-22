# Market Congress

Placeholder front end, built with Vite, React and TypeScript. Visitors reach it at
[sdanish.com/market-congress](https://sdanish.com/market-congress), through a rewrite
rule on the sdanish.com site.

Research and education only, not investment advice.

## Local development

Needs Node 26.

```sh
npm ci
npm run dev
```

Then open <http://localhost:5173/market-congress/>.

## Render settings

Create a **Static Site** with:

| Setting           | Value                     |
| ----------------- | ------------------------- |
| Branch            | `main`                    |
| Build command     | `npm ci && npm run build` |
| Publish directory | `dist`                    |

Render takes the Node version from `engines` in `package.json`.

The build goes to `dist/market-congress/`, so the site is at `/market-congress/` on its
own onrender.com address too. Nothing is served at `/` there, so a 404 at the root is
expected. If the path ever changes, change `base` and `build.outDir` in `vite.config.ts`
together.
