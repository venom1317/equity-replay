"""Read a positive cash distance on line one and equity CSV below."""
import csv
import io
from datetime import date
from decimal import Decimal


def money(value):
    number = Decimal(value)
    if not number.is_finite():
        raise ValueError("Invalid cash amount")
    return number


def analyze(text):
    stream = io.StringIO(text)
    distance = money(stream.readline())
    if distance <= 0:
        raise ValueError("Distance must be positive")
    day = breach = minimum = None
    for line, row in enumerate(csv.DictReader(stream), 3):
        current = date.fromisoformat(row["day"])
        equity = money(row["equity"])
        if day is None:
            floor = equity - distance
        elif current < day:
            raise ValueError("Days must be chronological")
        elif current != day:
            floor = max(floor, close - distance)
        cushion = equity - floor
        if cushion <= 0 and breach is None:
            breach = dict(line=line, day=str(current), floor=str(floor))
        minimum = cushion if minimum is None else min(cushion, minimum)
        day, close = current, equity
    if day is None:
        raise ValueError("No snapshots")
    return dict(first_breach=breach, minimum_cushion=str(minimum),
                next_floor=str(max(floor, close - distance)))

    
if __name__ == "__main__":
    import argparse
    import json
    from pathlib import Path

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path, help="UTF-8 input")
    args = parser.parse_args()
    try:
        report = analyze(args.file.read_text(encoding="utf-8-sig"))
        print(json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False))
    except (ValueError, OSError, ArithmeticError, KeyError, TypeError) as error:
        parser.error(str(error))
