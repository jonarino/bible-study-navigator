# Bible Study Navigator

A simple, local web app for navigating your Bible Study bot notes. No server required — just open `index.html` in a browser.

## Features
- Sidebar list of study sessions
- Full-text search across titles, content, passages, and tags
- Markdown rendering of study notes
- Clickable scripture references that load the verse (KJV) from bible-api.com into a side panel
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

## Future enhancements possible
- Better scripture reference parser (handles more formats, ranges, multiple books)
- Local Bible text (offline)
- Topic/cross-reference graph
- Export to PDF or Obsidian
- Automatic sync from the Bible Study bot

Built for Jonathan's Bible Study workflow.
