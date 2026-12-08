"""Merge the reviewed catalogs into YTV_SOURCE_DEFINITIONS_JSON (stdin → stdout)."""

import json
import sys
from pathlib import Path


def indexed(items):
    if not isinstance(items, list):
        raise ValueError("expected a source array")
    result = {}
    for item in items:
        key = item["key"].strip()
        if not key or key in result:
            raise ValueError("empty or duplicate source key")
        result[key] = item
    return result


def main():
    current = indexed(json.load(sys.stdin.buffer))
    path = Path(__file__).with_name("source-catalogs-20261208.json")
    for key, definition in indexed(json.loads(path.read_text(encoding="utf-8"))).items():
        old = current.get(key, {})
        if old and old["kind"] != definition["kind"]:
            raise ValueError(f"unexpected adapter for {key}")
        for field in ("priority", "homeVisible"):
            if field in old:
                definition[field] = old[field]
        current[key] = definition
    data = json.dumps(list(current.values()), ensure_ascii=False, separators=(",", ":")).encode()
    if len(data) > 65536:
        raise ValueError("source definitions exceed the API limit")
    sys.stdout.buffer.write(data + b"\n")


if __name__ == "__main__":
    main()
