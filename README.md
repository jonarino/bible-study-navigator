# Bible Study Navigator

A simple, local web app for navigating your Bible Study bot notes. No server required — just open `index.html` in a browser.

## Features
- Sidebar list of study sessions
- Full-text search across titles, content, passages, and tags
- Markdown rendering of study notes
- Clickable scripture references that load the verse (KJV or NET) into a side panel
- Pin multiple verses for side-by-side comparison
- Cross-Refs view grouped by book and chapter, with filters for passage, book, and shared citations
- Verse panel lists other studies that cite the opened passage, plus ranked OpenBible.info cross references
- Dark theme optimized for reading

## How to use
1. Download the folder (or the individual files).
2. Open `index.html` in any modern browser.
3. Notes are loaded from `notes.json`.

## Adding more studies
The current `notes.json` contains recent Ephesians 3 sessions as a starting point. To add more:

1. Ask your Bible Study bot to export a study in this JSON format:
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
2. Append the object to the array in `notes.json`.
3. Refresh the page.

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

In the app, studies with addenda show a small badge in the sidebar. The study view shows a jump link near the top and an Addenda section below the main study, rendered with the same Markdown and scripture links. Search and the Cross-Refs view also include addendum titles, questions, passages, and content.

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
node --test tests/scripture-refs.test.js tests/citation-index.test.js tests/openbible-xrefs.test.js
node tests/scan-notes.js
node tests/scan-citations.js
```

## Future enhancements possible
- Local Bible text (offline)
- Export to PDF or Obsidian
- Automatic sync from the Bible Study bot

Built for Jonathan's Bible Study workflow.
