"""Each case is a standalone project with one preselected target."""
import json
import sys
import tempfile
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from engine import analyze


def score(path):
    counts = Counter()
    errors = []
    data = json.loads(Path(path).read_text(encoding="utf-8-sig"))
    assert len({case["id"] for case in data}) == len(data)
    for case in data:
        with tempfile.TemporaryDirectory() as d:
            for file, source in case["files"].items():
                dest = Path(d) / file
                assert dest.resolve().is_relative_to(Path(d).resolve())
                dest.parent.mkdir(exist_ok=True, parents=True)
                dest.write_text(source, encoding="utf-8")
            result = analyze(d, case["entries"], case["public"], True)
            item = next(r for r in result["rows"] if r["id"] == case["target"])
            actual, truth = item["state"], case["expected"]
            counts["unknown"] += int(actual == "unknown")
            if truth == "unknown":
                counts["dynamic"] += 1
                counts["dynamic_ok"] += int(actual == truth)
                counts["dynamic_false_alarm"] += int(actual == "candidate")
            elif truth == "candidate":
                counts["TP" if actual == truth else "FN"] += 1
            else:
                counts["FP" if actual == "candidate" else "TN"] += 1
            if actual != truth:
                errors.append([case["id"], truth, actual, item["reason"]])
    tp = counts["TP"]
    p, r = tp / max(tp + counts["FP"], 1), tp / max(tp + counts["FN"], 1)
    print(json.dumps(dict(counts, size=len(data), precision=p, recall=r,
                          uncertain_fraction=counts["unknown"] / len(data), errors=errors)))
    return p >= 0.95 and r >= 0.8 and not counts["dynamic_false_alarm"]


if __name__ == "__main__":
    sys.exit(0 if score(sys.argv[1]) else 1)
