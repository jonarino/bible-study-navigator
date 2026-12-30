'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const StudySeries = require('../series.js');
const CitationIndex = require('../citation-index.js');
const ScriptureRefs = require('../scripture-refs.js');

const notesPath = path.join(__dirname, '..', 'notes.json');
const notes = JSON.parse(fs.readFileSync(notesPath, 'utf8'));

const fixtures = [
  {
    id: 'eph-old',
    title: 'Ephesians older',
    passage: 'Ephesians 3:1-6',
    date: '2026-12-04',
    tags: ['ephesians', 'ephesians-3', 'context'],
    content: 'See 3:10 and Ephesians 3:10.'
  },
  {
    id: 'wed-later',
    title: 'Wednesday later',
    passage: '2 Corinthians 12:11-21',
    date: '2026-12-30',
    tags: ['2-corinthians', 'integrity'],
    series: '2 Corinthians (Wednesday Study)',
    source: 'Church Wednesday Study',
    content: '## Bridge\nPaul cites 12:9 and 2 Corinthians 8:9.\n### Money\nSee also Ephesians 3:10.'
  },
  {
    id: 'eph-new',
    title: 'Ephesians newest morning study',
    passage: 'Ephesians 4:7-16',
    date: '2026-12-30',
    tags: ['ephesians', 'word-study'],
    content: 'Grace in Ephesians 4:7. Compare 2 Corinthians 12:9.'
  },
  {
    id: 'romans-future',
    title: 'Romans study',
    passage: 'Romans 8:28',
    date: '2026-12-15',
    tags: ['romans'],
    series: 'Romans',
    content: '## Hope\nRomans 8:28.'
  }
];

describe('series grouping', () => {
  it('groups entries without series under Ephesians using the first tag', () => {
    assert.equal(StudySeries.getSeriesName(fixtures[0]), 'Ephesians');
    assert.equal(StudySeries.getSeriesName({
      tags: ['ephesians', 'context'],
      passage: 'Ephesians 4:1-6'
    }), 'Ephesians');
  });

  it('uses the optional series display name when present', () => {
    assert.equal(StudySeries.getSeriesName(fixtures[1]), '2 Corinthians (Wednesday Study)');
    assert.equal(StudySeries.getSeriesName(fixtures[3]), 'Romans');
  });

  it('lets a new series appear from data alone', () => {
    const names = StudySeries.listSeries(fixtures).map((item) => item.name);
    assert.ok(names.includes('Romans'));
    assert.ok(names.includes('2 Corinthians (Wednesday Study)'));
    assert.ok(names.includes('Ephesians'));
  });

  it('orders studies by date regardless of insertion order', () => {
    const shuffled = [fixtures[2], fixtures[0], fixtures[3], fixtures[1]];
    const ids = StudySeries.sortNotes(shuffled).map((note) => note.id);
    assert.deepEqual(ids, ['wed-later', 'eph-new', 'romans-future', 'eph-old']);
  });

  it('treats a later-appended same-day study as newer', () => {
    const newest = StudySeries.newestNote([fixtures[0], fixtures[2], fixtures[1]]);
    assert.equal(newest.id, 'wed-later');
  });

  it('orders series by latest study date, then name', () => {
    const series = StudySeries.listSeries(fixtures);
    assert.equal(series[0].latestDate, '2026-12-30');
    assert.ok(series[0].count >= 1);
    assert.equal(series.find((item) => item.name === 'Ephesians').count, 2);
    assert.equal(series.find((item) => item.name === '2 Corinthians (Wednesday Study)').count, 1);
  });
});

