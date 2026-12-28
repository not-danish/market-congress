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
counting, round order, dates, labels, money, a prediction's average and the portfolio's
figures, periods and activity. On an older Node it finds no tests and still passes.

On the dev server, the portfolio page can show made-up data, marked as such:
`/market-congress/portfolio/?fixture=ahead`. The other names are `behind`, `level`, `two`,
`three` and `long` (days on the chart), `cash`, `soon` (not started), `missing` and
`error`. They come from `src/lib/portfolioFixture.ts`, which isn't in the built site.
`ahead` has every kind of activity row: each reason to sell, each way an order can end and
each outcome of a vote.

## Data

The site reads Supabase from the browser and never writes. The key in `src/lib/data.ts` is
the publishable one, which is safe to ship. Row-level security decides what it can read.

- Both pages read `live_status`, `members` and `sessions`.
- The predictions page also reads `bills` and `votes`.
- The portfolio page also reads `portfolios`, `portfolio_days`, `portfolio_holdings`,
  `portfolio_orders`, `portfolio_trades`, `portfolio_sold` and `portfolio_motions`, for the
  portfolio with the id `main`.
- For the "Portfolio" row of a published prediction, the predictions page looks for the
  bill's id in `portfolio_holdings`, `portfolio_sold` and `portfolio_orders`. It doesn't
  wait for the answer, and leaves the row out if there is none.

Sessions, names and labels:

- `live_status.message` is never requested, because it can name picks before they are
  public.
- Sessions with `dry_run = true` have invented companies, so they aren't listed. One still
  opens by its address, labelled "Test data".
- The selected session, bill and round are query parameters, for example
  `?session=2026-12-18-POST-TEST&bill=B04&round=HOUSE_FLOOR`, so links need no extra
  rewrite rules.
- The heading says "Today's predictions" only when `sessions.targets` is today in Toronto.
  Otherwise it names the date.
- Members' short names and emoji are in `src/lib/cast.ts`. A member who isn't listed there
  goes by their title.
- Names for rounds, stages, statuses and votes are in `src/lib/labels.ts`. A code that
  isn't listed there is still shown in a readable form.

A prediction's numbers, in the words of the emailed briefing:

- The figures are the Chief Justice's where there are any, and otherwise those of the bill.
- "If right" is the expected move and "If wrong" the losing end of its range: the bottom
  for a rise, the top for a fall. "At best" is the other end.
- "On average" is chance × if right + (1 − chance) × if wrong. It can be negative for a
  must-pass pick.
- Evidence codes such as `E-US-007` become numbers that open the Evidence tab. A code
  without a source is left out, or called "one source" inside a sentence.

The portfolio page:

- Every figure is as of the last close in `portfolio_days`. There are no live prices.
- Percentages arrive as percentages: `2.73` is 2.73%. A stock's prices are in its own
  currency, and totals are in the portfolio's.
- Until `summary.started` is true, the page shows the starting cash and says when it
  starts. There is no chart and there are no holdings.
- The gain over a period or a day comes from `portfolio_days`:
  `((1 + end / 100) / (1 + start / 100) − 1) × 100`. In money it is the difference in
  `value`. A period starts at the last close on or before its first day, and is offered
  only once there is more history than it covers.
- A day that isn't in `portfolio_days` gets no point on the chart.
- A trade finds its order, and a sale its row in `portfolio_sold`, by exchange, ticker and
  day. A sale of only part of a holding has no such row.
- A motion shows in the activity only if no order came from it. Otherwise it is behind
  "Read the debate" on that order, trade or holding.
- Green and red are only for gains and losses, only on this page, and always with a + or −.
- A bill is linked only if its session is in the public `sessions` list.

## Link previews

Both HTML files have a canonical link and preview tags with full addresses that start with
`https://sdanish.com/market-congress/`, because the site also answers on onrender.com.
Vite copies the picture, `public/social.png` (1200 × 630), to
`dist/market-congress/social.png`. Previews are cached for a long time, so it has no
tickers, dates or results.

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
expected. If the path ever changes, change `base` and `build.outDir` in `vite.config.ts`,
the two addresses in `src/lib/route.ts` and the preview tags in both HTML files together.
