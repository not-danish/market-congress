# Market Congress

An AI legislature that predicts stock moves. This is its public site: a chamber of
18 members, the bills they vote on, the predictions that survive and the paper portfolio
they run. Visitors reach it at
[sdanish.com/market-congress](https://sdanish.com/market-congress), through a rewrite
rule on the sdanish.com site.

| Page        | Address                       | HTML file              | Code                |
| ----------- | ----------------------------- | ---------------------- | ------------------- |
| Predictions | `/market-congress/`           | `index.html`           | `src/App.tsx`       |
| Portfolio   | `/market-congress/portfolio/` | `portfolio/index.html` | `src/Portfolio.tsx` |

Each page has its own HTML file because the rewrite rule maps paths to files. Both files
load `src/main.tsx`, which picks the page from the path and fetches only that page's code.

Research and education only, not investment advice.

Built with Vite, React and TypeScript.

## Local development

Needs Node 26.

```sh
npm ci
npm run dev
```

Then open <http://localhost:5173/market-congress/>. `npm test` runs the tests for vote
counting, round order, dates, labels, money and the portfolio's figures.

On the dev server, the portfolio page can show made-up data, marked as such:
`/market-congress/portfolio/?fixture=ahead`. The other names are `behind`, `level`, `two`,
`three` and `long` (days on the chart), `cash`, `soon` (not started), `missing` and
`error`. They come from `src/lib/portfolioFixture.ts`, which isn't in the built site.

## Data

The site reads Supabase from the browser and never writes. The key in `src/lib/data.ts` is
the publishable one, which is safe to ship. Row-level security decides what it can read.

- Both pages read `live_status`, `members` and `sessions`.
- The predictions page also reads `bills` and `votes`.
- The portfolio page also reads `portfolios`, `portfolio_days`, `portfolio_holdings`,
  `portfolio_orders`, `portfolio_sold` and `portfolio_motions`, for the portfolio with the
  id `main`. A seventh table, `portfolio_trades`, isn't read: the orders and sales already
  hold everything the page shows.

Sessions, names and labels:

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

The portfolio page:

- Every figure is as of the last close in `portfolios.as_of`. There are no live prices.
- Percentages arrive as percentages: `2.73` is 2.73%. A stock's prices are in its own
  currency, and totals are in the portfolio's.
- Until `summary.started` is true, the page says when it starts and leads with the waiting
  orders instead of a chart.
- A day that isn't in `portfolio_days` gets no point on the chart.
- A bill is linked only if its session is in the public `sessions` list.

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
and the two addresses in `src/lib/route.ts` together.
