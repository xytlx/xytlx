"""Score all synthetic WindowTests pairs. Requires Python 3.9+ only for reporting."""
from pathlib import Path
import sys
import json
import unicodedata


def units(text, lang):
    normalized = unicodedata.normalize("NFKC", text).casefold()
    cleaned = "".join(c if c.isalnum() or c.isspace() else " " for c in normalized)
    return cleaned.split() if lang == "en" else list("".join(cleaned.split()))


def distance(a, b):
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i]
        for j, y in enumerate(b, 1):
            cur.append(min(cur[-1] + 1, prev[j] + 1, prev[j - 1] + (x != y)))
        prev = cur
    return prev[-1]


def score(path):
    items = [json.loads(line) for line in Path(path).read_text(encoding="utf-8-sig").splitlines()]
    for lang, metric in [("en", "WER"), ("zh", "CER")]:
        subset = [row for row in items if row["language"] == lang]
        if len(subset) < 5:
            raise ValueError("Incomplete run")
        edits = length = 0
        print("| Reference | Recognition | Edits / units |")
        print("|---|---|---|")
        for row in subset:
            ref, hyp = row["reference"], row["actual"]
            truth = units(ref, lang)
            n = distance(truth, units(hyp, lang))
            print(f"| {ref} | {hyp} | {n} / {len(truth)} |")
            edits += n
            length += len(truth)
        print(f"\n{metric} = {edits} / {length} = {edits / length:.2%}\n")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    score(sys.argv[1])
