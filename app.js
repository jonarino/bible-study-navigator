(function () {
  'use strict';

  let notes = [];
  let currentNote = null;
  let currentSeries = null;
  let currentQuery = '';
  let citationIndex = null;
  let graphFilters = { query: '', book: '', sharedOnly: false };
  let currentVersion = localStorage.getItem('bibleVersion') || 'kjv';
  let currentView = 'study';
  let applyingRoute = false;
  const versePanel = document.getElementById('verse-panel');
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('overlay');
  const pinnedContainer = document.getElementById('pinned-verses');
  const versionSelect = document.getElementById('version-select');
  const PIN_KEY = 'pinnedVerses';

  versionSelect.value = currentVersion;
  versionSelect.onchange = function () {
    currentVersion = versionSelect.value;
    localStorage.setItem('bibleVersion', currentVersion);
  };

  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function scrollBehavior() {
    return prefersReducedMotion() ? 'auto' : 'smooth';
  }

  function isNarrow() {
    return window.innerWidth <= 860;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function highlightHtml(text, query) {
    const source = String(text || '');
    const q = String(query || '').trim();
    if (!q) return escapeHtml(source);
    const lower = source.toLowerCase();
    const needle = q.toLowerCase();
    let out = '';
    let i = 0;
    while (i < source.length) {
      const at = lower.indexOf(needle, i);
      if (at < 0) {
        out += escapeHtml(source.slice(i));
        break;
      }
      out += escapeHtml(source.slice(i, at));
      out += '<mark>' + escapeHtml(source.slice(at, at + q.length)) + '</mark>';
      i = at + q.length;
    }
    return out;
  }

  function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso;
    const months = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
    return months[d.getMonth()] + ' ' + d.getDate();
  }

  function formatDateLong(iso) {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso;
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[d.getDay()] + ', ' + formatDate(iso);
  }

  function getAddenda(note) {
    if (!note || !Array.isArray(note.addenda)) return [];
    return note.addenda.filter(function (a) { return a && typeof a === 'object'; });
  }

  function addendaCountLabel(count, capitalized) {
    const word = count === 1 ? 'addendum' : 'addenda';
    return count + ' ' + (capitalized ? word.charAt(0).toUpperCase() + word.slice(1) : word);
  }

  function getSeriesKey(note) {
    return StudySeries.getSeriesName(note);
  }

  function visibleNotes() {
    return StudySeries.filterNotes(notes, {
      query: currentQuery,
      series: currentQuery ? '' : (currentSeries || '')
    });
  }

  function studyHash(id, addendumId) {
    let hash = '#/study/' + encodeURIComponent(id);
    if (addendumId) hash += '/addenda/' + encodeURIComponent(addendumId);
    return hash;
  }

  function parseRoute() {
    const raw = (location.hash || '').replace(/^#/, '');
    if (!raw || raw === '/') return { view: 'home' };
    if (raw.indexOf('/cross-refs') === 0) return { view: 'crossrefs' };
    const match = raw.match(/^\/study\/([^/]+)(?:\/addenda\/([^/]+))?/);
    if (!match) return { view: 'home' };
    return {
      view: 'study',
      id: decodeURIComponent(match[1]),
      addendumId: match[2] ? decodeURIComponent(match[2]) : ''
    };
  }

  function setRoute(hash, replace) {
    if (location.hash === hash) return;
    applyingRoute = true;
    if (replace) history.replaceState(null, '', hash);
    else history.pushState(null, '', hash);
    applyingRoute = false;
  }

  function renderMarkdown(md) {
    if (!md) return '';
    return typeof marked.parse === 'function' ? marked.parse(String(md)) : marked(String(md));
  }

  function wrapTables(root) {
    if (!root) return;
    root.querySelectorAll('table').forEach(function (table) {
      if (table.parentElement && table.parentElement.classList.contains('table-scroll')) return;
      const wrap = document.createElement('div');
      wrap.className = 'table-scroll';
      wrap.tabIndex = 0;
      wrap.setAttribute('role', 'region');
      wrap.setAttribute('aria-label', 'Study table');
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    });
  }

  function hideDuplicateTitle(root, title) {
    if (!root || !title) return;
    const first = root.querySelector('h1');
    if (!first) return;
    const a = (first.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const b = String(title).replace(/\s+/g, ' ').trim().toLowerCase();
    if (a && (a === b || b.indexOf(a) === 0 || a.indexOf(b) === 0)) first.remove();
  }

  async function loadNotes() {
    const res = await fetch('notes.json');
    notes = StudySeries.sortNotes(await res.json());
    citationIndex = window.CitationIndex ? CitationIndex.buildCitationIndex(notes) : null;
    renderSeriesNav();
    renderNoteList(visibleNotes());
    restorePinnedVerses();
    applyRoute(true);
  }

  function renderSeriesNav() {
    const nav = document.getElementById('series-nav');
    if (!nav) return;
    const series = StudySeries.listSeries(notes);
    const total = notes.length;
    let html = '<button type="button" class="series-chip' + (!currentSeries ? ' active' : '') +
      '" data-series="">All <span class="count">' + total + '</span></button>';
    series.forEach(function (item) {
      html += '<button type="button" class="series-chip' + (currentSeries === item.name ? ' active' : '') +
        '" data-series="' + escapeHtml(item.name) + '">' + escapeHtml(item.name) +
        ' <span class="count">' + item.count + '</span></button>';
    });
    nav.innerHTML = html;
    nav.querySelectorAll('.series-chip').forEach(function (btn) {
      btn.addEventListener('click', function () { selectSeries(btn.dataset.series || ''); });
    });
  }

  function selectSeries(name) {
    currentSeries = name || null;
    renderSeriesNav();
    const list = visibleNotes();
    renderNoteList(list);
    if (!currentQuery && currentSeries && currentNote && getSeriesKey(currentNote) !== currentSeries) {
      const next = list[0];
      if (next) selectNote(next);
    }
  }

  function renderNoteList(list) {
    const container = document.getElementById('note-list');
    container.innerHTML = '';
    const groups = StudySeries.groupNotes(list);
    if (!groups.length) {
      container.innerHTML = '<p class="empty-state">No studies match this search.</p>';
      return;
    }
    groups.forEach(function (group) {
      const block = document.createElement('section');
      block.className = 'series-block';
      if (!currentSeries || currentQuery) {
        const heading = document.createElement('h2');
        heading.className = 'series-heading';
        heading.textContent = group.name;
        block.appendChild(heading);
      }
      const passageGroups = StudySeries.groupNotesByPassage(group.notes);
      passageGroups.forEach(function (passageGroup) {
        const details = document.createElement('details');
        details.className = 'passage-group';
        details.open = true;
        const summary = document.createElement('summary');
        summary.textContent = passageGroup.passage;
        details.appendChild(summary);
        passageGroup.notes.forEach(function (note) {
          details.appendChild(renderNoteButton(note));
        });
        block.appendChild(details);
      });
      container.appendChild(block);
    });
  }

  function renderNoteButton(note) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'note-item' + (currentNote && currentNote.id === note.id ? ' active' : '');
    btn.setAttribute('aria-current', currentNote && currentNote.id === note.id ? 'page' : 'false');
    const addenda = getAddenda(note);
    const badge = addenda.length ? '<span class="addenda-badge">' + addendaCountLabel(addenda.length, false) + '</span>' : '';
    const focus = StudySeries.studyFocusLabel(note);
    let html = '<span class="focus">' + highlightHtml(focus, currentQuery) + badge + '</span>' +
      '<span class="meta">' + escapeHtml(formatDate(note.date)) + '</span>';
    if (currentQuery) {
      const snippet = StudySeries.searchSnippet(note, currentQuery, 64);
      if (snippet) html += '<span class="snippet">' + highlightHtml(snippet, currentQuery) + '</span>';
    }
    btn.innerHTML = html;
    btn.title = note.title;
    btn.onclick = function () {
      selectNote(note);
      if (isNarrow()) closeSidebar();
    };
    return btn;
  }

  function studyMetaHtml(note) {
    const bits = [];
    if (note.passage) bits.push(escapeHtml(note.passage));
    if (note.date) bits.push(escapeHtml(formatDateLong(note.date)));
    if (note.source) bits.push(escapeHtml(note.source));
    else bits.push(escapeHtml(getSeriesKey(note)));
    if (!bits.length) return '';
    return '<p class="study-meta">' + bits.join(' · ') + '</p>';
  }

  function studyListLabel(note, addendumTitle) {
    const label = StudySeries.studyListLabel(note);
    return addendumTitle ? label + ' · ' + addendumTitle : label;
  }

  function noteById(id) {
    return notes.find(function (note) { return note.id === id; }) || null;
  }

  function hideDuplicateDateLine(root, note) {
    if (!root || !note || !note.date) return;
    const first = root.firstElementChild;
    if (!first || first.tagName !== 'P') return;
    const text = (first.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text || text.length > 90) return;
    const year = String(note.date).slice(0, 4);
    const month = formatDate(note.date).split(' ')[0].replace('.', '');
    const looksDated = text.indexOf(year) !== -1 || new RegExp('\\b' + month, 'i').test(text);
    const emphasized = first.querySelector('em, i');
    if (looksDated && (emphasized || /study|day/i.test(text))) first.remove();
  }

  function assignHeadingIds(root) {
    if (!root) return [];
    const used = {};
    const headings = [];
    root.querySelectorAll('h2, h3').forEach(function (heading) {
      const text = (heading.textContent || '').trim();
      if (!text) return;
      const id = StudySeries.slugifyHeading(text, used);
      heading.id = id;
      headings.push({
        level: heading.tagName === 'H3' ? 3 : 2,
        text: text,
        id: id
      });
    });
    return headings;
  }

  function tocListHtml(headings) {
    const tree = StudySeries.nestHeadings(headings);
    let html = '<ol>';
    tree.forEach(function (item) {
      html += '<li class="toc-h2"><a href="#' + escapeHtml(item.id) + '">' + escapeHtml(item.text) + '</a>';
      if (item.children && item.children.length) {
        html += '<ul>';
        item.children.forEach(function (child) {
          html += '<li class="toc-h3"><a href="#' + escapeHtml(child.id) + '">' + escapeHtml(child.text) + '</a></li>';
        });
        html += '</ul>';
      }
      html += '</li>';
    });
    html += '</ol>';
    return html;
  }

  function renderStudyToc(headings) {
    if (!headings || headings.length < 2) return { inline: '', rail: '' };
    const list = tocListHtml(headings);
    return {
      inline: '<details class="study-toc study-toc-inline"><summary>In this study</summary>' + list + '</details>',
      rail: '<aside class="study-toc-rail" aria-label="In this study"><p class="toc-rail-label">In this study</p>' + list + '</aside>'
    };
  }

  function wireStudyToc() {
    document.querySelectorAll('.study-toc a').forEach(function (link) {
      link.addEventListener('click', function (event) {
        const id = (link.getAttribute('href') || '').replace(/^#/, '');
        const target = id ? document.getElementById(id) : null;
        if (!target) return;
        event.preventDefault();
        target.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      });
    });
  }

  function neighborButtons(note) {
    const series = getSeriesKey(note);
    const prev = StudySeries.adjacentStudy(notes, note.id, series, -1);
    const next = StudySeries.adjacentStudy(notes, note.id, series, 1);
    return { prev: prev, next: next };
  }

  function renderStudyNav(note) {
    const pair = neighborButtons(note);
    let html = '<nav class="study-nav" aria-label="Studies in this series">';
    html += '<button type="button" class="prev"' + (pair.prev ? '' : ' disabled') +
      (pair.prev ? ' data-study-id="' + escapeHtml(pair.prev.id) + '"' : '') + '>' +
      '<span class="dir">Previous</span><span class="label">' +
      escapeHtml(pair.prev ? studyListLabel(pair.prev) : 'Start of series') +
      '</span></button>';
    html += '<button type="button" class="next"' + (pair.next ? '' : ' disabled') +
      (pair.next ? ' data-study-id="' + escapeHtml(pair.next.id) + '"' : '') + '>' +
      '<span class="dir">Next</span><span class="label">' +
      escapeHtml(pair.next ? studyListLabel(pair.next) : 'Latest study') +
      '</span></button></nav>';
    return html;
  }

  function wireStudyNav(root) {
    if (!root) return;
    root.querySelectorAll('.study-nav button[data-study-id]').forEach(function (btn) {
      btn.addEventListener('click', function () { selectById(btn.dataset.studyId, ''); });
    });
  }

  function updateToolbarNav(note) {
    const prevBtn = document.getElementById('prev-study');
    const nextBtn = document.getElementById('next-study');
    if (!note) {
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      return;
    }
    const pair = neighborButtons(note);
    prevBtn.disabled = !pair.prev;
    nextBtn.disabled = !pair.next;
    prevBtn.onclick = function () { if (pair.prev) selectNote(pair.prev); };
    nextBtn.onclick = function () { if (pair.next) selectNote(pair.next); };
  }

  function selectNote(note, options) {
    options = options || {};
    currentView = 'study';
    currentNote = note;
    document.title = note.title + ' · Bible Study Navigator';
    const addenda = getAddenda(note);
    const html = '<div class="study-layout"><article class="study-shell">' +
      '<h1 class="study-title">' + escapeHtml(note.title) + '</h1>' +
      studyMetaHtml(note) +
      renderAddendaJump(addenda) +
      '<div class="study-body">' + renderMarkdown(note.content) + '</div>' +
      renderStudyNav(note) +
      renderAddendaSection(addenda) +
      renderRelatedStudies(note) +
      '</article></div>';
    document.getElementById('content').innerHTML = html;
    const studyBody = document.querySelector('#content .study-body');
    hideDuplicateTitle(studyBody, note.title);
    hideDuplicateDateLine(studyBody, note);
    wrapTables(studyBody);
    linkScriptureRefs(note);
    const headings = assignHeadingIds(studyBody);
    const toc = renderStudyToc(headings);
    const metaEl = document.querySelector('.study-meta') || document.querySelector('.study-title');
    if (toc.inline && metaEl) metaEl.insertAdjacentHTML('afterend', toc.inline);
    const layout = document.querySelector('.study-layout');
    if (toc.rail && layout) layout.insertAdjacentHTML('beforeend', toc.rail);
    wireAddendaJump();
    wireStudyToc();
    wireStudyNav(document.getElementById('content'));
    wireStudyLinks(document.getElementById('content'));
    document.getElementById('content').scrollTop = 0;
    updateToolbarNav(note);
    renderSeriesNav();
    renderNoteList(visibleNotes());
    if (!options.silent) setRoute(studyHash(note.id, options.addendumId || ''), !!options.replace);
    if (options.addendumId) focusAddendum(options.addendumId);
  }

  function renderAddendaJump(addenda) {
    if (!addenda.length) return '';
    return '<div class="study-addenda-jump"><button type="button" class="addenda-jump" id="addenda-jump">' +
      addendaCountLabel(addenda.length, true) + '</button></div>';
  }

  function renderAddendaSection(addenda) {
    if (!addenda.length) return '';
    const heading = addenda.length === 1 ? 'Addendum' : 'Addenda';
    let html = '<section class="study-addenda" id="study-addenda" aria-labelledby="study-addenda-heading">';
    html += '<div class="study-addenda-heading"><h2 id="study-addenda-heading">' + heading + '</h2></div>';
    addenda.forEach(function (a, i) {
      const anchor = 'addendum-' + String(a.id || (i + 1)).replace(/[^A-Za-z0-9_-]/g, '-');
      html += '<article class="addendum" id="' + escapeHtml(anchor) + '">';
      html += '<div class="addendum-kicker">' + (addenda.length > 1 ? 'Addendum ' + (i + 1) + ' of ' + addenda.length : 'Addendum') + '</div>';
      html += '<h3 class="addendum-title">' + escapeHtml(a.title || 'Untitled addendum') + '</h3>';
      const meta = [];
      if (a.date) meta.push('<span class="addendum-date">' + escapeHtml(formatDateLong(a.date)) + '</span>');
      if (a.passage) meta.push('<span class="addendum-passage">' + escapeHtml(a.passage) + '</span>');
      if (meta.length) html += '<div class="addendum-meta">' + meta.join(' · ') + '</div>';
      if (a.question) {
        html += '<blockquote class="addendum-question"><span class="addendum-question-label">Question</span>' +
          escapeHtml(a.question) + '</blockquote>';
      }
      html += '<div class="addendum-body">' + renderMarkdown(a.content) + '</div>';
      html += '</article>';
    });
    html += '</section>';
    return html;
  }

  function wireAddendaJump() {
    const jump = document.getElementById('addenda-jump');
    const target = document.getElementById('study-addenda');
    if (!jump || !target) return;
    jump.onclick = function () {
      target.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    };
  }

  function focusAddendum(addendumId) {
    const anchor = 'addendum-' + String(addendumId).replace(/[^A-Za-z0-9_-]/g, '-');
    const target = document.getElementById(anchor);
    if (!target) return;
    target.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }

  function linkHtmlChunk(html, passage) {
    return ScriptureRefs.linkScriptureInHtml(html, { passage: passage || '' });
  }

  function linkScriptureRefs(note) {
    const content = document.getElementById('content');
    const studyPassage = (note && note.passage) || (currentNote && currentNote.passage) || '';
    const studyBody = content.querySelector('.study-body');
    if (studyBody) studyBody.innerHTML = linkHtmlChunk(studyBody.innerHTML, studyPassage);

    const addenda = getAddenda(note || currentNote);
    content.querySelectorAll('.addendum').forEach(function (article, i) {
      const addendum = addenda[i] || {};
      const passage = addendum.passage || studyPassage;
      const body = article.querySelector('.addendum-body');
      if (body) {
        body.innerHTML = linkHtmlChunk(body.innerHTML, passage);
        wrapTables(body);
      }
      const passageEl = article.querySelector('.addendum-passage');
      if (passageEl) passageEl.innerHTML = linkHtmlChunk(passageEl.innerHTML, passage);
    });

    content.querySelectorAll('.scripture-link').forEach(function (el) {
      const open = function (event) {
        event.preventDefault();
        loadVerse(el.dataset.ref);
      };
      el.addEventListener('click', open);
      el.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') open(event);
      });
    });
  }

  function readPins() {
    try {
      const raw = JSON.parse(localStorage.getItem(PIN_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter(function (item) { return item && item.ref; }) : [];
    } catch (e) {
      return [];
    }
  }

  function writePins(pins) {
    localStorage.setItem(PIN_KEY, JSON.stringify(pins));
  }

  function rememberPin(ref, version) {
    const pins = readPins().filter(function (item) { return !(item.ref === ref && item.version === version); });
    pins.unshift({ ref: ref, version: version });
    writePins(pins.slice(0, 12));
  }

  function forgetPin(ref, version) {
    writePins(readPins().filter(function (item) { return !(item.ref === ref && item.version === version); }));
  }

  function restorePinnedVerses() {
    readPins().forEach(function (item) {
      loadVerse(item.ref, { pin: true, version: item.version || currentVersion, silentPanel: true });
    });
  }

  function syncChrome() {
    const panelOpen = versePanel.classList.contains('open');
    const collapseSidebar = !isNarrow() && panelOpen && window.innerWidth < 1680;
    document.body.classList.toggle('verses-open', panelOpen);
    document.body.classList.toggle('sidebar-collapsed', collapseSidebar);
    if (collapseSidebar) closeSidebar();
  }

  function openVersePanel() {
    versePanel.hidden = false;
    versePanel.classList.add('open');
    document.getElementById('toggle-verses').setAttribute('aria-pressed', 'true');
    if (isNarrow()) overlay.classList.add('visible');
    overlay.hidden = !overlay.classList.contains('visible');
    syncChrome();
  }

  async function fetchVerseText(ref, version) {
    const versionLabel = version === 'net' ? 'NET' : 'KJV';
    if (version === 'net') {
      const url = 'https://labs.bible.org/api/?passage=' + encodeURIComponent(ref) + '&type=json';
      const res = await fetch(url);
      if (!res.ok) throw new Error('bad ref');
      const json = await res.json();
      if (!Array.isArray(json) || json.length === 0) throw new Error('empty');
      const reference = json[0].bookname + ' ' + json[0].chapter + ':' + json[0].verse +
        (json.length > 1
          ? '-' + (json[json.length - 1].chapter !== json[0].chapter ? json[json.length - 1].chapter + ':' : '') + json[json.length - 1].verse
          : '');
      const text = json.map(function (v) { return '<strong>' + escapeHtml(v.verse) + '</strong> ' + v.text; }).join('<br>');
      return { reference: reference, text: text, versionLabel: versionLabel };
    }
    const chunks = (window.ScriptureRefs && ScriptureRefs.kjvRequestChunks)
      ? ScriptureRefs.kjvRequestChunks(ref)
      : [ref];
    const verses = [];
    for (let i = 0; i < chunks.length; i++) {
      const clean = chunks[i].replace(/\s+/g, '+').replace(/[\u2013\u2014]/g, '-');
      const res = await fetch('https://bible-api.com/' + clean + '?translation=kjv');
      if (!res.ok) throw new Error('bad ref');
      const data = await res.json();
      if (data.verses && data.verses.length) verses.push.apply(verses, data.verses);
      else if (data.text) verses.push({ verse: '', text: data.text });
    }
    if (!verses.length) throw new Error('empty');
    let text;
    if (verses.length > 1) {
      text = verses.map(function (v) { return '<strong>' + escapeHtml(v.verse) + '</strong> ' + escapeHtml(v.text); }).join('<br>');
    } else {
      text = escapeHtml(verses[0].text || '').replace(/\n/g, '<br>');
    }
    return { reference: ref, text: text, versionLabel: versionLabel };
  }

  async function loadVerse(ref, options) {
    options = options || {};
    const version = options.version || currentVersion;
    if (!options.silentPanel) openVersePanel();

    const div = document.createElement('div');
    div.className = 'verse-card' + (options.pin ? ' pinned' : '');
    div.dataset.ref = ref;
    div.dataset.version = version;
    div.innerHTML = '<div class="ref">' + escapeHtml(ref) + '</div><p class="muted">Loading passage…</p>';
    pinnedContainer.prepend(div);

    try {
      const result = await fetchVerseText(ref, version);
      div.innerHTML = '<div class="ref">' + escapeHtml(result.reference) + ' (' + result.versionLabel + ')</div>' +
        '<div class="verse-text">' + result.text + '</div>' +
        '<div class="verse-actions">' +
        '<button type="button" class="pin-btn"' + (options.pin ? ' disabled' : '') + '>' + (options.pin ? 'Pinned' : 'Pin') + '</button>' +
        '<button type="button" class="remove-btn">Remove</button></div>';
      div.querySelector('.pin-btn').onclick = function () {
        div.classList.add('pinned');
        div.querySelector('.pin-btn').textContent = 'Pinned';
        div.querySelector('.pin-btn').disabled = true;
        rememberPin(ref, version);
      };
      div.querySelector('.remove-btn').onclick = function () {
        forgetPin(ref, version);
        div.remove();
      };
      if (options.pin) rememberPin(ref, version);
      attachVerseExtras(div, ref);
    } catch (e) {
      div.innerHTML = '<p class="verse-error">Could not load “' + escapeHtml(ref) + '” in ' +
        (version === 'net' ? 'NET' : 'KJV') + '. Check the reference, or try the other translation.</p>' +
        '<div class="verse-actions"><button type="button" class="retry-btn">Try again</button>' +
        '<button type="button" class="remove-btn">Remove</button></div>';
      div.querySelector('.retry-btn').onclick = function () {
        div.remove();
        loadVerse(ref, options);
      };
      div.querySelector('.remove-btn').onclick = function () { div.remove(); };
      attachVerseExtras(div, ref);
    }
  }

  function clearUnpinnedVerses() {
    pinnedContainer.querySelectorAll('.verse-card:not(.pinned)').forEach(function (el) { el.remove(); });
  }

  function sourceLink(source) {
    const addendum = source.kind === 'addendum' ? source.addendumId : '';
    const note = noteById(source.studyId);
    const label = source.kind === 'addendum'
      ? studyListLabel(note, source.addendumTitle)
      : studyListLabel(note || { title: source.studyTitle, passage: '' });
    return '<a href="' + studyHash(source.studyId, addendum) + '" class="study-link" data-study-id="' + escapeHtml(source.studyId) +
      '" data-addendum-id="' + escapeHtml(addendum) + '">' + escapeHtml(label) + '</a>';
  }

  function renderRelatedStudies(note) {
    if (!citationIndex || !note) return '';
    const related = CitationIndex.relatedStudies(citationIndex, note.id, 5);
    if (!related.length) return '';
    let html = '<section class="related-studies" aria-labelledby="related-studies-heading">';
    html += '<h2 id="related-studies-heading">Related studies</h2>';
    html += '<p>Other studies that share distinctive citations with this one.</p><ul>';
    related.forEach(function (item) {
      html += '<li><a href="' + studyHash(item.studyId) + '" class="study-link" data-study-id="' + escapeHtml(item.studyId) + '">' +
        escapeHtml(studyListLabel(noteById(item.studyId) || { title: item.title })) + '</a>';
      if (item.shared.length) {
        html += '<span class="related-shared">Shared: ' +
          item.shared.map(function (s) { return escapeHtml(s.label); }).join(', ') + '</span>';
      }
      html += '</li>';
    });
    html += '</ul></section>';
    return html;
  }

  function citingStudiesHtml(refText, excludeStudyId) {
    if (!citationIndex) return '<p class="muted">Study citations are not available yet.</p>';
    const groups = CitationIndex.studiesCitingRef(citationIndex, refText, { excludeStudyId: excludeStudyId || null });
    if (!groups.length) {
      return '<p class="muted">' + (excludeStudyId
        ? 'No other studies cite this passage or an overlapping range.'
        : 'No studies cite this passage or an overlapping range.') + '</p>';
    }
    const visible = groups.slice(0, 4);
    const hidden = groups.slice(4);
    let html = '<ul class="citing-list">';
    function renderGroup(group) {
      const note = noteById(group.studyId);
      let item = '<li><a href="' + studyHash(group.studyId) + '" class="study-link" data-study-id="' + escapeHtml(group.studyId) + '">' +
        escapeHtml(studyListLabel(note || { title: group.studyTitle })) + '</a>';
      if (group.addenda.length) {
        item += '<ul>';
        group.addenda.forEach(function (addendum) {
          item += '<li><a href="' + studyHash(group.studyId, addendum.addendumId) + '" class="study-link" data-study-id="' + escapeHtml(group.studyId) +
            '" data-addendum-id="' + escapeHtml(addendum.addendumId) + '">' +
            escapeHtml(addendum.addendumTitle) + '</a></li>';
        });
        item += '</ul>';
      }
      item += '</li>';
      return item;
    }
    visible.forEach(function (group) { html += renderGroup(group); });
    html += '</ul>';
    if (hidden.length) {
      html += '<details><summary class="show-more">Show ' + hidden.length + ' more studies</summary><ul>';
      hidden.forEach(function (group) { html += renderGroup(group); });
      html += '</ul></details>';
    }
    return html;
  }

  function openBibleAttribution(meta) {
    const source = (meta && meta.sourceUrl) || 'https://www.openbible.info/labs/cross-references/';
    const license = (meta && meta.licenseUrl) || 'https://creativecommons.org/licenses/by/4.0/';
    return '<p class="openbible-attr">Cross references from <a href="' + source +
      '" target="_blank" rel="noopener noreferrer">OpenBible.info</a>, used under <a href="' + license +
      '" target="_blank" rel="noopener noreferrer">CC BY</a>. Adapted: top-ranked links only.</p>';
  }

  function attachVerseExtras(card, refText) {
    const citing = document.createElement('div');
    citing.className = 'verse-related';
    const exclude = document.getElementById('graph-view') ? null : (currentNote && currentNote.id);
    citing.innerHTML = '<h4>Cited in studies</h4>' + citingStudiesHtml(refText, exclude);
    card.appendChild(citing);
    wireStudyLinks(citing);

    const openbible = document.createElement('div');
    openbible.className = 'verse-related openbible-block';
    openbible.innerHTML = '<h4>OpenBible cross references</h4><p class="muted">Loading ranked cross references…</p>';
    card.appendChild(openbible);

    if (!window.OpenBibleXrefs) {
      openbible.innerHTML = '<h4>OpenBible cross references</h4><p class="muted">Cross-reference data is unavailable. The verse text above is still usable.</p>';
      return;
    }

    OpenBibleXrefs.lookup(refText, { limit: 8 }).then(function (result) {
      if (!card.isConnected) return;
      if (!result.ok) {
        openbible.innerHTML = '<h4>OpenBible cross references</h4><p class="muted">Could not load OpenBible cross references. The verse text above is still usable.</p>' +
          openBibleAttribution(result.meta);
        return;
      }
      let html = '<h4>OpenBible cross references</h4>';
      if (result.ranged) html += '<p class="muted">Ranked across the verses in this range.</p>';
      if (!result.items.length) {
        html += '<p class="muted">No ranked cross references for this passage.</p>';
      } else {
        html += '<ul>';
        result.items.forEach(function (item) {
          html += '<li><button type="button" class="openbible-ref" data-ref="' + escapeHtml(item.apiRef) + '">' +
            escapeHtml(item.label) + '</button></li>';
        });
        html += '</ul>';
      }
      html += openBibleAttribution(result.meta);
      openbible.innerHTML = html;
      openbible.querySelectorAll('.openbible-ref').forEach(function (btn) {
        btn.addEventListener('click', function () { loadVerse(btn.dataset.ref); });
      });
    }).catch(function () {
      if (!card.isConnected) return;
      openbible.innerHTML = '<h4>OpenBible cross references</h4><p class="muted">Could not load OpenBible cross references. The verse text above is still usable.</p>';
    });
  }

  function showGraph(options) {
    options = options || {};
    currentView = 'crossrefs';
    if (!citationIndex) citationIndex = CitationIndex.buildCitationIndex(notes);
    const content = document.getElementById('content');
    const books = ScriptureRefs.BOOK_ORDER.filter(function (book) { return citationIndex.byBook[book]; });
    const filtered = CitationIndex.filterIndex(citationIndex, graphFilters);
    const groups = CitationIndex.groupEntries(filtered);
    const topics = CitationIndex.topicGroups(notes);

    let html = '<div id="graph-view"><h2>Cross-references</h2>';
    html += '<p class="graph-lead">Passages cited in these studies. Open a reference to read it, then follow the studies that mention it.</p>';
    html += '<div class="graph-toolbar">';
    html += '<input type="search" id="graph-query" placeholder="Filter by passage, book, or study…" value="' + escapeHtml(graphFilters.query) + '" aria-label="Filter passages">';
    html += '<select id="graph-book" aria-label="Filter by book"><option value="">All books</option>';
    books.forEach(function (book) {
      html += '<option value="' + escapeHtml(book) + '"' + (graphFilters.book === book ? ' selected' : '') + '>' + escapeHtml(book) + '</option>';
    });
    html += '</select>';
    html += '<label class="graph-check"><input type="checkbox" id="graph-shared"' + (graphFilters.sharedOnly ? ' checked' : '') + '> Shared by 2+ studies</label>';
    html += '</div>';
    html += '<p class="graph-summary">' + filtered.length + ' passage' + (filtered.length === 1 ? '' : 's') +
      ' in ' + groups.length + ' book' + (groups.length === 1 ? '' : 's') +
      ' · ' + citationIndex.entries.length + ' cited in all</p>';

    const showOverview = !(graphFilters.query || graphFilters.book || graphFilters.sharedOnly);
    if (showOverview) {
      const ranked = filtered.slice().sort(function (a, b) {
        return (b.studyCount - a.studyCount) || a.label.localeCompare(b.label);
      }).slice(0, 8);
      html += '<section class="graph-section"><h3>Most cited</h3><ol class="cited-leaders">';
      ranked.forEach(function (entry) {
        html += '<li><button type="button" class="open-passage" data-ref="' + escapeHtml(entry.apiRef) + '">' +
          escapeHtml(entry.label) + '</button> <span class="cite-meta">' + entry.studyCount +
          (entry.studyCount === 1 ? ' study' : ' studies') + '</span></li>';
      });
      html += '</ol></section>';
      html += '<section class="graph-section"><h3>Books</h3>';
      [['Old Testament', 0, 39], ['New Testament', 39, 66]].forEach(function (band) {
        const bandGroups = groups.filter(function (bookGroup) {
          const order = ScriptureRefs.BOOK_ORDER.indexOf(bookGroup.book);
          return order >= band[1] && order < band[2];
        });
        if (!bandGroups.length) return;
        html += '<h4 class="testament-label">' + band[0] + '</h4><div class="book-grid">';
        bandGroups.forEach(function (bookGroup) {
          const count = bookGroup.chapters.reduce(function (sum, chapter) { return sum + chapter.entries.length; }, 0);
          html += '<button type="button" class="book-chip" data-book="' + escapeHtml(bookGroup.book) + '">' +
            '<span>' + escapeHtml(bookGroup.book) + '</span><span class="cite-meta">' + count + '</span></button>';
        });
        html += '</div>';
      });
      html += '</section>';
    }

    html += '<div class="graph-section"' + (showOverview ? ' hidden' : '') + '><h3>By passage</h3>';
    if (!groups.length) html += '<p class="muted">No passages match these filters.</p>';
    const expandBooks = !!(graphFilters.query || graphFilters.book || graphFilters.sharedOnly);
    groups.forEach(function (bookGroup) {
      const count = bookGroup.chapters.reduce(function (sum, chapter) { return sum + chapter.entries.length; }, 0);
      html += '<details class="graph-book"' + (expandBooks || groups.length === 1 ? ' open' : '') + '>';
      html += '<summary>' + escapeHtml(bookGroup.book) + ' <span class="cite-meta">' + count + '</span></summary>';
      bookGroup.chapters.forEach(function (chapter) {
        html += '<div class="graph-chapter"><h4>Chapter ' + chapter.chapter + '</h4><ul class="cite-list">';
        chapter.entries.forEach(function (entry) {
          const studyWord = entry.studyCount === 1 ? 'study' : 'studies';
          html += '<li class="cite-item' + (entry.containedIn ? ' contained' : '') + '" data-key="' + escapeHtml(entry.key) + '">';
          html += '<button type="button" class="cite-toggle" aria-expanded="false">';
          html += '<span class="cite-label">' + escapeHtml(entry.label) + '</span>';
          html += '<span class="cite-meta">' + entry.studyCount + ' ' + studyWord + '</span></button>';
          html += '<div class="cite-detail">';
          if (entry.containedIn) {
            html += '<p class="cite-note">Within ' + escapeHtml(entry.containedIn) + '.</p>';
          } else if (entry.overlapCount) {
            html += '<p class="cite-note">Overlaps ' + entry.overlapCount + ' other cited passage' + (entry.overlapCount === 1 ? '' : 's') + ' in this chapter.</p>';
          }
          html += '<p><button type="button" class="open-passage" data-ref="' + escapeHtml(entry.apiRef) + '">Read ' + escapeHtml(entry.label) + '</button></p>';
          html += '<ul class="cite-sources">';
          entry.sources.forEach(function (source) {
            html += '<li>' + sourceLink(source) + '</li>';
          });
          html += '</ul></div></li>';
        });
        html += '</ul></div>';
      });
      html += '</details>';
    });
    html += '</div>';

    html += '<div class="graph-section"><h3>By topic</h3>';
    topics.forEach(function (topic) {
      html += '<details class="topic-block"><summary>' + escapeHtml(topic.tag) +
        ' <span class="cite-meta">' + topic.notes.length + '</span></summary><ul class="topic-notes">';
      topic.notes.forEach(function (note) {
        html += '<li><a href="' + studyHash(note.id) + '" class="study-link" data-study-id="' + escapeHtml(note.id) + '">' + escapeHtml(studyListLabel(note)) + '</a></li>';
      });
      html += '</ul></details>';
    });
    html += '</div></div>';
    content.innerHTML = html;
    document.title = 'Cross-references · Bible Study Navigator';
    updateToolbarNav(null);
    wireGraphView();
    if (!options.silent) setRoute('#/cross-refs', !!options.replace);
  }

  function wireGraphView() {
    const query = document.getElementById('graph-query');
    const book = document.getElementById('graph-book');
    const shared = document.getElementById('graph-shared');
    const rerender = function (keepFocus) {
      const start = query.selectionStart;
      const end = query.selectionEnd;
      graphFilters = {
        query: query.value,
        book: book.value,
        sharedOnly: shared.checked
      };
      showGraph({ silent: true });
      if (keepFocus) {
        const next = document.getElementById('graph-query');
        next.focus();
        next.setSelectionRange(start, end);
      }
    };
    query.addEventListener('input', function () { rerender(true); });
    book.addEventListener('change', function () { rerender(false); });
    shared.addEventListener('change', function () { rerender(false); });

    document.querySelectorAll('.cite-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const item = btn.closest('.cite-item');
        const open = item.classList.toggle('open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    });
    document.querySelectorAll('.open-passage').forEach(function (btn) {
      btn.addEventListener('click', function () { loadVerse(btn.dataset.ref); });
    });
    document.querySelectorAll('.book-chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        graphFilters.book = btn.dataset.book || '';
        showGraph({ silent: true });
      });
    });
    wireStudyLinks(document.getElementById('graph-view'));
  }

  function wireStudyLinks(root) {
    if (!root) return;
    root.querySelectorAll('.study-link').forEach(function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        selectById(link.dataset.studyId, link.dataset.addendumId || '');
      });
    });
  }

  function selectById(id, addendumId) {
    const note = notes.find(function (n) { return n.id === id; });
    if (!note) return;
    if (currentSeries && getSeriesKey(note) !== currentSeries) currentSeries = null;
    selectNote(note, { addendumId: addendumId || '' });
    if (isNarrow()) closeSidebar();
  }

  function applyRoute(replace) {
    const route = parseRoute();
    if (route.view === 'crossrefs') {
      showGraph({ silent: true, replace: replace });
      return;
    }
    if (route.view === 'study') {
      const note = notes.find(function (n) { return n.id === route.id; });
      if (note) {
        selectNote(note, { silent: true, addendumId: route.addendumId, replace: replace });
        return;
      }
    }
    const newest = StudySeries.newestNote(notes);
    if (newest) selectNote(newest, { replace: true });
  }

  function openSidebar() {
    sidebar.classList.add('open');
    if (isNarrow() || document.body.classList.contains('sidebar-collapsed')) {
      overlay.classList.add('visible');
      overlay.hidden = false;
    }
  }
  function closeSidebar() {
    sidebar.classList.remove('open');
    const panelNeedsOverlay = versePanel.classList.contains('open') && isNarrow();
    if (!panelNeedsOverlay) {
      overlay.classList.remove('visible');
      overlay.hidden = true;
    }
  }
  function closeVersePanel() {
    clearUnpinnedVerses();
    versePanel.classList.remove('open');
    versePanel.hidden = true;
    document.getElementById('toggle-verses').setAttribute('aria-pressed', 'false');
    syncChrome();
    if (!sidebar.classList.contains('open')) {
      overlay.classList.remove('visible');
      overlay.hidden = true;
    }
  }

  function closeMoreMenu() {
    const menu = document.getElementById('more-menu');
    const btn = document.getElementById('more-btn');
    if (!menu || !btn) return;
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('studyTheme', theme);
    document.getElementById('theme-toggle').textContent = theme === 'light' ? 'Dark' : 'Light';
    const moreTheme = document.getElementById('more-theme');
    if (moreTheme) moreTheme.textContent = theme === 'light' ? 'Use dark theme' : 'Use light theme';
  }

  document.getElementById('search-input').addEventListener('input', function (e) {
    currentQuery = e.target.value;
    renderNoteList(visibleNotes());
  });

  document.getElementById('menu-btn').onclick = openSidebar;
  overlay.onclick = function () { closeSidebar(); if (isNarrow()) closeVersePanel(); closeMoreMenu(); };
  document.getElementById('toggle-verses').onclick = function () {
    if (versePanel.classList.contains('open')) closeVersePanel();
    else openVersePanel();
  };
  document.getElementById('close-verses').onclick = closeVersePanel;
  document.getElementById('graph-btn').onclick = function () { showGraph(); };
  document.getElementById('theme-toggle').onclick = function () {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    applyTheme(next);
  };
  document.getElementById('more-btn').onclick = function () {
    const menu = document.getElementById('more-menu');
    const open = menu.hidden;
    menu.hidden = !open;
    document.getElementById('more-btn').setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  document.getElementById('more-prev').onclick = function () {
    closeMoreMenu();
    document.getElementById('prev-study').click();
  };
  document.getElementById('more-next').onclick = function () {
    closeMoreMenu();
    document.getElementById('next-study').click();
  };
  document.getElementById('more-crossrefs').onclick = function () {
    closeMoreMenu();
    showGraph();
  };
  document.getElementById('more-theme').onclick = function () {
    closeMoreMenu();
    document.getElementById('theme-toggle').click();
  };
  window.addEventListener('resize', syncChrome);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      closeSidebar();
      closeVersePanel();
      closeMoreMenu();
    }
    if (event.key === '/' && event.target === document.body) {
      event.preventDefault();
      document.getElementById('search-input').focus();
    }
  });
  window.addEventListener('popstate', function () {
    if (!applyingRoute) applyRoute(true);
  });
  window.addEventListener('hashchange', function () {
    if (!applyingRoute) applyRoute(true);
  });

  applyTheme(document.documentElement.getAttribute('data-theme') || 'dark');
  loadNotes();
})();
