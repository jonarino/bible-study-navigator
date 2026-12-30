/**
 * Series grouping, sorting, search, and in-study headings for Bible Study Navigator.
 * Works in the browser (window.StudySeries) and in Node (module.exports).
 *
 * Entries with a non-empty `series` field group under that display name.
 * Entries without `series` keep the previous first-tag grouping, so existing
 * and future Ephesians bot notes still land under "Ephesians".
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.StudySeries = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULT_SERIES = 'Ephesians';

  function titleCaseTag(tag) {
    return String(tag || '')
      .replace(/-/g, ' ')
      .replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function bookFromPassage(passage) {
    const text = String(passage || '').trim();
    if (!text) return '';
    const numbered = text.match(/^([1-3])\s+([A-Za-z]+)/);
    if (numbered) return numbered[1] + ' ' + numbered[2];
    const first = text.split(/[\s:]/)[0] || '';
    return first;
  }

  function legacySeriesKey(note) {
    const tags = note && Array.isArray(note.tags) ? note.tags : [];
    const seriesTag = tags.find(function (t) {
      return t && (String(t).indexOf('-') !== -1 || String(t).length > 3);
    });
    if (seriesTag) return titleCaseTag(seriesTag);
    return bookFromPassage(note && note.passage) || 'General';
  }

  function getSeriesName(note) {
    if (note && typeof note.series === 'string' && note.series.trim()) {
      return note.series.trim();
    }
    const legacy = legacySeriesKey(note || {});
    if (!legacy) return DEFAULT_SERIES;
    return legacy;
  }

  function compareNotesByDateDesc(a, b) {
    const date = String((b && b.date) || '').localeCompare(String((a && a.date) || ''));
    if (date) return date;
    const indexA = a && typeof a._sourceIndex === 'number' ? a._sourceIndex : 0;
    const indexB = b && typeof b._sourceIndex === 'number' ? b._sourceIndex : 0;
    return indexB - indexA;
  }

  function withSourceIndex(notes) {
    return (Array.isArray(notes) ? notes : []).map(function (note, index) {
      if (!note || typeof note !== 'object') return note;
      if (typeof note._sourceIndex === 'number') return note;
      const copy = {};
      Object.keys(note).forEach(function (key) { copy[key] = note[key]; });
      copy._sourceIndex = index;
      return copy;
    });
  }

  function sortNotes(notes) {
    return withSourceIndex(notes).slice().sort(compareNotesByDateDesc);
  }

  function newestNote(notes) {
    const sorted = sortNotes(notes);
    return sorted.length ? sorted[0] : null;
  }

  function groupNotes(list) {
    const groups = [];
    const byName = {};
    sortNotes(list).forEach(function (note) {
      const name = getSeriesName(note);
      if (!byName[name]) {
        byName[name] = { name: name, notes: [], latestDate: note.date || '' };
        groups.push(byName[name]);
      }
      byName[name].notes.push(note);
      if (String(note.date || '') > String(byName[name].latestDate || '')) {
        byName[name].latestDate = note.date || '';
      }
    });
    groups.sort(function (a, b) {
      const date = String(b.latestDate || '').localeCompare(String(a.latestDate || ''));
      if (date) return date;
      return a.name.localeCompare(b.name);
    });
    return groups;
  }

  function listSeries(notes) {
    return groupNotes(notes).map(function (group) {
      return {
        name: group.name,
        count: group.notes.length,
        latestDate: group.latestDate
      };
    });
  }

  function addendaSearchText(note) {
    const addenda = note && Array.isArray(note.addenda) ? note.addenda : [];
    return addenda
      .filter(function (item) { return item && typeof item === 'object'; })
      .map(function (item) {
        return [item.title, item.question, item.passage, item.content].map(function (v) {
          return v || '';
        }).join('\n');
      })
      .join('\n');
  }

  function noteSearchText(note) {
    if (!note) return '';
    return [
      note.title,
      note.content,
      note.passage,
      note.series,
      note.source,
      getSeriesName(note),
      (note.tags || []).join(' '),
      addendaSearchText(note)
    ].map(function (v) { return v || ''; }).join('\n').toLowerCase();
  }

  function noteMatchesQuery(note, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return true;
    return noteSearchText(note).indexOf(q) !== -1;
  }

  function filterNotes(notes, options) {
    options = options || {};
    const query = options.query || '';
    const series = options.series || '';
    return sortNotes(notes).filter(function (note) {
      if (series && getSeriesName(note) !== series) return false;
      return noteMatchesQuery(note, query);
    });
  }

  function slugifyHeading(text, used) {
    const base = String(text || '')
      .toLowerCase()
      .replace(/<[^>]+>/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section';
    let slug = base;
    let n = 2;
    const seen = used || {};
    while (seen[slug]) {
      slug = base + '-' + n;
      n += 1;
    }
    seen[slug] = true;
    return slug;
  }

  function stripMarkdown(text) {
    return String(text || '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*_`]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractHeadings(markdown) {
    const headings = [];
    const used = {};
    String(markdown || '').split(/\r?\n/).forEach(function (line) {
      const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
      if (!match) return;
      const text = stripMarkdown(match[2]);
      if (!text) return;
      headings.push({
        level: match[1].length,
        text: text,
        id: slugifyHeading(text, used)
      });
    });
    return headings;
  }

  function normalizePassageKey(passage) {
    return String(passage || '')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function studyFocusLabel(note) {
    const title = String((note && note.title) || '').trim();
    const passage = String((note && note.passage) || '').trim();
    if (!title) return 'Untitled study';
    let rest = title;
    if (passage) {
      const variants = [passage, passage.replace(/[\u2013\u2014]/g, '-'), passage.replace(/-/g, '\u2013')];
      variants.forEach(function (variant) {
        if (!variant) return;
        const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        rest = rest.replace(new RegExp('^' + escaped + '\\s*[:\\-\u2013\u2014]\\s*', 'i'), '');
      });
    }
    rest = rest.replace(/^[\s:\-\u2013\u2014]+/, '').trim();
    const beforeColon = rest.split(/\s*:\s*/)[0].trim();
    if (beforeColon && beforeColon.length <= 42) rest = beforeColon;
    rest = rest.replace(/\s*\([^)]*\)\s*$/, '').trim();
    if (!rest) rest = title;
    if (rest.length > 52) rest = rest.slice(0, 50).replace(/\s+\S*$/, '') + '\u2026';
    return rest;
  }

  function studyListLabel(note) {
    if (!note) return '';
    const passage = String(note.passage || '').trim();
    const focus = studyFocusLabel(note);
    if (passage && focus && focus !== passage) return passage + ' · ' + focus;
    return focus || passage || String(note.title || '');
  }

  function groupNotesByPassage(list) {
    const groups = [];
    const byKey = {};
    (Array.isArray(list) ? list : []).forEach(function (note) {
      const label = String((note && note.passage) || 'Other passages').trim() || 'Other passages';
      const key = normalizePassageKey(label) || 'other-passages';
      if (!byKey[key]) {
        byKey[key] = { key: key, passage: label, notes: [] };
        groups.push(byKey[key]);
      }
      byKey[key].notes.push(note);
    });
    return groups;
  }

  function seriesNotesInReadingOrder(notes, seriesName) {
    return sortNotes(notes)
      .filter(function (note) {
        return !seriesName || getSeriesName(note) === seriesName;
      })
      .slice()
      .reverse();
  }

  function adjacentStudy(notes, currentId, seriesName, direction) {
    const ordered = seriesNotesInReadingOrder(notes, seriesName);
    const index = ordered.findIndex(function (note) { return note && note.id === currentId; });
    if (index < 0) return null;
    const nextIndex = direction < 0 ? index - 1 : index + 1;
    return ordered[nextIndex] || null;
  }

  function searchSnippet(note, query, radius) {
    const q = String(query || '').trim();
    if (!q || !note) return '';
    const hay = [note.title, note.passage, note.content, addendaSearchText(note)].join('\n');
    const lower = hay.toLowerCase();
    const at = lower.indexOf(q.toLowerCase());
    if (at < 0) return '';
    const span = typeof radius === 'number' ? radius : 72;
    const start = Math.max(0, at - span);
    const end = Math.min(hay.length, at + q.length + span);
    let snippet = hay.slice(start, end).replace(/\s+/g, ' ').trim();
    if (start > 0) snippet = '\u2026' + snippet;
    if (end < hay.length) snippet = snippet + '\u2026';
    return snippet;
  }

  function nestHeadings(headings) {
    const tree = [];
    (Array.isArray(headings) ? headings : []).forEach(function (item) {
      if (!item) return;
      if (item.level === 3 && tree.length) {
        const parent = tree[tree.length - 1];
        if (!parent.children) parent.children = [];
        parent.children.push(item);
        return;
      }
      tree.push({
        level: item.level,
        text: item.text,
        id: item.id,
        children: []
      });
    });
    return tree;
  }

  return {
    DEFAULT_SERIES: DEFAULT_SERIES,
    getSeriesName: getSeriesName,
    getSeriesKey: getSeriesName,
    legacySeriesKey: legacySeriesKey,
    sortNotes: sortNotes,
    newestNote: newestNote,
    groupNotes: groupNotes,
    listSeries: listSeries,
    noteMatchesQuery: noteMatchesQuery,
    filterNotes: filterNotes,
    extractHeadings: extractHeadings,
    nestHeadings: nestHeadings,
    slugifyHeading: slugifyHeading,
    studyFocusLabel: studyFocusLabel,
    studyListLabel: studyListLabel,
    groupNotesByPassage: groupNotesByPassage,
    seriesNotesInReadingOrder: seriesNotesInReadingOrder,
    adjacentStudy: adjacentStudy,
    searchSnippet: searchSnippet
  };
});