describe('search, headings, and cross-series indexes', () => {
  it('searches series, source, tags, and addenda across series', () => {
    const withAddendum = Object.assign({}, fixtures[0], {
      addenda: [{ id: 'a1', title: 'Follow-up', content: 'hidden-addendum-phrase', date: '2026-12-04' }]
    });
    assert.equal(StudySeries.noteMatchesQuery(fixtures[1], 'wednesday study'), true);
    assert.equal(StudySeries.noteMatchesQuery(fixtures[1], 'church wednesday'), true);
    assert.equal(StudySeries.noteMatchesQuery(withAddendum, 'hidden-addendum-phrase'), true);
    const hits = StudySeries.filterNotes(fixtures, { query: 'ephesians 3:10' });
    assert.ok(hits.some((note) => note.id === 'wed-later'));
    assert.ok(hits.some((note) => note.id === 'eph-old'));
  });

  it('filters the sidebar list to one series without dropping search fields', () => {
    const onlyWed = StudySeries.filterNotes(fixtures, { series: '2 Corinthians (Wednesday Study)' });
    assert.deepEqual(onlyWed.map((note) => note.id), ['wed-later']);
  });

  it('extracts h2 and h3 headings for an in-study table of contents', () => {
    const headings = StudySeries.extractHeadings(fixtures[1].content);
    assert.deepEqual(headings.map((item) => item.text), ['Bridge', 'Money']);
    assert.equal(headings[0].level, 2);
    assert.equal(headings[1].level, 3);
    assert.equal(headings[0].id, 'bridge');
  });

  it('uses the study focus as a compact navigation label', () => {
    assert.equal(StudySeries.studyFocusLabel({
      title: 'Ephesians 3:1–6: Word Studies (Day 2)',
      passage: 'Ephesians 3:1–6'
    }), 'Word Studies');
    assert.equal(StudySeries.studyFocusLabel({
      title: '2 Corinthians 12:11–21: "Not Yours, but You"',
      passage: '2 Corinthians 12:11–21'
    }), '"Not Yours, but You"');
    assert.equal(StudySeries.studyFocusLabel({
      title: 'Ephesians 3:1-6 — Christology: Who Christ is and what He has done',
      passage: 'Ephesians 3:1–6'
    }), 'Christology');
  });

  it('builds a compact passage and focus label for study lists', () => {
    assert.equal(StudySeries.studyListLabel({
      title: 'Ephesians 4:1–6: Christology (The One Lord of the Shema)',
      passage: 'Ephesians 4:1–6'
    }), 'Ephesians 4:1–6 · Christology');
  });

  it('groups a series list by passage and finds neighboring studies in reading order', () => {
    const grouped = StudySeries.groupNotesByPassage([fixtures[2], fixtures[0]]);
    assert.equal(grouped.length, 2);
    const previous = StudySeries.adjacentStudy(notes, 'wed-2-corinthians-12-11-21', '2 Corinthians (Wednesday Study)', -1);
    const next = StudySeries.adjacentStudy(notes, 'wed-2-corinthians-12-1-10', '2 Corinthians (Wednesday Study)', 1);
    assert.equal(previous.id, 'wed-2-corinthians-12-1-10');
    assert.equal(next.id, 'wed-2-corinthians-12-11-21');
  });

  it('returns a search snippet around the first match', () => {
    const snippet = StudySeries.searchSnippet(fixtures[1], 'integrity-missing', 20);
    assert.equal(snippet, '');
    const hit = StudySeries.searchSnippet(fixtures[0], '3:10', 12);
    assert.match(hit, /3:10/);
  });

  it('nests subsection headings under the preceding section', () => {
    const tree = StudySeries.nestHeadings([
      { level: 2, text: '1. Context and overview', id: 'context' },
      { level: 2, text: '3. Word studies', id: 'words' },
      { level: 3, text: 'Verses 11–18 (main focus)', id: 'verses' },
      { level: 2, text: '4. Old Testament', id: 'ot' }
    ]);
    assert.equal(tree.length, 3);
    assert.equal(tree[1].text, '3. Word studies');
    assert.deepEqual(tree[1].children.map((item) => item.text), ['Verses 11–18 (main focus)']);
    assert.equal(tree[2].children.length, 0);
  });

  it('builds related studies and citations across series', () => {
    const index = CitationIndex.buildCitationIndex(fixtures);
    const related = CitationIndex.relatedStudies(index, 'eph-new', 5);
    assert.ok(related.some((item) => item.studyId === 'wed-later'));
    const citing = CitationIndex.studiesCitingRef(index, '2 Corinthians 12:9');
    const ids = citing.map((item) => item.studyId).sort();
    assert.deepEqual(ids, ['eph-new', 'wed-later']);
  });
});

describe('published notes.json', () => {
  it('keeps unique ids and required study fields', () => {
    const ids = notes.map((note) => note.id);
    assert.equal(new Set(ids).size, ids.length);
    notes.forEach((note) => {
      ['id', 'title', 'passage', 'date', 'tags', 'content'].forEach((field) => {
        assert.ok(note[field], note.id + ' missing ' + field);
      });
    });
  });

  it('groups existing Ephesians notes without a series field under Ephesians', () => {
    const ephesians = notes.filter((note) => !note.series);
    assert.ok(ephesians.length >= 28);
    ephesians.forEach((note) => {
      assert.equal(StudySeries.getSeriesName(note), 'Ephesians');
    });
  });

  it('includes the two 2 Corinthians Wednesday studies with series and source', () => {
    const first = notes.find((note) => note.id === 'wed-2-corinthians-12-1-10');
    const second = notes.find((note) => note.id === 'wed-2-corinthians-12-11-21');
    assert.ok(first);
    assert.ok(second);
    assert.equal(first.title, '2 Corinthians 12:1–10: "My Grace Is Sufficient"');
    assert.equal(second.title, '2 Corinthians 12:11–21: "Not Yours, but You"');
    assert.equal(first.series, '2 Corinthians (Wednesday Study)');
    assert.equal(second.series, '2 Corinthians (Wednesday Study)');
    assert.equal(first.source, 'Church Wednesday Study');
    assert.equal(second.source, 'Church Wednesday Study');
    assert.equal(first.date, '2026-12-09');
    assert.equal(second.date, '2026-12-30');
    assert.match(first.content, /My grace is sufficient/);
    assert.match(second.content, /not what is yours, but you/i);
    const headings = StudySeries.extractHeadings(second.content);
    assert.ok(headings.length >= 8);
  });

  it('resolves bare 2 Corinthians references from the study passage', () => {
    const study = notes.find((note) => note.id === 'wed-2-corinthians-12-1-10');
    const found = ScriptureRefs.findScriptureRefs('Compare 12:9 and v. 7.', { passage: study.passage });
    const labels = found.map((item) => item.ref.normalized);
    assert.ok(labels.includes('2 Corinthians 12:9'));
    assert.ok(labels.includes('2 Corinthians 12:7'));
  });
});
