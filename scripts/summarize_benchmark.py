"""Compare repeated Welkin desktop logs at a single scale and power setting."""

import argparse
import json
from pathlib import Path
from statistics import median


def trial(lines):
    rows = [json.loads(line.removeprefix("[welkin] "))
            for line in lines if line.startswith("[welkin] {")]
    events = [row["event"] for row in rows]
    if events not in (
        ["ready", "end-animated", "end-static", "hidden", "visible", "end-restored"],
        ["ready", "end-animated", "hidden", "end-static", "visible", "end-restored"],
    ):
        raise ValueError(f"Interrupted or incomplete trial: {events}")
    geometry = {(r["width"], r["height"], r["bytes"]) for r in rows}
    if len(geometry) != 1:
        raise ValueError("Backing size or texture storage changed during the run")

    # Each marker ends a sample. WebKit sometimes hides the scene before
    # the 18-second probe, splitting the hidden period into two samples.
    hidden = events.index("hidden")
    covered = rows[hidden + 1:-1]
    moving, restored = rows[1], rows[-1]
    if not moving["draws"] or not restored["draws"]:
        raise ValueError("No motion sample. Check visibility and Reduce Motion")
    return geometry.pop(), {
        "moving draws/s": moving["draws"] * 1000 / moving["elapsedMs"],
        "moving CPU ms/draw": moving["meanSubmitMs"],
        "still draws": rows[2]["draws"],
        "hidden seconds": sum(r["elapsedMs"] for r in covered) / 1000,
        "hidden draws": sum(r["draws"] for r in covered),
        "restored draws/s": restored["draws"] * 1000 / restored["elapsedMs"],
        "restored CPU ms/draw": restored["meanSubmitMs"],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("logs", type=Path, nargs="+")
    args = parser.parse_args()
    if len(args.logs) < 3:
        parser.error("Provide at least three logs for the same build")
    results = []
    for file in args.logs:
        try:
            results.append(trial(file.read_text().splitlines()))
        except (KeyError, ValueError, ZeroDivisionError) as exc:
            parser.error(f"{file.name}: {exc}")
    if len({size for size, _ in results}) != 1:
        parser.error("Use the same backing size and texture allocation")
    width, height, size = results[0][0]
    print(f"{len(results)} trials at {width} × {height}, {size} base texture bytes")
    print("Metric                       Median     Range")
    for key in results[0][1]:
        values = [result[key] for _, result in results]
        print(f"{key:26} {median(values):8.3f}     {min(values):.3f} – {max(values):.3f}")
    if any(r["hidden draws"] for _, r in results):
        raise SystemExit("Investigate drawing while hidden")


if __name__ == "__main__":
    main()
