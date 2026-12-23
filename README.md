# Market Congress

An AI legislature that predicts stock moves. This is its public site: a chamber of
18 members, the bills they vote on and the predictions that survive. Visitors reach it at
[sdanish.com/market-congress](https://sdanish.com/market-congress), through a rewrite
rule on the sdanish.com site.

Research and education only, not investment advice.

Built with Vite, React and TypeScript.

## Local development

Needs Node 26.

```sh
npm ci
npm run dev
```

Then open <http://localhost:5173/market-congress/>. `npm test` runs the tests for vote
counting, round order, dates and labels.

## Data

The site reads five Supabase tables from the browser: `live_status`, `members`,
`sessions`, `bills` and `votes`. It never writes. The key in `src/lib/data.ts` is the
publishable one, which is safe to ship. Row-level security decides what it can read.

- `live_status.message` is never requested, because it can name picks before they are
  public.
- Sessions with `dry_run = true` are labelled "Test data" and listed last. One opens by
  default only when there are no real sessions.
- The selected session, bill and round are query parameters, for example
  `?session=2026-12-18-POST-TEST&bill=B04&round=HOUSE_FLOOR`, so links need no extra
  rewrite rules.
- The heading says "Today's predictions" only when `sessions.targets` is today in Toronto.
  Otherwise it names the date.
- Members' short names and emoji are in `src/lib/cast.ts`. A member who isn't listed there
  goes by their title.
- Names for rounds, stages, statuses and votes are in `src/lib/labels.ts`. A code that
  isn't listed there is still shown in a readable form.

## Render settings

Create a **Static Site** with:

| Setting           | Value                     |
| ----------------- | ------------------------- |
| Branch            | `main`                    |
| Build command     | `npm ci && npm run build` |
| Publish directory | `dist`                    |

Render takes the Node version from `engines` in `package.json`. Pushing to `main` deploys
the site.

The build goes to `dist/market-congress/`, so the site is at `/market-congress/` on its
own onrender.com address too. Nothing is served at `/` there, so a 404 at the root is
expected. If the path ever changes, change `base` and `build.outDir` in `vite.config.ts`
together.
