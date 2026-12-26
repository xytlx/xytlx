"""Explicit, shallow snapshots of selected CPython variables. No value rendering."""

from array import array
import json
from sys import getsizeof

# Compare by identity only. Even hashing an unknown type can run a metaclass.
_SCALARS = (type(None), bool, int, float, complex)
_CONTAINERS = (str, bytes, bytearray, list, tuple, dict, set, frozenset,
               range, array, memoryview)
_MAX_NUMBER = 2**53 - 1


def _record(name, value):
    kind = type(value)
    scalar = any(kind is item for item in _SCALARS)
    if not scalar and not any(kind is item for item in _CONTAINERS):
        return None
    shape = None
    try:
        if kind is memoryview:
            shape = list(value.shape)
        length = None if scalar or shape == [] else len(value)
        if kind is array:
            shape = [length]
        size = getsizeof(value)
    except (ValueError, OverflowError, TypeError):
        return None
    if (size > _MAX_NUMBER or (length or 0) > _MAX_NUMBER
            or any(not 0 <= d <= _MAX_NUMBER for d in shape or ())):
        return None
    return dict(name=name, type="array.array" if kind is array else kind.__name__,
                length=length, bytes=size, shape=shape)


def snapshot(namespace):
    """Return only metadata from an exact dict. Exclude private or invalid names."""
    if type(namespace) is not dict:
        raise TypeError("Expected a plain dict / 请传入普通字典")
    if len(namespace) > 10_000:
        raise ValueError("Limit of 10000 entries / 最多 10000 项")
    records = []
    skipped = 0
    for name, value in namespace.items():
        if (type(name) is str and len(name) <= 128 and not name.startswith("_")
                and name.isidentifier()):
            row = _record(name, value)
            if row is not None:
                records.append(row)
                continue
        skipped += 1
    return {"format": "lxvar/1", "skipped": skipped, "variables": records}


def save(namespace, filename):
    """Write a new UTF-8 JSON file only. An existing path raises FileExistsError."""
    data = json.dumps(snapshot(namespace), ensure_ascii=False,
                      separators=(",", ":")).encode("utf-8")
    if len(data) > 8 * 1024 * 1024:
        raise ValueError("File exceeds 8 MiB / 文件超过 8 MiB")
    with open(filename, "xb") as stream:
        stream.write(data)
