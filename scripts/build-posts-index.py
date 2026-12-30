#!/usr/bin/env python3
"""Rebuild posts/index.json from markdown files in posts/.

The index embeds each post's title, date, and body so the site can render
from a single request. Markdown files remain the source of truth.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POSTS_DIR = ROOT / "posts"
INDEX_PATH = POSTS_DIR / "index.json"


def parse_scalar(value: str) -> str:
    trimmed = value.strip()
    if len(trimmed) >= 2 and trimmed[0] == trimmed[-1] == '"':
        try:
            parsed = json.loads(trimmed)
            return str(parsed)
        except json.JSONDecodeError:
            return trimmed[1:-1]
    if len(trimmed) >= 2 and trimmed[0] == trimmed[-1] == "'":
        return trimmed[1:-1]
    return trimmed


def parse_post(text: str) -> tuple[dict[str, str], str]:
    """Match the front-matter parsing previously done in main.js."""
    raw = text[1:] if text.startswith("\ufeff") else text
    if not raw.startswith("---"):
        return {}, raw

    end = raw.find("\n---", 3)
    if end == -1:
        return {}, raw

    header = raw[3:end]
    if header.startswith("\r\n"):
        header = header[2:]
    elif header.startswith("\n"):
        header = header[1:]

    body = raw[end + 4 :]
    if body.startswith("\r\n"):
        body = body[2:]
    elif body.startswith("\n"):
        body = body[1:]
    if body.startswith("\r\n"):
        body = body[2:]
    elif body.startswith("\n"):
        body = body[1:]

    meta: dict[str, str] = {}
    for line in header.splitlines():
        trimmed = line.strip()
        if not trimmed or trimmed.startswith("#") or ":" not in trimmed:
            continue
        key, value = trimmed.split(":", 1)
        meta[key.strip()] = parse_scalar(value)
    return meta, body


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
        meta, body = parse_post(text)
        posts.append(
            {
                "file": path.name,
                "title": meta.get("title") or path.stem,
                "date": meta.get("date") or "",
                "body": body,
            }
        )

    posts.sort(key=sort_key, reverse=True)
    updated = posts[0]["date"] if posts else ""
    payload = {"updated": updated, "posts": posts}
    INDEX_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {INDEX_PATH.relative_to(ROOT)} ({len(posts)} posts)")


if __name__ == "__main__":
    main()
