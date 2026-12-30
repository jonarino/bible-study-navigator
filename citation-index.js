/**
 * Runtime citation index for Bible Study Navigator.
 * Builds from notes.json using scripture-refs.js so new studies appear
 * without a precomputed index file.
 * Works in the browser (window.CitationIndex) and in Node (module.exports).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CitationIndex = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const ScriptureRefs = root.ScriptureRefs || (typeof require === 'function' ? require('./scripture-refs.js') : null);

  function citationKey(ref) {
    if (!ref || !ref.book) return '';
    const startVerse = ref.startVerse == null ? 0 : ref.startVerse;
    const endChapter = ref.endChapter || ref.startChapter;
    const endVerse = ref.endVerse == null ? 0 : ref.endVerse;
    return [ref.book, ref.startChapter, startVerse, endChapter, endVerse, ref.chapterOnly || ref.startVerse == null ? 1 : 0].join('|');
  }

  function spanOf(ref) {
    if (!ref || !ref.book) return null;
    const startChapter = ref.startChapter;
    const endChapter = ref.endChapter || ref.startChapter;
    const startVerse = ref.startVerse == null ? 1 : ref.startVerse;
    let endVerse = ref.endVerse;
    if (endVerse == null) {
      endVerse = ScriptureRefs.verseCount(ref.book, endChapter) || 1;
    }
    if (ref.ff) {
      endVerse = ScriptureRefs.verseCount(ref.book, startChapter) || endVerse;
    }
    return {
      book: ref.book,
      startChapter: startChapter,
      startVerse: startVerse,
      endChapter: ref.ff ? startChapter : endChapter,
      endVerse: endVerse
    };
  }

  function comparePos(aChapter, aVerse, bChapter, bVerse) {
    if (aChapter !== bChapter) return aChapter - bChapter;
    return aVerse - bVerse;
  }

  function rangesOverlap(a, b) {
    const left = spanOf(a);
    const right = spanOf(b);
    if (!left || !right || left.book !== right.book) return false;
    if (comparePos(left.endChapter, left.endVerse, right.startChapter, right.startVerse) < 0) return false;
    if (comparePos(right.endChapter, right.endVerse, left.startChapter, left.startVerse) < 0) return false;
    return true;
  }

  function containsRange(outer, inner) {
    const a = spanOf(outer);
    const b = spanOf(inner);
    if (!a || !b || a.book !== b.book) return false;
    if (comparePos(a.startChapter, a.startVerse, b.startChapter, b.startVerse) > 0) return false;
    if (comparePos(a.endChapter, a.endVerse, b.endChapter, b.endVerse) < 0) return false;
    return !(a.startChapter === b.startChapter && a.startVerse === b.startVerse &&
      a.endChapter === b.endChapter && a.endVerse === b.endVerse);
  }

  function parseRefText(text) {
    const found = ScriptureRefs.findScriptureRefs(String(text || ''), { allowBare: false });
    return found.length ? found[0].ref : null;
  }

  function sourceId(source) {
    return source.kind === 'addendum'
      ? source.studyId + '::' + source.addendumId
      : source.studyId;
  }

  function collectFromText(text, passage, source, bucket) {
    ScriptureRefs.findScriptureRefs(String(text || ''), { passage: passage || '' }).forEach(function (match) {
      if (!ScriptureRefs.isValidRef(match.ref)) return;
      const key = citationKey(match.ref);
      if (!bucket[key]) {
        bucket[key] = {
          key: key,
          ref: match.ref,
          label: match.ref.normalized,
          apiRef: match.ref.apiRef,
          sources: {},
          studyIds: {}
        };
      }
      const entry = bucket[key];
      const id = sourceId(source);
      if (!entry.sources[id]) entry.sources[id] = source;
      entry.studyIds[source.studyId] = true;
    });
  }

  function studySources(note) {
    const sources = [];
    sources.push({
      kind: 'study',
      studyId: note.id,
      studyTitle: note.title || 'Untitled study',
      studyDate: note.date || '',
      passage: note.passage || '',
      texts: [note.passage, note.title, note.content]
    });
    (Array.isArray(note.addenda) ? note.addenda : []).forEach(function (addendum, index) {
      if (!addendum || typeof addendum !== 'object') return;
      sources.push({
        kind: 'addendum',
        studyId: note.id,
        studyTitle: note.title || 'Untitled study',
        studyDate: note.date || '',
        addendumId: addendum.id || String(index + 1),
        addendumTitle: addendum.title || 'Untitled addendum',
        addendumDate: addendum.date || '',
        passage: addendum.passage || note.passage || '',
        texts: [addendum.passage, addendum.title, addendum.question, addendum.content]
      });
    });
    return sources;
  }

  function buildCitationIndex(notes) {
    const list = Array.isArray(notes) ? notes : [];
    const bucket = {};
    const studies = {};
    list.forEach(function (note) {
      if (!note || !note.id) return;
      studies[note.id] = note;
      studySources(note).forEach(function (source) {
        source.texts.forEach(function (text) {
          collectFromText(text, source.passage, source, bucket);
        });
      });
    });

    const entries = Object.keys(bucket).map(function (key) {
      const item = bucket[key];
      const sources = Object.keys(item.sources).map(function (id) { return item.sources[id]; });
      sources.sort(function (a, b) {
        const date = String(b.studyDate || '').localeCompare(String(a.studyDate || ''));
        if (date) return date;
        if (a.kind !== b.kind) return a.kind === 'study' ? -1 : 1;
        return String(a.addendumTitle || a.studyTitle).localeCompare(String(b.addendumTitle || b.studyTitle));
      });
      return {
        key: item.key,
        ref: item.ref,
        label: item.label,
        apiRef: item.apiRef,
        book: item.ref.book,
        chapter: item.ref.startChapter,
        sources: sources,
        studyCount: Object.keys(item.studyIds).length,
        sourceCount: sources.length
      };
    });

    entries.sort(compareEntries);

    const byBook = {};
    entries.forEach(function (entry) {
      if (!byBook[entry.book]) byBook[entry.book] = {};
      if (!byBook[entry.book][entry.chapter]) byBook[entry.book][entry.chapter] = [];
      byBook[entry.book][entry.chapter].push(entry);
    });

    Object.keys(byBook).forEach(function (book) {
      Object.keys(byBook[book]).forEach(function (chapter) {
        const chapterEntries = byBook[book][chapter];
        chapterEntries.forEach(function (entry) {
          const covering = chapterEntries.filter(function (other) {
            return other.key !== entry.key && containsRange(other.ref, entry.ref);
          }).sort(compareEntries);
          entry.containedIn = covering.length ? covering[0].label : null;
          entry.overlapCount = chapterEntries.filter(function (other) {
            return other.key !== entry.key && rangesOverlap(other.ref, entry.ref);
          }).length;
        });
      });
    });

    return {
      notes: list,
      studies: studies,
      entries: entries,
      byBook: byBook,
      studyCount: list.length
    };
  }

  function compareEntries(a, b) {
    const bookDelta = ScriptureRefs.BOOK_ORDER.indexOf(a.book) - ScriptureRefs.BOOK_ORDER.indexOf(b.book);
    if (bookDelta) return bookDelta;
    if (a.ref.startChapter !== b.ref.startChapter) return a.ref.startChapter - b.ref.startChapter;
    const aVerse = a.ref.startVerse == null ? 0 : a.ref.startVerse;
    const bVerse = b.ref.startVerse == null ? 0 : b.ref.startVerse;
    if (aVerse !== bVerse) return aVerse - bVerse;
    const aEndC = a.ref.endChapter || a.ref.startChapter;
    const bEndC = b.ref.endChapter || b.ref.startChapter;
    if (aEndC !== bEndC) return aEndC - bEndC;
    const aEndV = a.ref.endVerse == null ? 0 : a.ref.endVerse;
    const bEndV = b.ref.endVerse == null ? 0 : b.ref.endVerse;
    return aEndV - bEndV;
  }

  function entryMatchesQuery(entry, query) {
    const q = String(query || '').trim();
    if (!q) return true;
    const parsed = parseRefText(q);
    if (parsed) return rangesOverlap(entry.ref, parsed);
    const hay = (entry.label + ' ' + entry.book + ' ' + entry.sources.map(function (source) {
      return [source.studyTitle, source.addendumTitle].filter(Boolean).join(' ');
    }).join(' ')).toLowerCase();
    return hay.indexOf(q.toLowerCase()) !== -1;
  }

  function filterIndex(index, options) {
    options = options || {};
    const query = options.query || '';
    const book = options.book || '';
    const sharedOnly = !!options.sharedOnly;
    return index.entries.filter(function (entry) {
      if (book && entry.book !== book) return false;
      if (sharedOnly && entry.studyCount < 2) return false;
      return entryMatchesQuery(entry, query);
    });
  }

  function groupEntries(entries) {
    const groups = [];
    let currentBook = null;
    let currentChapter = null;
    entries.forEach(function (entry) {
      if (!currentBook || currentBook.book !== entry.book) {
        currentBook = { book: entry.book, chapters: [] };
        groups.push(currentBook);
        currentChapter = null;
      }
      if (!currentChapter || currentChapter.chapter !== entry.chapter) {
        currentChapter = { chapter: entry.chapter, entries: [] };
        currentBook.chapters.push(currentChapter);
      }
      currentChapter.entries.push(entry);
    });
    return groups;
  }

  function findCitationsForRef(index, refOrText, options) {
    options = options || {};
    const ref = typeof refOrText === 'string' ? parseRefText(refOrText) : refOrText;
    if (!ref) return [];
    const excludeStudyId = options.excludeStudyId || null;
    const matches = [];
    index.entries.forEach(function (entry) {
      const hit = options.exact ? entry.key === citationKey(ref) : rangesOverlap(entry.ref, ref);
      if (!hit) return;
      entry.sources.forEach(function (source) {
        if (excludeStudyId && source.studyId === excludeStudyId) return;
        matches.push({
          entry: entry,
          source: source,
          overlap: entry.key !== citationKey(ref)
        });
      });
    });
    const seen = {};
    const unique = [];
    matches.forEach(function (item) {
      const id = sourceId(item.source) + '|' + item.entry.key;
      if (seen[id]) return;
      seen[id] = true;
      unique.push(item);
    });
    unique.sort(function (a, b) {
      if (a.overlap !== b.overlap) return a.overlap ? 1 : -1;
      return compareEntries(a.entry, b.entry);
    });
    return unique;
  }

  function studiesCitingRef(index, refOrText, options) {
    const hits = findCitationsForRef(index, refOrText, options);
    const grouped = [];
    const byStudy = {};
    hits.forEach(function (hit) {
      const id = hit.source.studyId;
      if (!byStudy[id]) {
        byStudy[id] = {
          studyId: id,
          studyTitle: hit.source.studyTitle,
          studyDate: hit.source.studyDate,
          citations: [],
          addenda: []
        };
        grouped.push(byStudy[id]);
      }
      const label = hit.entry.label;
      if (hit.source.kind === 'addendum') {
        let addendum = byStudy[id].addenda.filter(function (item) { return item.addendumId === hit.source.addendumId; })[0];
        if (!addendum) {
          addendum = {
            addendumId: hit.source.addendumId,
            addendumTitle: hit.source.addendumTitle,
            citations: []
          };
          byStudy[id].addenda.push(addendum);
        }
        if (addendum.citations.indexOf(label) === -1) addendum.citations.push(label);
      } else if (byStudy[id].citations.indexOf(label) === -1) {
        byStudy[id].citations.push(label);
      }
    });
    grouped.sort(function (a, b) {
      return String(b.studyDate || '').localeCompare(String(a.studyDate || ''));
    });
    return grouped;
  }

  function citationSetForStudy(index, studyId) {
    const keys = {};
    index.entries.forEach(function (entry) {
      if (entry.sources.some(function (source) { return source.studyId === studyId; })) {
        keys[entry.key] = entry;
      }
    });
    return keys;
  }

  function relatedStudies(index, studyId, limit) {
    const current = citationSetForStudy(index, studyId);
    const currentKeys = Object.keys(current);
    if (!currentKeys.length) return [];
    const df = {};
    index.entries.forEach(function (entry) {
      df[entry.key] = entry.studyCount;
    });
    const n = Math.max(index.studyCount, 1);
    const scores = [];
    index.notes.forEach(function (note) {
      if (!note || note.id === studyId) return;
      const other = citationSetForStudy(index, note.id);
      let score = 0;
      const shared = [];
      currentKeys.forEach(function (key) {
        if (!other[key]) return;
        const weight = Math.log((n + 1) / ((df[key] || 0) + 1)) + 1;
        score += weight;
        shared.push({ key: key, label: current[key].label, weight: weight, studyCount: df[key] || 0 });
      });
      if (!shared.length) return;
      shared.sort(function (a, b) { return b.weight - a.weight || a.label.localeCompare(b.label); });
      scores.push({
        studyId: note.id,
        title: note.title,
        date: note.date || '',
        passage: note.passage || '',
        score: score,
        shared: shared.slice(0, 4),
        sharedCount: shared.length
      });
    });
    scores.sort(function (a, b) {
      return b.score - a.score || String(b.date).localeCompare(String(a.date));
    });
    return scores.slice(0, limit || 5);
  }

  function topicGroups(notes) {
    const tagMap = {};
    (Array.isArray(notes) ? notes : []).forEach(function (note) {
      (note.tags || []).forEach(function (tag) {
        if (!tagMap[tag]) tagMap[tag] = [];
        if (!tagMap[tag].some(function (item) { return item.id === note.id; })) tagMap[tag].push(note);
      });
    });
    return Object.keys(tagMap)
      .map(function (tag) {
        return {
          tag: tag,
          notes: tagMap[tag].slice().sort(function (a, b) {
            return String(b.date || '').localeCompare(String(a.date || ''));
          })
        };
      })
      .sort(function (a, b) {
        return b.notes.length - a.notes.length || a.tag.localeCompare(b.tag);
      });
  }

  return {
    citationKey: citationKey,
    spanOf: spanOf,
    rangesOverlap: rangesOverlap,
    containsRange: containsRange,
    parseRefText: parseRefText,
    buildCitationIndex: buildCitationIndex,
    filterIndex: filterIndex,
    groupEntries: groupEntries,
    findCitationsForRef: findCitationsForRef,
    studiesCitingRef: studiesCitingRef,
    relatedStudies: relatedStudies,
    topicGroups: topicGroups
  };
});
