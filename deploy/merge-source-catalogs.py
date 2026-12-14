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
    reviewed = []
    for batch in ("20261208", "20261214"):
        path = Path(__file__).with_name(f"source-catalogs-{batch}.json")
        reviewed.extend(json.loads(path.read_text(encoding="utf-8")))
    posters = {"bfzy": "p.bfp261211.com", "ffzy": "web.feifeiacc.vip", "lzi": "p.lzp261211.com"}
    for key, definition in indexed(reviewed).items():
        old = current.get(key, {})
        if old and old["kind"] != definition["kind"]:
            raise ValueError(f"unexpected adapter for {key}")
        if old and old["endpoint"].rstrip("/") != definition["endpoint"].rstrip("/"):
            raise ValueError(f"review the endpoint change for {key}")
        hosts = old.get("imageHosts", []) + definition["imageHosts"]
        if key in posters:
            hosts.append(posters[key])
        current[key] = {
            **definition, **old, "imageHosts": list(dict.fromkeys(hosts)), "directMediaOnly": True
        }
    data = json.dumps(list(current.values()), ensure_ascii=False, separators=(",", ":")).encode()
    if len(data) > 65536:
        raise ValueError("source definitions exceed the API limit")
    sys.stdout.buffer.write(data + b"\n")


if __name__ == "__main__":
    main()
