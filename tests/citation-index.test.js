'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const CitationIndex = require('../citation-index.js');

const notes = [
  {
    id: 'study-a',
    title: 'Study A',
    passage: 'Ephesians 3:1-6',
    date: '2026-12-01',
    tags: ['context', 'ephesians-3'],
    content: 'Compare 1 Cor 8:6 and later 1 Corinthians 8:6. See also 3:10.'
  },
  {
    id: 'study-b',
    title: 'Study B',
    passage: 'Romans 8:28',
    date: '2026-12-02',
    tags: ['context'],
    content: 'Paul writes in 1 Corinthians 8:6-7 and Romans 8:28.',
    addenda: [
      {
        id: 'add-b1',
        title: 'Follow-up on 8:6',
        date: '2026-12-02',
        passage: '1 Corinthians 8:6',
        question: 'How does 8:6 relate?',
        content: 'The addendum returns to 1 Cor 8:6.'
      }
    ]
  },
  {
    id: 'study-c',
    title: 'Study C',
    passage: 'John 3:16',
    date: '2026-12-03',
    tags: ['christology'],
    content: 'John 3:16 stands alone here, with Genesis 1:1.'
  }
];

describe('citation index', () => {
  const index = CitationIndex.buildCitationIndex(notes);

  it('merges abbreviated and full book names into one canonical entry', () => {
    const matches = index.entries.filter((entry) => entry.label === '1 Corinthians 8:6');
    assert.equal(matches.length, 1);
    assert.equal(matches[0].studyCount, 2);
    assert.ok(matches[0].sources.some((source) => source.studyId === 'study-a' && source.kind === 'study'));
    assert.ok(matches[0].sources.some((source) => source.kind === 'addendum' && source.addendumId === 'add-b1'));
  });

  it('resolves bare references from the study passage instead of leaving them bookless', () => {
    const labels = index.entries.map((entry) => entry.label);
    assert.ok(labels.includes('Ephesians 3:10'));
    assert.equal(labels.some((label) => /^3:10$/.test(label)), false);
    assert.equal(labels.some((label) => /^Compare /.test(label)), false);
  });

  it('groups entries by book and chapter in canonical order', () => {
    const groups = CitationIndex.groupEntries(index.entries);
    const books = groups.map((group) => group.book);
    assert.deepEqual(books, ['Genesis', 'John', 'Romans', '1 Corinthians', 'Ephesians']);
    const cor = groups.find((group) => group.book === '1 Corinthians');
    assert.equal(cor.chapters[0].chapter, 8);
  });

  it('treats overlapping ranges as related without collapsing distinct citations', () => {
    const exact = index.entries.find((entry) => entry.label === '1 Corinthians 8:6');
    const range = index.entries.find((entry) => entry.label === '1 Corinthians 8:6-7');
    assert.ok(exact);
    assert.ok(range);
    assert.equal(CitationIndex.rangesOverlap(exact.ref, range.ref), true);
    assert.equal(exact.containedIn, '1 Corinthians 8:6-7');
    assert.equal(range.containedIn, null);
    const studies = CitationIndex.studiesCitingRef(index, '1 Corinthians 8:6');
    const ids = studies.map((item) => item.studyId).sort();
    assert.deepEqual(ids, ['study-a', 'study-b']);
  });

  it('filters by parsed passage, book, and shared citations', () => {
    const overlap = CitationIndex.filterIndex(index, { query: '1 Cor 8:6' });
    assert.ok(overlap.some((entry) => entry.label === '1 Corinthians 8:6'));
    assert.ok(overlap.some((entry) => entry.label === '1 Corinthians 8:6-7'));
    const bookOnly = CitationIndex.filterIndex(index, { book: 'John' });
    assert.ok(bookOnly.every((entry) => entry.book === 'John'));
    const shared = CitationIndex.filterIndex(index, { sharedOnly: true });
    assert.ok(shared.every((entry) => entry.studyCount >= 2));
    assert.ok(shared.some((entry) => entry.label === '1 Corinthians 8:6'));
  });

  it('ranks related studies by distinctive shared citations', () => {
    const related = CitationIndex.relatedStudies(index, 'study-a', 5);
    assert.equal(related[0].studyId, 'study-b');
    assert.ok(related[0].shared.some((item) => item.label === '1 Corinthians 8:6'));
    assert.equal(related.some((item) => item.studyId === 'study-c'), false);
  });

  it('sorts topics by how many studies use them', () => {
    const topics = CitationIndex.topicGroups(notes);
    assert.equal(topics[0].tag, 'context');
    assert.equal(topics[0].notes.length, 2);
  });
});
