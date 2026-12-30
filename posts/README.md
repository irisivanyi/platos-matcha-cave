# Posts

Each post is one markdown file in this folder.

## Filename

`YYYY-MM-DD-slug.md`

Example: `2026-12-15-the-idea-that-love.md`

Use the post date and a short lowercase slug. Letters, numbers, and hyphens only.

## Front matter

```md
---
title: "a short title"
date: "2026-12-15"
---

Post body starts here.
```

Required fields:

- `title` — used as metadata. The site currently shows the date and body, matching the previous design.
- `date` — `YYYY-MM-DD`, or a full ISO-8601 timestamp such as `2026-12-15T18:35:30.971Z`.

The body is markdown. Plain paragraphs are enough. Single line breaks stay visible.

Supported markdown:

- paragraphs and line breaks
- **bold** and *italic*
- [links](https://example.com)
- lists
- images, using a path relative to the site root, for example `![caption](posts/images/photo.jpg)`

Put image files in `posts/images/`.

## Publishing

Add the `.md` file and commit it. A GitHub Action rebuilds `posts/index.json` on push, embedding each post's title, date, and body so the site can render from that one file. Markdown files stay the source of truth.

Posts are shown newest first.

## Apple Notes ledger

`posts/notes-imported.json` maps each imported Apple Note id to its post filename:

```json
{
  "x-coredata://…/ICNote/p1686": "2026-12-30-example-slug.md"
}
```

Future publishing runs check this ledger and skip notes that are already posted. After adding a post from Apple Notes, add the note id and filename to the ledger in the same commit.

The index builder only reads markdown posts. It ignores `notes-imported.json` and `index.json`.
