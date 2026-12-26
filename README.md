# equity-replay

Replay chronological equity snapshots against a fixed cash trailing distance. CSV columns are day (YYYY-MM-DD) and equity. The floor starts at the first snapshot minus the distance and rises only after each final daily observation. Touching counts as a breach. Missing intraday lows, deposits and firm-specific caps are outside this model. Use synthetic or sanitized data.

## Try it offline

Use Python 3.10+ with no dependencies. Save your input as UTF-8 and replace example.txt with its path.

~~~sh
python main.py example.txt
~~~

### Sample input

~~~
100
day,equity
2026-01-01,5000
2026-01-01,5050
2026-01-02,4940
~~~

### Expected JSON

~~~json
{
  "first_breach": {
    "line": 5,
    "day": "2026-01-02",
    "floor": "4950"
  },
  "minimum_cushion": "-10",
  "next_floor": "4950"
}
~~~

Import `analyze(text)` from main.py to use the same logic in a pipeline. Invalid input exits with status 2.

## Contributing

Run `python -m unittest -v`. Include a small anonymized failing example and a regression test with fixes. Keep private exports out of commits.

Released under CC0 1.0. See LICENSE.
