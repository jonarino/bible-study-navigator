/**
 * On-demand loader for compact OpenBible.info cross-reference data.
 * Works in the browser (window.OpenBibleXrefs) and in Node (module.exports).
 *
 * Data: data/openbible/*.json, derived from
 * https://www.openbible.info/labs/cross-references/ under CC BY.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.OpenBibleXrefs = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const ScriptureRefs = root.ScriptureRefs || (typeof require === 'function' ? require('./scripture-refs.js') : null);

  const BOOK_TO_OSIS = {
    'Genesis': 'Gen', 'Exodus': 'Exod', 'Leviticus': 'Lev', 'Numbers': 'Num', 'Deuteronomy': 'Deut',
    'Joshua': 'Josh', 'Judges': 'Judg', 'Ruth': 'Ruth', '1 Samuel': '1Sam', '2 Samuel': '2Sam',
    '1 Kings': '1Kgs', '2 Kings': '2Kgs', '1 Chronicles': '1Chr', '2 Chronicles': '2Chr',
    'Ezra': 'Ezra', 'Nehemiah': 'Neh', 'Esther': 'Esth', 'Job': 'Job', 'Psalms': 'Ps',
    'Proverbs': 'Prov', 'Ecclesiastes': 'Eccl', 'Song of Solomon': 'Song', 'Isaiah': 'Isa',
    'Jeremiah': 'Jer', 'Lamentations': 'Lam', 'Ezekiel': 'Ezek', 'Daniel': 'Dan',
    'Hosea': 'Hos', 'Joel': 'Joel', 'Amos': 'Amos', 'Obadiah': 'Obad', 'Jonah': 'Jonah',
    'Micah': 'Mic', 'Nahum': 'Nah', 'Habakkuk': 'Hab', 'Zephaniah': 'Zeph', 'Haggai': 'Hag',
    'Zechariah': 'Zech', 'Malachi': 'Mal', 'Matthew': 'Matt', 'Mark': 'Mark', 'Luke': 'Luke',
    'John': 'John', 'Acts': 'Acts', 'Romans': 'Rom', '1 Corinthians': '1Cor', '2 Corinthians': '2Cor',
    'Galatians': 'Gal', 'Ephesians': 'Eph', 'Philippians': 'Phil', 'Colossians': 'Col',
    '1 Thessalonians': '1Thess', '2 Thessalonians': '2Thess', '1 Timothy': '1Tim', '2 Timothy': '2Tim',
    'Titus': 'Titus', 'Philemon': 'Phlm', 'Hebrews': 'Heb', 'James': 'Jas', '1 Peter': '1Pet',
    '2 Peter': '2Pet', '1 John': '1John', '2 John': '2John', '3 John': '3John', 'Jude': 'Jude',
    'Revelation': 'Rev'
  };

  const OSIS_TO_BOOK = {};
  Object.keys(BOOK_TO_OSIS).forEach(function (book) {
    OSIS_TO_BOOK[BOOK_TO_OSIS[book]] = book;
  });

  const FILE_FOR_OSIS = {};
  Object.keys(OSIS_TO_BOOK).forEach(function (osis) {
    FILE_FOR_OSIS[osis] = osis.toLowerCase() + '.json';
  });

  const cache = {};
  const pending = {};
  let metaCache = null;
  let dataBase = 'data/openbible/';

  function setDataBase(path) {
    dataBase = path || 'data/openbible/';
  }

  function parseOsisPoint(osis) {
    const match = String(osis || '').match(/^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)$/);
    if (!match || !OSIS_TO_BOOK[match[1]]) return null;
    return {
      book: OSIS_TO_BOOK[match[1]],
      chapter: parseInt(match[2], 10),
      verse: parseInt(match[3], 10)
    };
  }

  function osisToRef(osis) {
    const text = String(osis || '');
    const parts = text.split('-');
    const start = parseOsisPoint(parts[0]);
    if (!start) return null;
    if (parts.length === 1) {
      return ScriptureRefs.findScriptureRefs(start.book + ' ' + start.chapter + ':' + start.verse, { allowBare: false })[0].ref;
    }
    const end = parseOsisPoint(parts[1]);
    if (!end) return null;
    let label = start.book + ' ' + start.chapter + ':' + start.verse + '-';
    if (end.book !== start.book || end.chapter !== start.chapter) {
      label += (end.book !== start.book ? end.book + ' ' : '') + end.chapter + ':' + end.verse;
    } else {
      label += end.verse;
    }
    const found = ScriptureRefs.findScriptureRefs(label, { allowBare: false });
    return found.length ? found[0].ref : null;
  }

  function verseKeysForRef(ref) {
    if (!ref || !ref.book || !ScriptureRefs.BOOKS[ref.book]) return [];
    const keys = [];
    const startChapter = ref.startChapter;
    const endChapter = ref.endChapter || ref.startChapter;
    for (let chapter = startChapter; chapter <= endChapter; chapter++) {
      const chapterVerses = ScriptureRefs.verseCount(ref.book, chapter);
      let startVerse = 1;
      let endVerse = chapterVerses;
      if (ref.startVerse != null) {
        startVerse = chapter === startChapter ? ref.startVerse : 1;
        endVerse = chapter === endChapter ? (ref.endVerse || ref.startVerse) : chapterVerses;
      }
      if (ref.ff && chapter === startChapter) {
        endVerse = chapterVerses;
      }
      for (let verse = startVerse; verse <= endVerse; verse++) {
        keys.push({ chapter: String(chapter), verse: String(verse) });
      }
    }
    return keys;
  }

  function defaultFetchJson(url) {
    if (typeof fetch === 'function') {
      return fetch(url).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });
    }
    if (typeof require === 'function') {
      const fs = require('fs');
      const path = require('path');
      const file = path.isAbsolute(url) ? url : path.join(__dirname, url);
      return Promise.resolve(JSON.parse(fs.readFileSync(file, 'utf8')));
    }
    return Promise.reject(new Error('No fetch available'));
  }

  function loadJson(file, fetchJson) {
    const url = dataBase + file;
    if (cache[file]) return Promise.resolve(cache[file]);
    if (pending[file]) return pending[file];
    const loader = fetchJson || defaultFetchJson;
    pending[file] = Promise.resolve()
      .then(function () { return loader(url); })
      .then(function (data) {
        cache[file] = data;
        delete pending[file];
        return data;
      })
      .catch(function (err) {
        delete pending[file];
        throw err;
      });
    return pending[file];
  }

  function loadMeta(fetchJson) {
    if (metaCache) return Promise.resolve(metaCache);
    return loadJson('meta.json', fetchJson).then(function (meta) {
      metaCache = meta;
      return meta;
    });
  }

  function loadBookData(book, fetchJson) {
    const osis = BOOK_TO_OSIS[book];
    if (!osis) return Promise.reject(new Error('Unknown book'));
    return loadJson(FILE_FOR_OSIS[osis], fetchJson);
  }

  function rankTargets(bookData, keys, limit) {
    const scores = {};
    keys.forEach(function (key) {
      const chapter = bookData[key.chapter];
      const rows = chapter && chapter[key.verse];
      if (!rows) return;
      rows.forEach(function (row) {
        const osis = row[0];
        const votes = row[1] || 0;
        if (!scores[osis]) scores[osis] = { osis: osis, votes: 0, hits: 0 };
        scores[osis].votes = Math.max(scores[osis].votes, votes);
        scores[osis].hits += 1;
      });
    });
    return Object.keys(scores)
      .map(function (osis) { return scores[osis]; })
      .sort(function (a, b) {
        return b.votes - a.votes || b.hits - a.hits || a.osis.localeCompare(b.osis);
      })
      .slice(0, limit || 8)
      .map(function (item) {
        const ref = osisToRef(item.osis);
        return {
          osis: item.osis,
          votes: item.votes,
          hits: item.hits,
          ref: ref,
          label: ref ? ref.normalized : item.osis,
          apiRef: ref ? ref.apiRef : null
        };
      })
      .filter(function (item) { return item.ref; });
  }

  function lookup(refOrText, options) {
    options = options || {};
    const limit = options.limit || 8;
    let ref = refOrText;
    if (typeof refOrText === 'string') {
      const found = ScriptureRefs.findScriptureRefs(refOrText, { allowBare: false });
      ref = found.length ? found[0].ref : null;
    }
    if (!ref || !ref.book) {
      return Promise.resolve({ ok: false, error: 'unparsed', items: [], meta: null });
    }
    const keys = verseKeysForRef(ref);
    return Promise.all([
      loadBookData(ref.book, options.fetchJson).catch(function (err) {
        return { __error: err };
      }),
      loadMeta(options.fetchJson).catch(function () { return null; })
    ]).then(function (pair) {
      const bookData = pair[0];
      const meta = pair[1];
      if (!bookData || bookData.__error) {
        return { ok: false, error: 'load', items: [], meta: meta, ref: ref };
      }
      return {
        ok: true,
        items: rankTargets(bookData, keys, limit),
        meta: meta,
        ref: ref,
        ranged: keys.length > 1
      };
    });
  }

  function clearCache() {
    Object.keys(cache).forEach(function (key) { delete cache[key]; });
    Object.keys(pending).forEach(function (key) { delete pending[key]; });
    metaCache = null;
  }

  return {
    BOOK_TO_OSIS: BOOK_TO_OSIS,
    OSIS_TO_BOOK: OSIS_TO_BOOK,
    setDataBase: setDataBase,
    parseOsisPoint: parseOsisPoint,
    osisToRef: osisToRef,
    verseKeysForRef: verseKeysForRef,
    loadMeta: loadMeta,
    loadBookData: loadBookData,
    lookup: lookup,
    clearCache: clearCache
  };
});
