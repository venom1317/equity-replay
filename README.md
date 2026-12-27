# Equity Replay

A local-first prop firm risk desk: track account health and drawdown limits, journal trades, and plan position sizes without an account, paid API, or external backend. Your dashboard data stays in your browser.

## Risk dashboard

### Run locally

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Build and preview the production site:

```sh
npm run build
npm run preview
```

The app uses React, TypeScript, Tailwind CSS, and Recharts. Its settings and journal are stored in browser `localStorage`; there is no login, analytics, or brokerage connection. Export your journal to CSV regularly if you need a backup. Clearing this browser's site data removes the local workspace.

### Dashboard features

- Track starting balance, realized P&L, current equity, and manually entered open-position P&L.
- Calculate daily loss, static maximum drawdown, intraday trailing drawdown, or end-of-day trailing drawdown using completed trading days only. Configure an optional cash profit-lock floor for trailing modes.
- Monitor profit-target progress and the best-day share of net profit.
- Estimate XAUUSD lots using a standard 100-troy-ounce contract, configurable broker lot step/minimum/maximum, and directional risk-to-reward. Position sizes round down to the broker step, display at that precision, and show both requested and actual risk.
- Review a balance curve and searchable trade journal; import or export CSV.
- Configure account rules for your funding program. Changes save automatically in this browser.

The account begins unconfigured. Enter your own starting balance and limits in **Account rules**. There are no seeded trades or example results. The calculator's XAUUSD estimate assumes a standard contract; verify your broker's specifications. Rules vary by funding program, so confirm limits, reset times, and drawdown details against your agreement. This tool is for planning and record-keeping, not financial advice.

### Journal CSV format

Import and export use these columns: `date,symbol,side,entry,exit,size,pnl,risk,notes`. Dates use `YYYY-MM-DD`, sides are `Long` or `Short`, and P&L and risk are entered in account currency. CSV files are processed in the browser and are not uploaded.

## Python equity replay CLI

The original offline Python tool remains available. It replays chronological equity snapshots against a fixed cash trailing distance. CSV columns are day (`YYYY-MM-DD`) and equity. The floor starts at the first snapshot minus the distance and rises only after each final daily observation. Touching counts as a breach. Missing intraday lows, deposits, and firm-specific caps are outside this model. Use synthetic or sanitized data.

Use Python 3.10+ with no dependencies. Save input as UTF-8:

```sh
python main.py example.txt
```

Input format:

```text
100
day,equity
2026-01-01,5000
2026-01-01,5050
2026-01-02,4940
```

Expected JSON:

```json
{
  "first_breach": {
    "line": 5,
    "day": "2026-01-02",
    "floor": "4950"
  },
  "minimum_cushion": "-10",
  "next_floor": "4950"
}
```

Import `analyze(text)` from `main.py` to use the same logic in a pipeline. Invalid input exits with status 2.

## Tests

```sh
npm test
python -m unittest -v
```

## GitHub Pages

The Vite base path is configured for this repository, and `npm run build` creates a static site in `dist/`. Publish that directory with a GitHub Pages workflow or other static hosting setup. In repository **Settings → Pages**, select **GitHub Actions** when using a Pages deployment workflow. No backend or secrets are required.

## Contributing

Run both test commands above. Include a small anonymized failing example and a regression test with fixes. Keep private exports out of commits.

Released under CC0 1.0. See LICENSE.
