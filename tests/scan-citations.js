'use strict';

const fs = require('fs');
const path = require('path');
const CitationIndex = require('../citation-index.js');

const notes = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'notes.json'), 'utf8'));
const index = CitationIndex.buildCitationIndex(notes);

const noisy = index.entries.filter((entry) => /^(Compare|See|And|The)\b/i.test(entry.label) || !entry.ref.book);
const bookless = index.entries.filter((entry) => !entry.label || entry.label.indexOf(entry.book) !== 0);
const abbrevDupes = {};
index.entries.forEach((entry) => {
  const loose = entry.label.replace(/^1 Corinthians/, '1 Cor').replace(/^1 Cor /, '1 Corinthians ');
  abbrevDupes[entry.label] = true;
});

const report = {
  studies: notes.length,
  entries: index.entries.length,
  books: Object.keys(index.byBook).length,
  shared: index.entries.filter((entry) => entry.studyCount >= 2).length,
  noisy: noisy.length,
  bookless: bookless.length,
  firstBooks: CitationIndex.groupEntries(index.entries).slice(0, 5).map((group) => group.book),
  sample: index.entries.filter((entry) => entry.book === '1 Corinthians').slice(0, 8).map((entry) => ({
    label: entry.label,
    studies: entry.studyCount,
    containedIn: entry.containedIn
  }))
};

console.log(JSON.stringify(report, null, 2));
if (noisy.length || bookless.length) process.exit(1);
if (index.entries.length < 100) process.exit(1);
