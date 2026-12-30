# Bible Study Navigator

A simple, local web app for navigating your Bible Study bot notes. No server required — just open `index.html` in a browser.

## Features
- Sidebar list of study sessions, grouped by series and passage, with series switching and counts
- Full-text search with highlighted matches and result snippets
- Markdown rendering of study notes, with the title first and a light in-study contents list
- Previous and next study navigation within a series
- Shareable study and addendum URLs, with browser back and forward
- Clickable scripture references that load the verse (KJV or NET) into a side panel
- Pin multiple verses for side-by-side comparison; pinned verses persist across reloads
- Cross-Refs view grouped by book and chapter, with filters for passage, book, and shared citations
- Verse panel lists other studies that cite the opened passage, plus ranked OpenBible.info cross references
- Related studies ranked by shared citations, including studies from other series
- Dark and light reading themes

## How to use
1. Download the folder (or the individual files).
2. Open `index.html` in any modern browser.
3. Notes are loaded from `notes.json`.

## Adding more studies
`notes.json` is a JSON array of study objects. New studies are published by appending to the end of that array. Do not rewrite earlier entries, change key order in existing objects, or pretty-print the whole file.

Required fields:
```json
{
  "id": "unique-id",
  "title": "Study title",
  "passage": "Primary passage",
  "date": "YYYY-MM-DD",
  "tags": ["tag1", "tag2"],
  "content": "Full Markdown content of the study"
}
```

Optional fields:
- `series` — display name used to group the study in the sidebar, for example `"2 Corinthians (Wednesday Study)"`. A new series appears as soon as an entry uses a new `series` value. No code change is needed.
- `source` — short label for where the study came from, for example `"Church Wednesday Study"`.
- `addenda` — follow-up notes attached to that study (see below).

Entries without `series` keep the earlier grouping rule: the first tag is turned into a display name. Existing and future Ephesians bot notes whose first tag is `ephesians` therefore stay under **Ephesians**.

The app sorts studies by `date` (newest first), regardless of where they sit in the file. If two studies share a date, the one appended later is treated as newer. The newest study is the default landing view.

### Publishing convention
Two bots (or people) can append safely if they follow the same rules:

1. Read `notes.json` and skip the write when `id` is already present.
2. Append one complete object to the end of the array. Leave every existing entry byte-for-byte unchanged, including the file’s 2-space indent, UTF-8 characters, and lack of a trailing newline after `]`.
3. Use a unique `id`. Wednesday studies currently use ids such as `wed-2-corinthians-12-1-10`.
4. Write `date` as `YYYY-MM-DD`.
5. The morning Ephesians bot may omit `series` and `source`. Those notes continue to group under Ephesians.
6. Any other series must set `series` to the sidebar display name. Set `source` when the origin should be shown on the study.
7. Keep `content` as Markdown. Headings (`##`, `###`) become the in-study table of contents.

Example of a second-series entry:
```json
{
  "id": "wed-2-corinthians-12-11-21",
  "title": "2 Corinthians 12:11–21: \"Not Yours, but You\"",
  "passage": "2 Corinthians 12:11–21",
  "date": "2026-12-30",
  "tags": ["2-corinthians", "integrity"],
  "series": "2 Corinthians (Wednesday Study)",
  "source": "Church Wednesday Study",
  "content": "Full Markdown content of the study"
}
```

After appending, refresh the page. Search, Cross-Refs, addenda, and related studies all read the full `notes.json` file, so they include every series.

## Addenda (follow-up discussions)
A study entry may include an optional `addenda` array for follow-up dialogue that belongs with that day's study but is not the main entry. Entries without `addenda` continue to work as before.

Each addendum is an object:
```json
{
  "id": "unique-slug-with-date",
  "title": "Short descriptive title",
  "date": "YYYY-MM-DD",
  "passage": "Optional scripture reference(s)",
  "question": "Optional question or prompt that sparked the follow-up",
  "content": "Full Markdown content"
}
```

Only `id`, `title`, `date`, and `content` are needed; `passage` and `question` may be omitted. To attach a follow-up, add the object to the `addenda` array of the study it belongs to (create the array if it is not there yet), then refresh the page.

In the app, studies with addenda show a small badge in the sidebar. The study view shows a jump link near the top and an Addenda section below the main study, rendered with the same Markdown and scripture links. Search and the Cross-Refs view also include addendum titles, questions, passages, and content. Each study has a shareable URL such as `#/study/wed-2-corinthians-12-11-21`, and an addendum can be opened with `#/study/<study-id>/addenda/<addendum-id>`.

## Scripture references
`scripture-refs.js` parses citations into normalized references (`book`, chapter, verse range) and turns them into keyboard-accessible links. Bare references such as `3:10` use the current study passage, or an addendum passage when one is present. List continuations such as `Gen 12:3; 22:18` keep the preceding book.

## Cross references
The Cross-Refs view builds its index in the browser from `notes.json` and `scripture-refs.js`. New studies appended to `notes.json` appear automatically. Equivalent citations such as `1 Cor 8:6` and `1 Corinthians 8:6` merge into one canonical entry. Entries are grouped by book and chapter in Bible order, show how many studies cite them, and can be filtered by passage or book, or limited to passages shared by two or more studies. Opening an entry lists the studies and addenda that cite it.

When a verse or range is opened, the scripture panel lists other studies that cite that passage or an overlapping range. Below that, it shows the top-ranked cross references from [OpenBible.info](https://www.openbible.info/labs/cross-references/). Those files live in `data/openbible/` and load only for the book being read. If they fail to load, the verse panel still works.

OpenBible.info data is used under [CC BY](https://creativecommons.org/licenses/by/4.0/). The verse panel credits OpenBible.info and notes that the data was adapted (top-ranked links only, split by book). To refresh the compact files:

```bash
node scripts/build-openbible-xrefs.js
```

The site itself needs no build step.

A short Related studies list at the end of each study ranks other notes by shared citations, giving more weight to distinctive passages than to ones almost every study cites.

Run the regression tests with:

```bash
node --test tests/scripture-refs.test.js tests/citation-index.test.js tests/openbible-xrefs.test.js tests/series.test.js
node tests/scan-notes.js
node tests/scan-citations.js
```

## Future enhancements possible
- Local Bible text (offline)
- Export to PDF or Obsidian
- Automatic sync from the Bible Study bot

Built for Jonathan's Bible Study workflow.
