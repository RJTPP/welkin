"""Check interval attribution when the native and web clocks differ."""

import json
import unittest

from summarize_benchmark import trial


def sample(event, milliseconds, draws):
    return "[welkin] " + json.dumps(dict(
        event=event, elapsedMs=milliseconds, draws=draws,
        width=960, height=640, bytes=18874368,
        meanSubmitMs=0.04 if draws else None,
    ))


class Intervals(unittest.TestCase):
    start = ["[welkin] 0s visible", sample("ready", 0, 0), sample("end-animated", 9000, 126)]
    end = [sample("visible", 14900, 0), sample("end-restored", 9000, 126)]

    def test_hide_before_probe(self):
        rows = self.start + [sample("hidden", 8900, 2), sample("end-static", 100, 1)] + self.end
        size, metrics = trial(rows)
        self.assertEqual(size, (960, 640, 18874368))
        self.assertEqual(metrics["moving draws/s"], 14)
        self.assertEqual(metrics["still draws"], 2)
        self.assertEqual(metrics["hidden draws"], 1)
        self.assertEqual(metrics["hidden seconds"], 15)

    def test_hide_after_probe(self):
        rows = self.start + [sample("end-static", 9000, 1), sample("hidden", 50, 1)] + self.end
        _, metrics = trial(rows)
        self.assertEqual(metrics["still draws"], 1)
        self.assertEqual(metrics["hidden draws"], 0)
        self.assertEqual(metrics["hidden seconds"], 14.9)
        self.assertEqual(metrics["restored draws/s"], 14)

    def test_interrupted_or_missing_markers(self):
        for middle in [[], [sample("hidden", 100, 0)] * 2]:
            with self.assertRaises(ValueError):
                trial(self.start + middle + self.end)


if __name__ == "__main__":
    unittest.main()
