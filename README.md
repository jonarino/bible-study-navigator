# Bible Study Navigator

A simple, local web app for navigating your Bible Study bot notes. No server required — just open `index.html` in a browser.

## Features
- Sidebar list of study sessions
- Full-text search across titles, content, passages, and tags
- Markdown rendering of study notes
- Clickable scripture references that load the verse (KJV or NET) into a side panel
- Pin multiple verses for side-by-side comparison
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

Run the regression tests with:

```bash
node --test tests/scripture-refs.test.js
node tests/scan-notes.js
```

## Future enhancements possible
- Local Bible text (offline)
- Topic/cross-reference graph
- Export to PDF or Obsidian
- Automatic sync from the Bible Study bot

Built for Jonathan's Bible Study workflow.
