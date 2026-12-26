"""Build a synthetic pair with the real collector. Run from the source root."""
from array import array
import json
from adapter.snapshot import snapshot


def batch(n, later):
    items = {
        "train_features": array("f", [0]) * (n * 64),
        "row_index": list(range(n)),
        "valid_mask": bytearray(n),
        "batch_view": memoryview(bytes(n * 4)).cast("B", [n, 4]),
        "sample_weights": array("d", [0]) * n,
        "class_names": ("dry", "wet", "other"),
        "label_map": {"a": 1, "b": 2},
        "seed": 7,
    }
    if later:
        items["predictions"] = array("f", [0]) * (n * 8)
        items["holdout_ids"] = set(range(4096))
    else:
        items["raw_buffer"] = bytes(1024 * 1024)
    return snapshot(items)


print(json.dumps([batch(8192, False), batch(24576, True)], indent=2))
