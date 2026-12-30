/**
 * Reusable scripture-reference parser for Bible Study Navigator.
 * Produces normalized canonical references for the 66-book Protestant canon.
 * Works in the browser (window.ScriptureRefs) and in Node (module.exports).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ScriptureRefs = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DASH = '[\\-\\u2013\\u2014]';
  const RANGE_SEP = new RegExp('^\\s*' + DASH + '\\s*');

  // Protestant canon, KJV/English versification. Each entry: [canonical name, verse counts per chapter]
  const BOOK_DATA = [
    ['Genesis', [31,25,24,26,32,22,24,22,29,32,32,20,18,24,21,16,27,33,38,18,34,24,20,67,34,35,46,22,35,43,55,32,20,31,29,43,36,30,23,23,57,38,34,34,28,34,31,22,33,26]],
    ['Exodus', [22,25,22,31,23,30,25,32,35,29,10,51,22,31,27,36,16,27,25,26,36,31,33,18,40,37,21,43,46,38,18,35,23,35,35,38,29,31,43,38]],
    ['Leviticus', [17,16,17,35,19,30,38,36,24,20,47,8,59,57,33,34,16,30,37,27,24,33,44,23,55,46,34]],
    ['Numbers', [54,34,51,49,31,27,89,26,23,36,35,16,33,45,41,50,13,32,22,29,35,41,30,25,18,65,23,31,40,16,54,42,56,29,34,13]],
    ['Deuteronomy', [46,37,29,49,33,25,26,20,29,22,32,32,18,29,23,22,20,22,21,20,23,30,25,22,19,19,26,68,29,20,30,52,29,12]],
    ['Joshua', [18,24,17,24,15,27,26,35,27,43,23,24,33,15,63,10,18,28,51,9,45,34,16,33]],
    ['Judges', [36,23,31,24,31,40,25,35,57,18,40,15,25,20,20,31,13,31,30,48,25]],
    ['Ruth', [22,23,18,22]],
    ['1 Samuel', [28,36,21,22,12,21,23,22,27,27,15,25,23,52,35,23,58,30,24,42,15,23,29,22,44,25,12,25,11,31,13]],
    ['2 Samuel', [27,32,39,12,25,23,29,18,13,19,27,31,39,33,37,23,29,33,43,26,22,51,39,25]],
    ['1 Kings', [53,46,28,34,18,38,51,66,28,29,43,33,34,31,34,34,24,46,21,43,29,53]],
    ['2 Kings', [18,25,27,44,27,33,20,29,37,36,21,21,25,29,38,20,41,37,37,21,26,20,37,20,30]],
    ['1 Chronicles', [54,55,24,43,26,81,40,40,44,14,47,40,14,17,29,43,27,17,19,8,30,19,32,31,31,32,34,21,30]],
    ['2 Chronicles', [17,18,17,22,14,42,22,18,31,19,23,16,22,15,19,14,19,34,11,37,20,12,21,27,28,23,9,27,36,27,21,33,25,33]],
    ['Ezra', [11,70,13,24,17,22,28,36,15,44]],
    ['Nehemiah', [11,20,32,23,19,19,73,18,38,39,36,47,31]],
    ['Esther', [22,23,15,17,14,14,10,17,32,3]],
    ['Job', [22,13,26,21,27,30,21,22,35,22,20,25,28,22,35,22,16,21,29,29,34,30,17,25,6,14,23,28,25,31,40,22,33,37,16,33,24,41,30,24,34,17]],
    ['Psalms', [6,12,8,8,12,10,17,9,20,18,7,8,6,7,5,11,15,50,14,9,13,31,6,10,22,12,14,9,11,12,24,11,22,22,28,12,40,22,13,17,13,11,5,26,17,11,9,14,20,23,19,9,6,7,23,13,11,11,17,12,8,12,11,10,13,20,7,35,36,5,24,20,28,23,10,12,20,72,13,19,16,8,18,12,13,17,7,18,52,17,16,15,5,23,11,13,12,9,9,5,8,28,22,35,45,48,43,13,31,7,10,10,9,8,18,19,2,29,176,7,8,9,4,8,5,6,5,6,8,8,3,18,3,3,21,26,9,8,24,13,10,7,12,15,21,10,20,14,9,6]],
    ['Proverbs', [33,22,35,27,23,35,27,36,18,32,31,28,25,35,33,33,28,24,29,30,31,29,35,34,28,28,27,28,27,33,31]],
    ['Ecclesiastes', [18,26,22,16,20,12,29,17,18,20,10,14]],
    ['Song of Solomon', [17,17,11,16,16,13,13,14]],
    ['Isaiah', [31,22,26,6,30,13,25,22,21,34,16,6,22,32,9,14,14,7,25,6,17,25,18,23,12,21,13,29,24,33,9,20,24,17,10,22,38,22,8,31,29,25,28,28,25,13,15,22,26,11,23,15,12,17,13,12,21,14,21,22,11,12,19,12,25,24]],
    ['Jeremiah', [19,37,25,31,31,30,34,22,26,25,23,17,27,22,21,21,27,23,15,18,14,30,40,10,38,24,22,17,32,24,40,44,26,22,19,32,21,28,18,16,18,22,13,30,5,28,7,47,39,46,64,34]],
    ['Lamentations', [22,22,66,22,22]],
    ['Ezekiel', [28,10,27,17,17,14,27,18,11,22,25,28,23,23,8,63,24,32,14,49,32,31,49,27,17,21,36,26,21,26,18,32,33,31,15,38,28,23,29,49,26,20,27,31,25,24,23,35]],
    ['Daniel', [21,49,30,37,31,28,28,27,27,21,45,13]],
    ['Hosea', [11,23,5,19,15,11,16,14,17,15,12,14,9,9]],
    ['Joel', [20,32,21]],
    ['Amos', [15,16,15,13,27,14,17,14,15]],
    ['Obadiah', [21]],
    ['Jonah', [17,10,10,11]],
    ['Micah', [16,13,12,13,15,16,20]],
    ['Nahum', [15,13,19]],
    ['Habakkuk', [17,20,19]],
    ['Zephaniah', [18,15,20]],
    ['Haggai', [15,23]],
    ['Zechariah', [21,13,10,14,11,15,14,23,17,12,17,14,9,21]],
    ['Malachi', [14,17,18]],
    ['Matthew', [25,23,17,25,48,34,29,34,38,42,30,50,58,36,39,28,27,35,30,34,46,46,39,51,46,75,66,20]],
    ['Mark', [45,28,35,41,43,56,37,38,50,52,33,44,37,72,47,20]],
    ['Luke', [80,52,38,44,39,49,50,56,62,42,54,59,35,35,32,31,37,43,48,47,38,71,56,53]],
    ['John', [51,25,36,54,47,71,53,59,41,42,57,50,38,31,27,33,26,40,42,31,25]],
    ['Acts', [26,47,26,37,42,15,60,40,43,48,30,25,52,28,41,40,34,28,41,38,40,30,35,27,27,32,44,31]],
    ['Romans', [32,29,31,25,21,23,25,39,33,21,36,21,14,23,33,27]],
    ['1 Corinthians', [31,16,23,21,13,20,40,13,27,33,34,31,13,40,58,24]],
    ['2 Corinthians', [24,17,18,18,21,18,16,24,15,18,33,21,14]],
    ['Galatians', [24,21,29,31,26,18]],
    ['Ephesians', [23,22,21,32,33,24]],
    ['Philippians', [30,30,21,23]],
    ['Colossians', [29,23,25,18]],
    ['1 Thessalonians', [10,20,13,18,28]],
    ['2 Thessalonians', [12,17,18]],
    ['1 Timothy', [20,15,16,16,25,21]],
    ['2 Timothy', [18,26,17,22]],
    ['Titus', [16,15,15]],
    ['Philemon', [25]],
    ['Hebrews', [14,18,19,16,14,20,28,13,28,39,40,29,25]],
    ['James', [27,26,18,17,20]],
    ['1 Peter', [25,25,22,19,14]],
    ['2 Peter', [21,22,18]],
    ['1 John', [10,29,24,21,21]],
    ['2 John', [13]],
    ['3 John', [14]],
    ['Jude', [25]],
    ['Revelation', [20,29,22,11,14,17,17,13,21,11,19,17,18,20,8,21,18,24,21,15,27,21]]
  ];

  const ALIASES = {
    'Genesis': ['Genesis', 'Gen', 'Ge', 'Gn'],
    'Exodus': ['Exodus', 'Exod', 'Exo', 'Ex'],
    'Leviticus': ['Leviticus', 'Lev', 'Le', 'Lv'],
    'Numbers': ['Numbers', 'Num', 'Nu', 'Nm'],
    'Deuteronomy': ['Deuteronomy', 'Deut', 'Deu', 'Dt'],
    'Joshua': ['Joshua', 'Josh', 'Jos', 'Jsh'],
    'Judges': ['Judges', 'Judg', 'Jdg', 'Jdgs'],
    'Ruth': ['Ruth', 'Rth', 'Ru'],
    '1 Samuel': ['1 Samuel', '1 Sam', '1Sam', '1 Sm', '1Sa', 'I Samuel', 'I Sam'],
    '2 Samuel': ['2 Samuel', '2 Sam', '2Sam', '2 Sm', '2Sa', 'II Samuel', 'II Sam'],
    '1 Kings': ['1 Kings', '1 Kgs', '1Kgs', '1 Ki', '1Ki', 'I Kings', 'I Kgs'],
    '2 Kings': ['2 Kings', '2 Kgs', '2Kgs', '2 Ki', '2Ki', 'II Kings', 'II Kgs'],
    '1 Chronicles': ['1 Chronicles', '1 Chron', '1 Chr', '1Chr', '1 Ch', 'I Chronicles', 'I Chr'],
    '2 Chronicles': ['2 Chronicles', '2 Chron', '2 Chr', '2Chr', '2 Ch', 'II Chronicles', 'II Chr'],
    'Ezra': ['Ezra', 'Ezr'],
    'Nehemiah': ['Nehemiah', 'Neh', 'Ne'],
    'Esther': ['Esther', 'Esth', 'Est'],
    'Job': ['Job'],
    'Psalms': ['Psalms', 'Psalm', 'Pslm', 'Psa', 'Pss', 'Ps'],
    'Proverbs': ['Proverbs', 'Prov', 'Pro', 'Prv', 'Pr'],
    'Ecclesiastes': ['Ecclesiastes', 'Eccles', 'Eccl', 'Ecc', 'Qoh'],
    'Song of Solomon': ['Song of Solomon', 'Song of Songs', 'Canticles', 'Canticle', 'Song', 'SOS', 'SoS', 'Cant'],
    'Isaiah': ['Isaiah', 'Isa', 'Is'],
    'Jeremiah': ['Jeremiah', 'Jer', 'Je', 'Jr'],
    'Lamentations': ['Lamentations', 'Lam', 'La'],
    'Ezekiel': ['Ezekiel', 'Ezek', 'Eze', 'Ezk'],
    'Daniel': ['Daniel', 'Dan', 'Da', 'Dn'],
    'Hosea': ['Hosea', 'Hos', 'Ho'],
    'Joel': ['Joel', 'Joe', 'Jl'],
    'Amos': ['Amos', 'Am'],
    'Obadiah': ['Obadiah', 'Obad', 'Ob'],
    'Jonah': ['Jonah', 'Jnh', 'Jon'],
    'Micah': ['Micah', 'Mic', 'Mi', 'Mc'],
    'Nahum': ['Nahum', 'Nah', 'Na'],
    'Habakkuk': ['Habakkuk', 'Hab', 'Hb'],
    'Zephaniah': ['Zephaniah', 'Zeph', 'Zep', 'Zp'],
    'Haggai': ['Haggai', 'Hag', 'Hg'],
    'Zechariah': ['Zechariah', 'Zech', 'Zch', 'Zec', 'Zc'],
    'Malachi': ['Malachi', 'Mal', 'Ml'],
    'Matthew': ['Matthew', 'Matt', 'Mat', 'Mt'],
    'Mark': ['Mark', 'Mrk', 'Mk', 'Mr'],
    'Luke': ['Luke', 'Luk', 'Lk'],
    'John': ['John', 'Joh', 'Jhn', 'Jn'],
    'Acts': ['Acts', 'Ac'],
    'Romans': ['Romans', 'Rom', 'Ro', 'Rm'],
    '1 Corinthians': ['1 Corinthians', '1 Corinth', '1 Cor', '1Cor', '1 Co', 'I Corinthians', 'I Cor'],
    '2 Corinthians': ['2 Corinthians', '2 Corinth', '2 Cor', '2Cor', '2 Co', 'II Corinthians', 'II Cor'],
    'Galatians': ['Galatians', 'Gal', 'Ga'],
    'Ephesians': ['Ephesians', 'Ephes', 'Eph'],
    'Philippians': ['Philippians', 'Phil', 'Php', 'Ph', 'Pp'],
    'Colossians': ['Colossians', 'Col', 'Cl', 'Co'],
    '1 Thessalonians': ['1 Thessalonians', '1 Thess', '1 Thes', '1 Th', '1Thess', 'I Thessalonians', 'I Thess'],
    '2 Thessalonians': ['2 Thessalonians', '2 Thess', '2 Thes', '2 Th', '2Thess', 'II Thessalonians', 'II Thess'],
    '1 Timothy': ['1 Timothy', '1 Tim', '1Tim', '1 Ti', '1Ti', '1 Tm', '1Tm', 'I Timothy', 'I Tim'],
    '2 Timothy': ['2 Timothy', '2 Tim', '2Tim', '2 Ti', '2Ti', '2 Tm', '2Tm', 'II Timothy', 'II Tim'],
    'Titus': ['Titus', 'Tit', 'Tt'],
    'Philemon': ['Philemon', 'Philem', 'Phlm', 'Phm'],
    'Hebrews': ['Hebrews', 'Hebr', 'Heb'],
    'James': ['James', 'Jas', 'Jm', 'Jam'],
    '1 Peter': ['1 Peter', '1 Pet', '1Pet', '1 Pt', '1 Pe', '1Pe', 'I Peter', 'I Pet'],
    '2 Peter': ['2 Peter', '2 Pet', '2Pet', '2 Pt', '2 Pe', '2Pe', 'II Peter', 'II Pet'],
    '1 John': ['1 John', '1 Jn', '1Jn', '1 Joh', '1Joh', '1 Jo', 'I John', 'I Jn'],
    '2 John': ['2 John', '2 Jn', '2Jn', '2 Joh', '2Joh', 'II John', 'II Jn'],
    '3 John': ['3 John', '3 Jn', '3Jn', '3 Joh', '3Joh', 'III John', 'III Jn'],
    'Jude': ['Jude', 'Jud'],
    'Revelation': ['Revelation', 'Rev', 'Re', 'Rv', 'Apocalypse']
  };

  // Short aliases that are also ordinary English words. Only treat them as books
  // when the source text is capitalized / abbreviated in citation style.
  const CASE_SENSITIVE_ALIASES = new Set([
    'is', 'am', 'la', 'ho', 'na', 'ac', 're', 'so', 'jud', 'mc', 'ne', 'da', 'ob',
    'mi', 'ph', 'cl', 'tt'
  ]);

  const NUMBER_FORMS = {
    '1': ['1', 'I', 'First', '1st'],
    '2': ['2', 'II', 'Second', '2nd'],
    '3': ['3', 'III', 'Third', '3rd']
  };

  const PROSE_LEADINS = {};
  ('a an the this that these those in of and to on at for from also so cf compare ' +
    'reach what behind after like section up until where likely finished repeats matching ' +
    'toward dedicated bridges start now as our put tilts given is makes read whether echoing ' +
    'revisit see grounds by echoes anticipates or but with then than into about through before ' +
    'between under over near here there when while because since plus both each only just even ' +
    'still yet next last verse verses chapter chapters passage text line note notice consider ' +
    'recall although though today within review contrast unlike if thus similarly likewise finally ' +
    'focus study take observe look remember how why does do did done can could should would may ' +
    'might must shall will are was were be been being have has had not no nor yes again once ' +
    'already always never often sometimes perhaps maybe indeed rather instead however therefore ' +
    'hence moreover furthermore meanwhile otherwise else above below across against along among ' +
    'around beside besides beyond despite except inside outside upon onto off out down away back ' +
    'forth together apart per via versus vs eg ie viz namely especially particularly specifically ' +
    'generally usually clearly simply merely almost quite very too more most less least many much ' +
    'few several some any all every either neither one two three first second third another other ' +
    'such same own new old good great little long early late soon later earlier previously ' +
    'recently currently presently actually really truly certainly surely probably possibly ' +
    'apparently obviously naturally of course course well okay ok please let lets say says said ' +
    'tell tells told ask asks asked show shows showed shown keep keeps kept leave leaves left ' +
    'come comes came go goes went get gets got give gives gave given make makes made find finds ' +
    'found know knows knew think thinks thought feel feels felt seem seems seemed become becomes ' +
    'became begin begins began start starts started continue continues continued follow follows ' +
    'followed turn turns turned return returns returned bring brings brought hold holds held ' +
    'stand stands stood sit sits sat run runs ran move moves moved open opens opened close closes ' +
    'closed call calls called name names named mean means meant use uses used need needs needed ' +
    'want wants wanted try tries tried help helps helped work works worked live lives lived ' +
    'love loves loved hear hears heard speak speaks spoke spoken write writes wrote written ' +
    'read reads reading point points pointed note notes noted mark marks marked list lists listed ' +
    'add adds added include includes included exclude excludes excluded omit omits omitted ' +
    'skip skips skipped ignore ignores ignored avoid avoids avoided prefer prefers preferred ' +
    'choose chooses chose chosen pick picks picked select selects selected check checks checked ' +
    'test tests tested prove proves proved confirm confirms confirmed deny denies denied ' +
    'accept accepts accepted reject rejects rejected agree agrees agreed disagree disagrees ' +
    'question questions questioned answer answers answered explain explains explained describe ' +
    'describes described discuss discusses discussed mention mentions mentioned cite cites cited ' +
    'quote quotes quoted refer refers referred relate relates related connect connects connected ' +
    'compare compares compared contrast contrasts contrasted distinguish distinguishes ' +
    'emphasize emphasizes emphasized stress stresses stressed highlight highlights highlighted ' +
    'underline underlines underscored underscore focus focuses focused center centers centered ' +
    'base bases based ground grounds grounded root roots rooted build builds built form forms ' +
    'formed shape shapes shaped frame frames framed set sets setting place places placed put ' +
    'puts putting lay lays laid rest rests rested remain remains remained stay stays stayed ' +
    'wait waits waited watch watches watched look looks looked see sees saw seen hear hear ' +
    'listen listens listened notice notices noticed observe observes observed consider considers ' +
    'considered recall recalls recalled remember remembers remembered forget forgets forgot ' +
    'imagine imagines imagined suppose supposes supposed assume assumes assumed expect expects ' +
    'expected hope hopes hoped wish wishes wished fear fears feared worry worries worried ' +
    'doubt doubts doubted believe believes believed trust trusts trusted understand understands ' +
    'understood realize realizes realized recognize recognizes recognized identify identifies ' +
    'identified define defines defined interpret interprets interpreted translate translates ' +
    'translated paraphrase paraphrases apply applies applied practice practices practiced ' +
    'teach teaches taught learn learns learned study studies studied review reviews reviewed ' +
    'preview survey surveys surveyed outline outlines outlined summarize summarizes summarized ' +
    'introduce introduces introduced conclude concludes concluded begin beginning end ends ended ' +
    'finish finishes finished complete completes completed stop stops stopped pause pauses ' +
    'today tonight tomorrow yesterday morning evening night week month year day days time times ' +
    'people person man woman child children reader readers student students church churches ' +
    'israel jerusalem corinth ephesus rome macedonia galatia philippi colossae thessalonica'
  ).split(/\s+/).forEach(function (word) {
    if (word) PROSE_LEADINS[word] = true;
  });

  const AMBIGUOUS_BOOK_WORDS = {
    peter: true, corinthians: true, samuel: true, kings: true, chronicles: true,
    thessalonians: true, timothy: true
  };

  const LIST_SEPARATOR = /^\s*(?:[;,]\s*(?:and\s+)?|\s+and\s+|\s*&\s*)/i;
  const BLOCK_BREAK = /\n\s*\n|\n(?=#{1,6}\s)|\n(?=\s*(?:[-*+]|\d+[.)])\s)/;

  const BOOKS = {};
  const BOOK_ORDER = [];
  BOOK_DATA.forEach(function (entry, index) {
    const name = entry[0];
    const verses = entry[1];
    BOOKS[name] = {
      name: name,
      order: index,
      chapters: verses.length,
      verses: verses,
      singleChapter: verses.length === 1
    };
    BOOK_ORDER.push(name);
  });

  const ALIAS_LIST = [];
  Object.keys(ALIASES).forEach(function (book) {
    ALIASES[book].forEach(function (alias) {
      ALIAS_LIST.push({ alias: alias, book: book, key: normalizeAlias(alias) });
    });
  });
  ALIAS_LIST.slice().forEach(function (item) {
    const numbered = item.alias.match(/^(1|2|3)\s+(.*)$/);
    if (!numbered) return;
    NUMBER_FORMS[numbered[1]].forEach(function (form) {
      if (form === numbered[1]) return;
      const alias = form + ' ' + numbered[2];
      ALIAS_LIST.push({ alias: alias, book: item.book, key: normalizeAlias(alias) });
    });
  });
  ALIAS_LIST.sort(function (a, b) { return b.alias.length - a.alias.length; });

  const NONCANONICAL_PREFIX = /(?:^|[^A-Za-z])(?:LXX|MT|Hebrew|Greek(?:\s+Old\s+Testament)?|Sir(?:ach)?|Wis(?:dom)?|Tob(?:it)?|Jdt|Judith|Bar(?:uch)?|1\s*Macc(?:abees)?|2\s*Macc(?:abees)?|1\s*En(?:och)?|Jub(?:ilees)?|1QpHab|1QS|1QM|CD|m\.\s*[A-Z][A-Za-z]+)\s*$/;

  const COUNTING_NOUNS = /^(?:things?|people|persons?|times?|days?|years?|men|man|women|woman|disciples?|items?|points?|ways?|kinds?|types?|examples?|reasons?|questions?|hours?|minutes?|seconds?|parts?|pieces?|copies|copy|books?|chapters?|verses?|sessions?|studies|notes?)\b/i;

  const CHAPTER_CONNECTORS = /^(?:and|or|where|which|as|in|of|to|from|with|for|on|at|by|is|was|were|are|cf|see|compare|also|pairs|through|until|till)\b/i;

  function normalizeAlias(value) {
    return String(value || '').toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
  }

  function isFullBookName(alias, book) {
    const key = normalizeAlias(alias);
    const bookKey = normalizeAlias(book);
    if (key === bookKey) return true;
    if (key === 'psalm' || key === 'song of songs' || key === 'canticles' || key === 'canticle') return true;
    return false;
  }

  function isWordChar(ch) {
    return !!ch && /[A-Za-z0-9]/.test(ch);
  }

  function chapterCount(book) {
    return BOOKS[book] ? BOOKS[book].chapters : 0;
  }

  function verseCount(book, chapter) {
    const info = BOOKS[book];
    if (!info || chapter < 1 || chapter > info.chapters) return 0;
    return info.verses[chapter - 1];
  }

  function resolveBook(name) {
    if (!name) return null;
    const raw = String(name).trim();
    const key = normalizeAlias(raw);
    for (let i = 0; i < ALIAS_LIST.length; i++) {
      if (ALIAS_LIST[i].key === key) return ALIAS_LIST[i].book;
    }
    const numbered = key.replace(/^(i{1,3}|1|2|3)\s+/, function (_, n) {
      if (n === 'i' || n === '1') return '1 ';
      if (n === 'ii' || n === '2') return '2 ';
      if (n === 'iii' || n === '3') return '3 ';
      return n + ' ';
    });
    for (let i = 0; i < ALIAS_LIST.length; i++) {
      if (ALIAS_LIST[i].key === numbered) return ALIAS_LIST[i].book;
    }
    return BOOKS[raw] ? raw : null;
  }

  function makeRef(book, startChapter, startVerse, endChapter, endVerse, extras) {
    extras = extras || {};
    const ref = {
      book: book,
      startChapter: startChapter,
      startVerse: startVerse == null ? null : startVerse,
      endChapter: endChapter == null ? startChapter : endChapter,
      endVerse: endVerse == null ? (startVerse == null ? null : startVerse) : endVerse,
      startPart: extras.startPart || null,
      endPart: extras.endPart || null,
      ff: !!extras.ff,
      chapterOnly: startVerse == null
    };
    ref.normalized = formatNormalizedRef(ref);
    ref.apiRef = formatApiRef(ref);
    return ref;
  }

  function formatNormalizedRef(ref) {
    if (!ref || !ref.book) return '';
    if (ref.chapterOnly || ref.startVerse == null) {
      if (ref.endChapter && ref.endChapter !== ref.startChapter) {
        return ref.book + ' ' + ref.startChapter + '-' + ref.endChapter;
      }
      return ref.book + ' ' + ref.startChapter;
    }
    let out = ref.book + ' ' + ref.startChapter + ':' + ref.startVerse;
    if (ref.startPart) out += ref.startPart;
    const same = ref.endChapter === ref.startChapter && ref.endVerse === ref.startVerse && !ref.ff;
    if (!same) {
      out += '-';
      if (ref.endChapter !== ref.startChapter) out += ref.endChapter + ':';
      out += ref.endVerse;
      if (ref.endPart) out += ref.endPart;
    }
    if (ref.ff) {
      out += 'ff';
    }
    return out;
  }

  function formatApiRef(ref) {
    if (!ref || !isValidRef(ref)) return '';
    const book = ref.book;
    if (ref.chapterOnly || ref.startVerse == null) {
      if (ref.endChapter && ref.endChapter !== ref.startChapter) {
        return book + ' ' + ref.startChapter + ':1-' + ref.endChapter + ':' + verseCount(book, ref.endChapter);
      }
      return book + ' ' + ref.startChapter;
    }
    let startVerse = ref.startVerse;
    let endChapter = ref.endChapter;
    let endVerse = ref.endVerse;
    if (ref.ff) {
      endChapter = ref.startChapter;
      endVerse = verseCount(book, ref.startChapter);
    }
    if (endChapter === ref.startChapter && endVerse === startVerse) {
      return book + ' ' + ref.startChapter + ':' + startVerse;
    }
    if (endChapter === ref.startChapter) {
      return book + ' ' + ref.startChapter + ':' + startVerse + '-' + endVerse;
    }
    return book + ' ' + ref.startChapter + ':' + startVerse + '-' + endChapter + ':' + endVerse;
  }

  function isValidRef(ref) {
    if (!ref || !BOOKS[ref.book]) return false;
    const info = BOOKS[ref.book];
    if (ref.startChapter < 1 || ref.startChapter > info.chapters) return false;
    if (ref.endChapter < ref.startChapter || ref.endChapter > info.chapters) return false;
    if (ref.startVerse == null) return ref.endVerse == null;
    if (ref.startVerse < 1 || ref.startVerse > verseCount(ref.book, ref.startChapter)) return false;
    if (ref.endVerse < 1 || ref.endVerse > verseCount(ref.book, ref.endChapter)) return false;
    if (ref.endChapter === ref.startChapter && ref.endVerse < ref.startVerse) return false;
    return true;
  }

  function parsePassageContext(passage) {
    const text = String(passage || '').trim();
    if (!text) return { book: null, chapter: null, verse: null };
    const bookMatch = matchBookAt(text, 0) || matchBookAt(text, skipWs(text, 0));
    if (bookMatch) {
      const loc = parseLocationAfterBook(text, bookMatch.end, bookMatch.book);
      if (loc) {
        return {
          book: loc.ref.book,
          chapter: loc.ref.startChapter,
          verse: loc.ref.startVerse
        };
      }
      return { book: bookMatch.book, chapter: 1, verse: null };
    }
    const resolved = resolveBook(text.split(/[;]/)[0]);
    return resolved ? { book: resolved, chapter: 1, verse: null } : { book: null, chapter: null, verse: null };
  }

  function skipWs(text, i) {
    while (i < text.length && /\s/.test(text[i])) i++;
    return i;
  }

  function readNumber(text, i) {
    const m = text.slice(i).match(/^\d+/);
    if (!m) return null;
    return { value: parseInt(m[0], 10), end: i + m[0].length, raw: m[0] };
  }

  function readPart(text, i) {
    const m = text.slice(i).match(/^[a-d]/);
    if (!m) return { part: null, end: i };
    if (isWordChar(text[i + 1])) return { part: null, end: i };
    return { part: m[0], end: i + 1 };
  }

  function readFf(text, i) {
    const m = text.slice(i).match(/^\s*ff\.?/i);
    if (!m) return { ff: false, end: i };
    return { ff: true, end: i + m[0].length };
  }

  function matchBookAt(text, i) {
    if (i > 0 && isWordChar(text[i - 1])) return null;
    const slice = text.slice(i);
    for (let a = 0; a < ALIAS_LIST.length; a++) {
      const item = ALIAS_LIST[a];
      const alias = item.alias;
      if (slice.length < alias.length) continue;
      const candidate = slice.slice(0, alias.length);
      if (candidate.toLowerCase() !== alias.toLowerCase()) continue;
      const after = slice[alias.length];
      if (isWordChar(after)) continue;
      if (CASE_SENSITIVE_ALIASES.has(item.key) && candidate === candidate.toLowerCase() && candidate !== candidate.toUpperCase()) {
        continue;
      }
      // Abbreviations must look like citations, not ordinary words ("col. 2", "act. 3").
      if (!isFullBookName(item.alias, item.book) && !/[A-Z]/.test(candidate)) continue;
      // Avoid treating "MT" (Masoretic Text) as Matthew.
      if (item.book === 'Matthew' && candidate === 'MT') continue;
      return { book: item.book, end: i + alias.length, text: candidate };
    }
    return null;
  }

  function looksLikeTime(text, start, end) {
    const after = text.slice(end, end + 8);
    return /^\s*(?:a\.?m\.?|p\.?m\.?)\b/i.test(after);
  }

  function precededByNoncanonical(text, i) {
    const before = text.slice(Math.max(0, i - 40), i);
    return NONCANONICAL_PREFIX.test(before);
  }

  function trailingAlternateNumberingLabel(text, start, end) {
    const before = text.slice(Math.max(0, start - 4), start);
    const after = text.slice(end, end + 16);
    return /\[\s*$/.test(before) && /^\s*(?:LXX|MT|ET|Hebrew)\s*\]/i.test(after);
  }

  function precedingCitationLike(text, index) {
    const before = text.slice(0, index).replace(/\s+$/, '');
    if (!before) return false;
    if (/(?:^|[^A-Za-z])(?:LXX|MT|ET|Eng\.?|Hebrew)$/i.test(before)) return true;
    if (/(?:^|[^A-Za-z])(?:[bmyt]\.|T\.)\s*[A-Z][A-Za-z.]*$/i.test(before)) return true;

    const tokenMatch = before.match(/([A-Za-z0-9][A-Za-z0-9.]*)$/);
    if (!tokenMatch) return false;
    const token = tokenMatch[1];
    const bare = token.replace(/\.$/, '');
    const key = bare.toLowerCase();
    if (resolveBook(bare)) return false;
    if (AMBIGUOUS_BOOK_WORDS[key]) return true;
    // A trailing period on a short token is a citation abbreviation ("Did. 3:1").
    // A trailing period on a longer word is usually a sentence boundary ("Christ. 3:12-13").
    if (/\.$/.test(token)) {
      if (key === 'cf' || key === 'eg' || key === 'ie' || key === 'viz') return false;
      return bare.length <= 5;
    }
    if (PROSE_LEADINS[key]) return false;
    if (/^[A-Z]{2,5}$/.test(bare)) return true;
    if (/^[A-Z][A-Za-z]+$/.test(bare)) return !PROSE_LEADINS[key];
    return false;
  }

  function paragraphStart(source, index) {
    const before = source.slice(0, index);
    let start = 0;
    const breaks = before.match(/\n\s*\n|\n(?=#{1,6}\s)|\n(?=\s*(?:[-*+]|\d+[.)])\s)/g);
    if (!breaks) return 0;
    let cursor = 0;
    const re = /\n\s*\n|\n(?=#{1,6}\s)|\n(?=\s*(?:[-*+]|\d+[.)])\s)/g;
    let match;
    while ((match = re.exec(before))) start = match.index + match[0].length;
    return start;
  }

  function attachedVvContext(source, index, options) {
    const before = String(options.prefix || '') + source.slice(0, index);
    if (!/\(\s*$/.test(before)) return null;
    const windowStart = Math.max(0, before.length - 80);
    const window = before.slice(windowStart).replace(/\(\s*$/, '');
    const found = findScriptureRefs(window, {
      passage: options.passage,
      book: options.book,
      chapter: options.chapter,
      allowBare: options.allowBare,
      skipVv: true
    });
    if (!found.length) return null;
    const last = found[found.length - 1];
    if (window.slice(last.end).trim()) return null;
    return {
      book: last.ref.book,
      chapter: last.ref.endChapter || last.ref.startChapter
    };
  }

  function vvOverlapsOtherCitation(source, index, ref, defaultBook, defaultChapter, options) {
    const combined = String(options.prefix || '') + source;
    const combinedIndex = String(options.prefix || '').length + index;
    const start = paragraphStart(combined, combinedIndex);
    const paragraph = combined.slice(start, combinedIndex);
    const prior = findScriptureRefs(paragraph, {
      passage: options.passage,
      book: options.book,
      chapter: options.chapter,
      allowBare: options.allowBare,
      skipVv: true
    });
    return prior.some(function (match) {
      const other = match.ref;
      // Same-book citations, including other chapters, do not override the study-chapter default.
      if (other.book === defaultBook) return false;
      const verses = [other.startVerse, other.endVerse];
      const tail = paragraph.slice(match.end).match(/^\s*,\s*(\d+(?:\s*,\s*\d+)*)/);
      if (tail) {
        tail[1].split(/\s*,\s*/).forEach(function (part) {
          verses.push(parseInt(part, 10));
        });
      }
      return verses.some(function (verse) {
        return verse != null && ref.startVerse <= verse && ref.endVerse >= verse;
      });
    });
  }

  function crossedBlock(source, from, to) {
    if (to <= from) return false;
    return BLOCK_BREAK.test(source.slice(from, to));
  }

  function chapterOnlyAllowed(text, end) {
    const rest = text.slice(end);
    if (/^\s*:/.test(rest)) return false;
    if (/^\s*$/.test(rest)) return true;
    if (/^\s*[.,;:!?)\]'"”’]/.test(rest)) return true;
    if (new RegExp('^\\s*' + DASH).test(rest)) return true;
    const word = rest.match(/^\s+([A-Za-z]+)/);
    if (!word) return true;
    if (COUNTING_NOUNS.test(word[1])) return false;
    if (word[1][0] === word[1][0].toUpperCase()) return true;
    if (CHAPTER_CONNECTORS.test(word[1])) return true;
    return false;
  }

  function parseVerseTail(text, i, book, chapter) {
    let pos = i;
    const startVerseNum = readNumber(text, pos);
    if (!startVerseNum) return null;
    pos = startVerseNum.end;
    const startPart = readPart(text, pos);
    pos = startPart.end;
    let endChapter = chapter;
    let endVerse = startVerseNum.value;
    let endPart = startPart.part;
    const range = text.slice(pos).match(RANGE_SEP);
    if (range) {
      let rpos = pos + range[0].length;
      const first = readNumber(text, rpos);
      if (first) {
        rpos = first.end;
        const second = text[rpos] === ':' ? readNumber(text, rpos + 1) : null;
        if (second) {
          endChapter = first.value;
          endVerse = second.value;
          rpos = second.end;
          const ep = readPart(text, rpos);
          endPart = ep.part;
          rpos = ep.end;
          pos = rpos;
        } else {
          endVerse = first.value;
          const ep = readPart(text, rpos);
          endPart = ep.part;
          rpos = ep.end;
          pos = rpos;
        }
      }
    }
    const ff = readFf(text, pos);
    pos = ff.end;
    const ref = makeRef(book, chapter, startVerseNum.value, ff.ff ? chapter : endChapter, ff.ff ? verseCount(book, chapter) : endVerse, {
      startPart: startPart.part,
      endPart: endPart,
      ff: ff.ff
    });
    if (!isValidRef(ref)) return null;
    return { ref: ref, end: pos };
  }

  function parseLocationAfterBook(text, i, book) {
    const gap = text.slice(i).match(/^\s*\.?\s*/);
    if (gap && /\n/.test(gap[0])) return null;
    let pos = skipWs(text, i);
    if (text[pos] === '.') pos = skipWs(text, pos + 1);
    const first = readNumber(text, pos);
    if (!first) return null;
    const info = BOOKS[book];
    if (text[first.end] === ':') {
      const parsed = parseVerseTail(text, first.end + 1, book, first.value);
      if (!parsed) return null;
      return parsed;
    }
    if (info.singleChapter) {
      const parsed = parseVerseTail(text, pos, book, 1);
      if (!parsed) return null;
      return parsed;
    }
    // Chapter-only or chapter range: "Daniel 2", "Job 1-2"
    if (first.value < 1 || first.value > info.chapters) return null;
    let end = first.end;
    let endChapter = first.value;
    const range = text.slice(end).match(RANGE_SEP);
    if (range) {
      const second = readNumber(text, end + range[0].length);
      if (second && text[second.end] !== ':' && second.value >= first.value && second.value <= info.chapters) {
        endChapter = second.value;
        end = second.end;
      }
    }
    if (!chapterOnlyAllowed(text, end)) return null;
    const ref = makeRef(book, first.value, null, endChapter, null, {});
    if (!isValidRef(ref)) return null;
    return { ref: ref, end: end };
  }

  function parseBareChapterVerse(text, i, book) {
    if (!book) return null;
    if (i > 0 && isWordChar(text[i - 1])) return null;
    const chapter = readNumber(text, i);
    if (!chapter || text[chapter.end] !== ':') return null;
    if (looksLikeTime(text, i, chapter.end)) return null;
    const parsed = parseVerseTail(text, chapter.end + 1, book, chapter.value);
    if (!parsed) return null;
    if (looksLikeTime(text, i, parsed.end)) return null;
    return parsed;
  }

  function parseVv(text, i, book, chapter) {
    if (!book || !chapter) return null;
    const m = text.slice(i).match(/^(vv?)\.\s*/i);
    if (!m) return null;
    const parsed = parseVerseTail(text, i + m[0].length, book, chapter);
    if (!parsed) return null;
    // Support "vv. 18-19, 27-30, 47" as separate matches; first range only here.
    return { ref: parsed.ref, end: parsed.end, markerEnd: i + m[0].length };
  }

  function parseContinuation(text, i, last) {
    if (!last) return null;
    let pos = skipWs(text, i);
    const bookMatch = matchBookAt(text, pos);
    if (bookMatch) {
      const loc = parseLocationAfterBook(text, bookMatch.end, bookMatch.book);
      if (loc) return { start: pos, end: loc.end, ref: loc.ref, kind: 'book' };
    }
    const chapterVerse = parseBareChapterVerse(text, pos, last.ref.book);
    if (chapterVerse) return { start: pos, end: chapterVerse.end, ref: chapterVerse.ref, kind: 'chapter-verse' };

    // Same-chapter verse continuation: "Gal 3:14, 29" or "Phlm 1 and 9"
    if (last.ref.startVerse != null) {
      const verse = readNumber(text, pos);
      if (verse && text[verse.end] !== ':') {
        const nextBook = matchBookAt(text, pos);
        if (!nextBook) {
          const part = readPart(text, verse.end);
          let end = part.end;
          let endVerse = verse.value;
          let endPart = part.part;
          const range = text.slice(end).match(RANGE_SEP);
          if (range) {
            const second = readNumber(text, end + range[0].length);
            if (second && text[second.end] !== ':') {
              endVerse = second.value;
              const ep = readPart(text, second.end);
              endPart = ep.part;
              end = ep.end;
            }
          }
          const after = text.slice(end);
          const okAfter = /^\s*$/.test(after) || /^\s*[.,;:!?)\]'"”’]/.test(after) || /^\s+(?:and|or)\b/i.test(after);
          if (okAfter) {
            const ref = makeRef(last.ref.book, last.ref.endChapter || last.ref.startChapter, verse.value, last.ref.endChapter || last.ref.startChapter, endVerse, {
              startPart: part.part,
              endPart: endPart
            });
            if (isValidRef(ref)) return { start: pos, end: end, ref: ref, kind: 'verse' };
          }
        }
      }
    }

    // Chapter continuation: "Daniel 7 and 10"
    if (last.ref.chapterOnly || last.ref.startVerse == null) {
      const chapter = readNumber(text, pos);
      if (chapter && text[chapter.end] !== ':' && chapterOnlyAllowed(text, chapter.end)) {
        const ref = makeRef(last.ref.book, chapter.value, null, chapter.value, null, {});
        if (isValidRef(ref)) return { start: pos, end: chapter.end, ref: ref, kind: 'chapter' };
      }
    }
    return null;
  }

  function findScriptureRefs(text, options) {
    options = options || {};
    const source = String(text || '');
    const context = parsePassageContext(options.passage || '');
    const defaultBook = options.book || context.book;
    const defaultChapter = options.chapter || context.chapter;
    const matches = [];
    let i = 0;
    let last = null;
    let expectContinuation = false;
    let vvChapter = options.vvChapter || defaultChapter;
    let vvBook = options.vvBook || defaultBook;
    let contextFrom = 0;

    while (i < source.length) {
      if (crossedBlock(source, contextFrom, i)) {
        vvBook = defaultBook;
        vvChapter = defaultChapter;
        contextFrom = i;
      }

      if (expectContinuation) {
        const cont = parseContinuation(source, i, last);
        if (cont) {
          matches.push({
            start: cont.start,
            end: cont.end,
            text: source.slice(cont.start, cont.end),
            ref: cont.ref
          });
          last = matches[matches.length - 1];
          vvBook = cont.ref.book;
          vvChapter = cont.ref.endChapter || cont.ref.startChapter;
          contextFrom = cont.end;
          i = cont.end;
          expectContinuation = false;
          continue;
        }
        expectContinuation = false;
      }

      if (precededByNoncanonical(source, i) && /\d/.test(source[i] || '')) {
        const skip = parseBareChapterVerse(source, i, defaultBook || 'Psalms') ||
          (readNumber(source, i) ? { end: readNumber(source, i).end } : null);
        if (skip) {
          i = skip.end;
          continue;
        }
      }

      const bookMatch = matchBookAt(source, i);
      if (bookMatch) {
        const loc = parseLocationAfterBook(source, bookMatch.end, bookMatch.book);
        if (loc) {
          matches.push({
            start: i,
            end: loc.end,
            text: source.slice(i, loc.end),
            ref: loc.ref
          });
          last = matches[matches.length - 1];
          vvBook = loc.ref.book;
          vvChapter = loc.ref.endChapter || loc.ref.startChapter;
          contextFrom = loc.end;
          i = loc.end;
          continue;
        }
      }

      const attached = options.skipVv ? null : attachedVvContext(source, i, options);
      const vvBookNow = attached ? attached.book : defaultBook;
      const vvChapterNow = attached ? attached.chapter : defaultChapter;
      const vv = options.skipVv ? null : parseVv(source, i, vvBookNow, vvChapterNow);
      if (vv && !attached && vvOverlapsOtherCitation(source, i, vv.ref, defaultBook, defaultChapter, options)) {
        i = vv.end;
        continue;
      }
      if (vv) {
        matches.push({
          start: i,
          end: vv.end,
          text: source.slice(i, vv.end),
          ref: vv.ref
        });
        last = matches[matches.length - 1];
        contextFrom = vv.end;
        i = vv.end;
        // Continue a vv. list: "vv. 18-19, 27-30, 47"
        while (true) {
          const sep = source.slice(i).match(/^\s*,\s*/);
          if (!sep) break;
          const next = parseVerseTail(source, i + sep[0].length, vv.ref.book, vv.ref.startChapter);
          if (!next) break;
          i += sep[0].length;
          matches.push({
            start: i,
            end: next.end,
            text: source.slice(i, next.end),
            ref: next.ref
          });
          last = matches[matches.length - 1];
          i = next.end;
        }
        continue;
      }

      if (options.allowBare !== false) {
        const bare = parseBareChapterVerse(source, i, defaultBook);
        if (bare) {
          if (precedingCitationLike(source, i) || precededByNoncanonical(source, i) ||
              trailingAlternateNumberingLabel(source, i, bare.end)) {
            i = bare.end;
            continue;
          }
          matches.push({
            start: i,
            end: bare.end,
            text: source.slice(i, bare.end),
            ref: bare.ref
          });
          last = matches[matches.length - 1];
          vvBook = bare.ref.book;
          vvChapter = bare.ref.endChapter || bare.ref.startChapter;
          contextFrom = bare.end;
          i = bare.end;
          continue;
        }
      }

      // Detect list punctuation after a successful match.
      if (last && i === last.end) {
        const sep = source.slice(i).match(LIST_SEPARATOR);
        if (sep) {
          expectContinuation = true;
          i += sep[0].length;
          continue;
        }
      } else if (last) {
        const between = source.slice(last.end, i + 1);
        if (/^[\s]*$/.test(source.slice(last.end, i)) && /[;,]/.test(source[i] || '')) {
          // handled below
        }
      }

      i++;
      if (last && i > last.end) {
        const gap = source.slice(last.end, i);
        if (LIST_SEPARATOR.test(gap) && gap.replace(LIST_SEPARATOR, '') === '') {
          expectContinuation = true;
        } else if (gap.replace(/\s+/g, '').length) {
          expectContinuation = false;
        }
      }
    }

    return matches;
  }

  function escapeAttr(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function linkText(text, options) {
    const matches = findScriptureRefs(text, options);
    if (!matches.length) return { html: text, last: null };
    let out = '';
    let cursor = 0;
    matches.forEach(function (match) {
      out += text.slice(cursor, match.start);
      const apiRef = match.ref.apiRef;
      out += '<a href="#" class="scripture-link" data-ref="' + escapeAttr(apiRef) +
        '" data-normalized="' + escapeAttr(match.ref.normalized) +
        '" title="' + escapeAttr(match.ref.normalized) + '">' +
        text.slice(match.start, match.end) + '</a>';
      cursor = match.end;
    });
    out += text.slice(cursor);
    return { html: out, last: matches[matches.length - 1] };
  }

  function linkScriptureInHtml(html, options) {
    options = options || {};
    const source = String(html || '');
    const parts = source.split(/(<[^>]+>)/);
    const skipTags = { code: true, pre: true, a: true, script: true, style: true, textarea: true };
    const blockTags = { p: true, li: true, h1: true, h2: true, h3: true, h4: true, h5: true, h6: true, blockquote: true, div: true, section: true, article: true, tr: true, ul: true, ol: true, table: true, br: true, hr: true };
    const passageContext = parsePassageContext(options.passage || '');
    let skipDepth = 0;
    let blockPrefix = '';
    return parts.map(function (part) {
      if (!part) return part;
      if (part[0] === '<') {
        const close = part.match(/^<\/\s*([A-Za-z0-9]+)/);
        const open = part.match(/^<\s*([A-Za-z0-9]+)/);
        const tag = ((close && close[1]) || (open && open[1]) || '').toLowerCase();
        if (close && skipTags[tag]) skipDepth = Math.max(0, skipDepth - 1);
        else if (open && skipTags[tag] && !/\/>$/.test(part) && part[1] !== '/') skipDepth++;
        if (blockTags[tag]) blockPrefix = '';
        return part;
      }
      if (skipDepth) return part;
      const linked = linkText(part, {
        passage: options.passage,
        book: options.book,
        chapter: options.chapter,
        allowBare: options.allowBare,
        prefix: blockPrefix
      });
      blockPrefix += part;
      return linked.html;
    }).join('');
  }

  function kjvRequestChunks(apiRef) {
    const found = findScriptureRefs(String(apiRef || ''), { allowBare: false });
    if (!found.length) return [apiRef];
    const ref = found[0].ref;
    if (ref.startVerse == null && (!ref.endChapter || ref.endChapter === ref.startChapter)) {
      return [ref.book + ' ' + ref.startChapter];
    }
    const startChapter = ref.startChapter;
    const endChapter = ref.endChapter || ref.startChapter;
    if (endChapter - startChapter <= 1) return [formatApiRef(ref)];
    const chunks = [];
    for (let ch = startChapter; ch <= endChapter; ch++) {
      const startVerse = ch === startChapter ? (ref.startVerse || 1) : 1;
      const endVerse = ch === endChapter ? (ref.endVerse || verseCount(ref.book, ch)) : verseCount(ref.book, ch);
      if (startVerse === 1 && endVerse === verseCount(ref.book, ch) && ch !== startChapter && ch !== endChapter) {
        chunks.push(ref.book + ' ' + ch);
      } else if (startVerse === endVerse) {
        chunks.push(ref.book + ' ' + ch + ':' + startVerse);
      } else {
        chunks.push(ref.book + ' ' + ch + ':' + startVerse + '-' + endVerse);
      }
    }
    return chunks;
  }

  return {
    BOOKS: BOOKS,
    BOOK_ORDER: BOOK_ORDER,
    resolveBook: resolveBook,
    parsePassageContext: parsePassageContext,
    findScriptureRefs: findScriptureRefs,
    formatNormalizedRef: formatNormalizedRef,
    formatApiRef: formatApiRef,
    isValidRef: isValidRef,
    verseCount: verseCount,
    chapterCount: chapterCount,
    linkScriptureInHtml: linkScriptureInHtml,
    kjvRequestChunks: kjvRequestChunks
  };
});
