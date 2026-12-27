# Equity Replay

**[Open the dashboard](https://venom1317.github.io/equity-replay/)** · [Report an issue](https://github.com/venom1317/equity-replay/issues/new) · [Python CLI](#python-equity-replay-cli)

Track how much room you have before a drawdown limit, review your best trading day and size an XAUUSD position. The dashboard runs in your browser without a sign-in or broker connection.

[![Equity Replay overview before account setup, showing balance, equity, drawdown limits and the trade journal](docs/dashboard.webp)](https://venom1317.github.io/equity-replay/)

## Try a sample account

1. Open **Account rules** and enter a starting balance of $5,000. Set a static maximum loss of $200 and a daily loss limit of $100.
2. In **Trade journal**, log a sample trade for today with a $30 loss. Leave open P&L at zero.
3. In **Overview**, check for a $4,970 balance, $70 of daily loss room and $170 above the static floor of $4,800.

Use a separate browser profile for the example so it stays out of your journal.

## Choose a drawdown rule

| Mode | What moves the loss floor |
| --- | --- |
| Static | The floor stays at starting balance minus the maximum loss. |
| Intraday trailing | The highest recorded balance raises the floor. Unrecorded floating peaks are missing. |
| End-of-day trailing | Only completed days can raise the floor. Today's gains are excluded until the day closes. |

The dashboard uses recorded trades and manually entered floating P&L. Check the reset time, contract size and drawdown rules against your provider's terms. A historical breach between entries may go undetected.

## Calculators and journal

- Compare requested risk with estimated risk after rounding down to the configured lot step. Check the broker minimum and maximum. The gold calculator assumes 100 troy ounces per lot.
- Track profit target progress and the best day's share of net profit. Review the balance curve and search past trades.
- Export a CSV backup before clearing site data. Settings and trades live in this browser's local storage and do not sync across devices.

### Journal CSV format

Import and export use these columns: `date,symbol,side,entry,exit,size,pnl,risk,notes`. Dates use `YYYY-MM-DD`, sides are `Long` or `Short`, and P&L and risk are entered in account currency. CSV files are processed in the browser and are not uploaded.

## Run the dashboard locally

Use Node.js 24 and npm. The frontend uses React, TypeScript, Tailwind CSS and Recharts.

```sh
git clone https://github.com/venom1317/equity-replay.git
cd equity-replay
npm ci
npm run dev
```

Run `npm run build` and then `npm run preview` to check the production build.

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

## Deployment

[GitHub Actions](https://github.com/venom1317/equity-replay/actions/workflows/pages.yml) tests and builds pull requests. Pushes to `main` publish the compiled `dist/` directory to GitHub Pages. Forks should update the base path in `vite.config.ts` and select GitHub Actions as the Pages source.

## Contributing

Run both test commands above. Include a small anonymized failing example and a regression test with fixes. Keep private exports out of commits.

Released under CC0 1.0. See [LICENSE](LICENSE).
