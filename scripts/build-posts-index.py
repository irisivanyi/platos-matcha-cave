#!/usr/bin/env python3
"""Rebuild posts/index.json from markdown files in posts/."""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POSTS_DIR = ROOT / "posts"
INDEX_PATH = POSTS_DIR / "index.json"
FRONT_MATTER_RE = re.compile(r"\A---\r?\n(.*?)\r?\n---\r?\n?", re.DOTALL)


def parse_front_matter(text: str) -> dict[str, str]:
    match = FRONT_MATTER_RE.match(text)
    if not match:
        return {}
    meta: dict[str, str] = {}
    for raw_line in match.group(1).splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or ":" not in line:
            continue
        key, value = line.split(":", 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
            if value[0] == '"':
                try:
                    value = json.loads(value)
                except json.JSONDecodeError:
                    value = value[1:-1]
            else:
                value = value[1:-1]
        meta[key.strip()] = str(value)
    return meta


def sort_key(item: dict[str, str]) -> tuple:
    return (item.get("date") or "", item.get("file") or "")


def main() -> None:
    posts = []
    # Only markdown posts belong in the index. Ignore README.md, index.json,
    # and notes-imported.json (the Apple Notes ledger).
    for path in sorted(POSTS_DIR.glob("*.md")):
        if path.name.lower() == "readme.md":
            continue
        text = path.read_text(encoding="utf-8")
        meta = parse_front_matter(text)
        posts.append(
            {
                "file": path.name,
                "title": meta.get("title") or path.stem,
                "date": meta.get("date") or "",
            }
        )

    posts.sort(key=sort_key, reverse=True)
    updated = posts[0]["date"] if posts else ""
    payload = {"updated": updated, "posts": posts}
    INDEX_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {INDEX_PATH.relative_to(ROOT)} ({len(posts)} posts)")


if __name__ == "__main__":
    main()
