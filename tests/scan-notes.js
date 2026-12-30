'use strict';

const fs = require('fs');
const path = require('path');
const ScriptureRefs = require('../scripture-refs.js');

const notes = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'notes.json'), 'utf8'));

const BOOK_ABBREVS = {
  gen: 'Genesis', ex: 'Exodus', exod: 'Exodus', lev: 'Leviticus', num: 'Numbers', deut: 'Deuteronomy',
  josh: 'Joshua', judg: 'Judges', ruth: 'Ruth', '1sam': '1 Samuel', '2sam': '2 Samuel',
  '1kgs': '1 Kings', '2kgs': '2 Kings', '1chr': '1 Chronicles', '2chr': '2 Chronicles',
  ezra: 'Ezra', neh: 'Nehemiah', esth: 'Esther', job: 'Job', ps: 'Psalms', psalm: 'Psalms',
  prov: 'Proverbs', eccl: 'Ecclesiastes', song: 'Song of Solomon', isa: 'Isaiah', jer: 'Jeremiah',
  lam: 'Lamentations', ezek: 'Ezekiel', dan: 'Daniel', hos: 'Hosea', joel: 'Joel', amos: 'Amos',
  obad: 'Obadiah', jonah: 'Jonah', mic: 'Micah', nah: 'Nahum', hab: 'Habakkuk', zeph: 'Zephaniah',
  hag: 'Haggai', zech: 'Zechariah', mal: 'Malachi',
  matt: 'Matthew', mt: 'Matthew', mk: 'Mark', lk: 'Luke', jn: 'John', acts: 'Acts',
  rom: 'Romans', '1cor': '1 Corinthians', '2cor': '2 Corinthians', gal: 'Galatians', eph: 'Ephesians',
  phil: 'Philippians', col: 'Colossians', '1thess': '1 Thessalonians', '2thess': '2 Thessalonians',
  '1tim': '1 Timothy', '2tim': '2 Timothy', titus: 'Titus', phlm: 'Philemon', heb: 'Hebrews',
  jas: 'James', '1pet': '1 Peter', '2pet': '2 Peter', '1jn': '1 John', '2jn': '2 John', '3jn': '3 John',
  jude: 'Jude', rev: 'Revelation'
};

function oldResolveBook(abbrevOrName) {
  if (!abbrevOrName) return null;
  const key = abbrevOrName.toLowerCase().replace(/\s+/g, '').replace(/\./g, '');
  return BOOK_ABBREVS[key] || abbrevOrName;
}

function oldDefaultBook(passage) {
  return String(passage || '').split(/[\\s:-]/)[0] || 'Ephesians';
}

function oldLinks(text, passage) {
  const bookPattern = '(?:1|2|3)?\\s?(?:[A-Za-z]+)';
  const rangeChar = '[\\-\\u2013\\u2014]';
  const regex = new RegExp('\\b(' + bookPattern + ')\\s*(\\d+):(\\d+)(?:' + rangeChar + '(\\d+))?\\b|\\b(\\d+):(\\d+)(?:' + rangeChar + '(\\d+))?\\b', 'gi');
  const links = [];
  let match;
  while ((match = regex.exec(text))) {
    const book = match[1];
    let resolved;
    let ch;
    let v;
    let e;
    if (book) {
      resolved = oldResolveBook(book.trim());
      ch = match[2];
      v = match[3];
      e = match[4];
    } else {
      resolved = oldDefaultBook(passage);
      ch = match[5];
      v = match[6];
      e = match[7];
    }
    const truncatedCrossChapter = new RegExp('\\d+:\\d+' + rangeChar + '\\d+:\\d+').test(text.slice(match.index, match.index + match[0].length + 4)) &&
      !new RegExp(rangeChar + '\\d+:\\d+').test(match[0]);
    links.push({
      text: match[0],
      ref: resolved + ' ' + ch + ':' + v + (e ? '-' + e : ''),
      book: resolved,
      truncatedCrossChapter: truncatedCrossChapter
    });
  }
  return links;
}

function isCanonicalBook(name) {
  return ScriptureRefs.BOOK_ORDER.indexOf(name) !== -1;
}

function collectItems() {
  const items = [];
  notes.forEach((note) => {
    items.push({
      id: note.id,
      passage: note.passage || '',
      text: [note.passage, note.title, note.content].filter(Boolean).join('\n')
    });
    (note.addenda || []).forEach((addendum) => {
      items.push({
        id: addendum.id || note.id,
        passage: addendum.passage || note.passage || '',
        text: [addendum.passage, addendum.title, addendum.question, addendum.content].filter(Boolean).join('\n')
      });
    });
  });
  return items;
}

function classifyLeftover(snippet) {
  if (/\b(?:LXX|MT|Hebrew|ET)\b/.test(snippet)) return 'alternate numbering (LXX/MT/Hebrew/ET)';
  if (/\b(?:Sir|1QpHab|Jubilees|11Q)/.test(snippet)) return 'non-canonical work';
  if (/\(\d+:\d+/.test(snippet)) return 'bare chapter:verse that is invalid for the study book';
  if (/\b\d+:\d+/.test(snippet)) return 'chapter:verse without a recoverable canonical book';
  return 'other';
}

const items = collectItems();
let beforeTotal = 0;
let beforeInvalid = 0;
const beforeInvalidBooks = {};
let afterTotal = 0;
let afterInvalid = 0;
const leftovers = [];

items.forEach((item) => {
  oldLinks(item.text, item.passage).forEach((link) => {
    beforeTotal += 1;
    const invalid = !isCanonicalBook(link.book) || link.truncatedCrossChapter;
    if (invalid) {
      beforeInvalid += 1;
      beforeInvalidBooks[link.book] = (beforeInvalidBooks[link.book] || 0) + 1;
    }
  });

  const found = ScriptureRefs.findScriptureRefs(item.text, { passage: item.passage });
  afterTotal += found.length;
  const covered = new Array(item.text.length).fill(false);
  found.forEach((match) => {
    if (!ScriptureRefs.isValidRef(match.ref) || !match.ref.apiRef) afterInvalid += 1;
    for (let i = match.start; i < match.end; i++) covered[i] = true;
  });

  const leftoverRe = /\b\d+:\d+/g;
  let leftoverMatch;
  while ((leftoverMatch = leftoverRe.exec(item.text))) {
    if (!covered[leftoverMatch.index]) {
      const snippet = item.text.slice(Math.max(0, leftoverMatch.index - 28), leftoverMatch.index + 18).replace(/\s+/g, ' ');
      leftovers.push({
        id: item.id,
        snippet: snippet,
        kind: classifyLeftover(snippet)
      });
    }
  }
});

const leftoverKinds = {};
leftovers.forEach((item) => {
  leftoverKinds[item.kind] = (leftoverKinds[item.kind] || 0) + 1;
});

const report = {
  notes: notes.length,
  items: items.length,
  before: {
    links: beforeTotal,
    invalid: beforeInvalid,
    topInvalidBooks: Object.entries(beforeInvalidBooks).sort((a, b) => b[1] - a[1]).slice(0, 12)
  },
  after: {
    links: afterTotal,
    invalid: afterInvalid
  },
  unresolvedCount: leftovers.length,
  unresolvedKinds: leftoverKinds,
  unresolvedSamples: leftovers.slice(0, 25)
};

console.log(JSON.stringify(report, null, 2));
if (afterInvalid) process.exit(1);
