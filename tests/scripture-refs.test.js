'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const ScriptureRefs = require('../scripture-refs.js');

const EPH = { passage: 'Ephesians 3:1–6' };

function refs(text, options) {
  return ScriptureRefs.findScriptureRefs(text, options || EPH).map((match) => ({
    text: match.text,
    normalized: match.ref.normalized,
    apiRef: match.ref.apiRef,
    book: match.ref.book,
    startChapter: match.ref.startChapter,
    startVerse: match.ref.startVerse,
    endChapter: match.ref.endChapter,
    endVerse: match.ref.endVerse
  }));
}

function normalized(text, options) {
  return refs(text, options).map((item) => item.normalized);
}

describe('book recognition', () => {
  it('recognizes all 66 canonical books by full name', () => {
    assert.equal(ScriptureRefs.BOOK_ORDER.length, 66);
    ScriptureRefs.BOOK_ORDER.forEach((book) => {
      assert.equal(ScriptureRefs.resolveBook(book), book);
      const chapter = 1;
      const found = ScriptureRefs.findScriptureRefs(book + ' ' + chapter + ':1', {});
      assert.equal(found.length, 1, book);
      assert.equal(found[0].ref.book, book);
    });
  });

  it('recognizes common and older-note abbreviations', () => {
    const samples = {
      'Deut 4:34': 'Deuteronomy 4:34',
      '1 Kgs 19:18': '1 Kings 19:18',
      '1 Sam 9:21': '1 Samuel 9:21',
      'Ps 2:8': 'Psalms 2:8',
      'Psalm 2:8': 'Psalms 2:8',
      'Song of Solomon 2:1': 'Song of Solomon 2:1',
      'Song of Songs 2:1': 'Song of Solomon 2:1',
      'Eph 3:10': 'Ephesians 3:10',
      'Gen. 12:3': 'Genesis 12:3',
      '1 Cor 13:4': '1 Corinthians 13:4',
      '2 Cor 1:20': '2 Corinthians 1:20',
      'Phlm 1:1': 'Philemon 1:1',
      'First Peter 3:21': '1 Peter 3:21',
      'Second Peter 1:1': '2 Peter 1:1',
      'Third John 4': '3 John 1:4',
      '1st Peter 3:21': '1 Peter 3:21',
      '2nd Corinthians 1:20': '2 Corinthians 1:20',
      '3rd John 1:4': '3 John 1:4',
      'Am 3:1': 'Amos 3:1',
      'Eccles 3:1': 'Ecclesiastes 3:1',
      '1 Tm 3:1': '1 Timothy 3:1',
      '1 Pe 3:1': '1 Peter 3:1',
      'Ph 3:1': 'Philippians 3:1',
      'Mi 3:1': 'Micah 3:1',
      'Cl 3:1': 'Colossians 3:1',
      'Tt 3:1': 'Titus 3:1',
      'Zch 3:1': 'Zechariah 3:1'
    };
    Object.entries(samples).forEach(([input, expected]) => {
      assert.deepEqual(normalized(input, {}), [expected], input);
    });
  });

  it('does not treat ordinary words as books', () => {
    assert.deepEqual(normalized('in 3:10'), ['Ephesians 3:10']);
    assert.deepEqual(normalized('and 6:12'), ['Ephesians 6:12']);
    assert.deepEqual(normalized('Compare 2:19'), ['Ephesians 2:19']);
    assert.equal(refs('in 3:10')[0].text, '3:10');
  });
});

describe('study context and lists', () => {
  it('resolves bare references from the study passage, including numbered books', () => {
    assert.deepEqual(normalized('3:10'), ['Ephesians 3:10']);
    assert.deepEqual(normalized('3:10', { passage: '2 Corinthians 1:20' }), ['2 Corinthians 3:10']);
  });

  it('lets list continuations inherit the preceding book and chapter', () => {
    assert.deepEqual(normalized('Gen 12:3; 22:18'), ['Genesis 12:3', 'Genesis 22:18']);
    assert.deepEqual(normalized('Deut 4:34; 6:22; 26:8'), [
      'Deuteronomy 4:34',
      'Deuteronomy 6:22',
      'Deuteronomy 26:8'
    ]);
    assert.deepEqual(normalized('Galatians 1:12, 16'), ['Galatians 1:12', 'Galatians 1:16']);
    assert.deepEqual(normalized('Gal 3:14, 29'), ['Galatians 3:14', 'Galatians 3:29']);
    assert.deepEqual(normalized('Gen 12:3, and 22:18'), ['Genesis 12:3', 'Genesis 22:18']);
    assert.deepEqual(normalized('Gen 12:3 & 22:18'), ['Genesis 12:3', 'Genesis 22:18']);
  });

  it('returns to the study book after a list ends', () => {
    assert.deepEqual(
      normalized('See Gen 12:3. Later, 3:10 is important.'),
      ['Genesis 12:3', 'Ephesians 3:10']
    );
  });
});

describe('ranges and special forms', () => {
  it('parses cross-chapter ranges without truncating', () => {
    const found = refs('Ephesians 4:17–5:21');
    assert.equal(found.length, 1);
    assert.equal(found[0].normalized, 'Ephesians 4:17-5:21');
    assert.equal(found[0].apiRef, 'Ephesians 4:17-5:21');
    assert.equal(found[0].endChapter, 5);
    assert.equal(found[0].endVerse, 21);
  });

  it('parses chapter-only refs, chapter ranges, v./vv., verse parts, and ff.', () => {
    assert.deepEqual(normalized('Daniel 2'), ['Daniel 2']);
    assert.equal(refs('Job 1–2')[0].apiRef, 'Job 1:1-2:13');
    assert.deepEqual(normalized('v. 12'), ['Ephesians 3:12']);
    assert.deepEqual(normalized('vv. 11–13'), ['Ephesians 3:11-13']);
    assert.deepEqual(normalized('vv.3–4:'), ['Ephesians 3:3-4']);
    assert.deepEqual(normalized('**vv.3–4:**'), ['Ephesians 3:3-4']);
    assert.deepEqual(normalized('3:17a'), ['Ephesians 3:17a']);
    assert.equal(refs('3:17a')[0].apiRef, 'Ephesians 3:17');
    assert.equal(refs('Eph 3:10ff.')[0].apiRef, 'Ephesians 3:10-21');
  });

  it('treats single-chapter books as chapter 1', () => {
    assert.deepEqual(normalized('Jude 24–25', {}), ['Jude 1:24-25']);
    assert.deepEqual(normalized('3 John 4', {}), ['3 John 1:4']);
    assert.deepEqual(normalized('Phlm 1 and 9', {}), ['Philemon 1:1', 'Philemon 1:9']);
  });
});

describe('false positives and non-canonical citations', () => {
  it('does not link times, prose counts, or comma numbers in prose', () => {
    assert.deepEqual(normalized('Meet at 3:10 pm'), []);
    assert.deepEqual(normalized('Mark 2 things'), []);
    assert.deepEqual(normalized('John 3 people arrived'), []);
    assert.deepEqual(normalized('John 3:16, 20 people were there'), ['John 3:16']);
  });

  it('does not link non-canonical works or LXX/MT alternate numbering', () => {
    assert.deepEqual(normalized('LXX 67:19'), []);
    assert.deepEqual(normalized('Hebrew 68:19'), []);
    assert.deepEqual(normalized('Sir 1:3'), []);
    assert.deepEqual(normalized('1QpHab 7:4–5'), []);
    assert.deepEqual(normalized('m. Hagigah 2:3–4'), []);
    assert.deepEqual(normalized('MT 2:15'), []);
    assert.deepEqual(normalized('Psalm 68:18 [MT 68:19; LXX 67:19]'), ['Psalms 68:18']);
    assert.deepEqual(normalized('Hos 2:6 [2:8 LXX]'), ['Hosea 2:6']);
    assert.deepEqual(normalized('Hos 2:6 [LXX 2:8]'), ['Hosea 2:6']);
  });

  it('still links a canonical citation that is merely labeled LXX', () => {
    assert.deepEqual(normalized('Isa 11:2 LXX', {}), ['Isaiah 11:2']);
    assert.deepEqual(normalized('LXX Gen 37:3', {}), ['Genesis 37:3']);
  });

  it('does not treat numbered lists or column labels as chapters', () => {
    assert.deepEqual(normalized('a real Jonah.\n2. **There is a pattern**'), []);
    assert.deepEqual(normalized('11Q13, col. 2) applies Ps 82:1-2', {}), ['Psalms 82:1-2']);
  });

  it('does not fall back to the study book after an unrecognized citation name', () => {
    [
      'He 3:1',
      'Peter 3:21',
      'Didache 3:1',
      'Did. 3:1',
      '1 Clem 3:1',
      'Josephus, Ant. 3:1',
      'b. Sanhedrin 3:1',
      'Philo 3:1',
      '4 Macc 3:1',
      'Pss. Sol. 3:1',
      'Avot 3:1',
      'Ber. 3:1',
      'Gen. Rab. 3:1',
      'T. Levi 3:1',
      'Targum 3:1',
      'Eng. 3:1',
      'ET 3:1'
    ].forEach((text) => {
      assert.deepEqual(normalized(text), [], text);
    });
  });

  it('still links ordinary prose that happens to precede a bare reference', () => {
    assert.deepEqual(normalized('Compare 2:19'), ['Ephesians 2:19']);
    assert.deepEqual(normalized('Section 3:14-19'), ['Ephesians 3:14-19']);
    assert.deepEqual(normalized('Behind 3:2'), ['Ephesians 3:2']);
    assert.deepEqual(normalized('Echoing 3:2'), ['Ephesians 3:2']);
    assert.deepEqual(normalized('Christ. 3:12-13'), ['Ephesians 3:12-13']);
    [
      'Notice 3:10', 'Consider 3:10', 'Recall 3:10', 'Although 3:10', 'Today 3:10',
      'Within 3:10', 'Review 3:10', 'Contrast 3:10', 'Unlike 3:10', 'If 3:10',
      'Thus 3:10', 'Similarly 3:10', 'Likewise 3:10', 'Finally 3:10', 'Focus 3:10',
      'Study 3:10', 'Take 3:10', 'Observe 3:10', 'Look 3:10', 'Remember 3:10',
      'How 3:10', 'Why 3:10', 'Does 3:10'
    ].forEach((text) => {
      assert.deepEqual(normalized(text), ['Ephesians 3:10'], text);
    });
    assert.deepEqual(normalized('Ignatius 3:1'), []);
  });
});

describe('v./vv. context', () => {
  it('defaults outline verse markers to the study chapter after a section break', () => {
    const text = 'points back to 2:11-22.\n\n### 3. Flow of thought\n1. **v.1:** Paul\n2. **v.2:** He';
    assert.deepEqual(normalized(text), ['Ephesians 2:11-22', 'Ephesians 3:1', 'Ephesians 3:2']);
  });

  it('defaults unattached v./vv. to the study chapter even after another citation', () => {
    const passage = { passage: '2 Corinthians 12:11–21' };
    assert.deepEqual(
      normalized('Compare 1 Thess 4:6, where it is used of defrauding a brother. The two questions in vv. 17–18', passage),
      ['1 Thessalonians 4:6', '2 Corinthians 12:17-18']
    );
    assert.deepEqual(
      normalized('Christ "humbled himself" (Phil 2:8). In v. 21', passage),
      ['Philippians 2:8', '2 Corinthians 12:21']
    );
    assert.deepEqual(
      normalized('(1 Sam 12:3–5) closely parallels vv. 16–18', passage),
      ['1 Samuel 12:3-5', '2 Corinthians 12:16-18']
    );
    assert.deepEqual(
      normalized('(Luke 19:41). Paul stands in that line when he expects to "mourn" over the unrepentant (v. 21', passage),
      ['Luke 19:41', '2 Corinthians 12:21']
    );
    assert.deepEqual(
      normalized('(11:13–15, Satan\'s "servants"). The hardships list in v.10', { passage: '2 Corinthians 12:1–10' }),
      ['2 Corinthians 11:13-15', '2 Corinthians 12:10']
    );
    assert.deepEqual(
      normalized('Christ who became poor (8:9), behind "spend and be spent" (v. 15', passage),
      ['2 Corinthians 8:9', '2 Corinthians 12:15']
    );
  });

  it('inherits v./vv. only when they are attached to a named chapter', () => {
    assert.deepEqual(
      normalized('In LXX Daniel 2 (vv. 18–19, 27–30, 47)'),
      ['Daniel 2', 'Daniel 2:18-19', 'Daniel 2:27-30', 'Daniel 2:47']
    );
    assert.deepEqual(
      normalized('Gen 10 (vv. 5, 20, 31–32)'),
      ['Genesis 10', 'Genesis 10:5', 'Genesis 10:20', 'Genesis 10:31-32']
    );
  });

  it('leaves a loose v. unlinked when it overlaps another citation in the same paragraph', () => {
    assert.deepEqual(
      normalized('Isa 22:19, 21 uses the word. The Hebrew there is X in v. 19 and Y in v. 21.'),
      ['Isaiah 22:19']
    );
  });
});

describe('HTML linking', () => {
  it('links text without rewriting tags, attributes, or code', () => {
    const html = '<p title="3:10">See <code>3:10</code> and 3:10</p>';
    const linked = ScriptureRefs.linkScriptureInHtml(html, EPH);
    assert.match(linked, /title="3:10"/);
    assert.match(linked, /<code>3:10<\/code>/);
    assert.match(linked, /<a href="#" class="scripture-link" data-ref="Ephesians 3:10"/);
    assert.equal((linked.match(/scripture-link/g) || []).length, 1);
  });

  it('emits keyboard-focusable anchors', () => {
    const linked = ScriptureRefs.linkScriptureInHtml('<p>Eph 3:10</p>', EPH);
    assert.match(linked, /<a href="#" class="scripture-link"/);
  });

  it('keeps v. context across inline tags and resets it across paragraphs', () => {
    const same = ScriptureRefs.linkScriptureInHtml('<p>Isa 22:19 uses the word in <em>v. 19</em>.</p>', EPH);
    assert.match(same, /data-ref="Isaiah 22:19"/);
    assert.doesNotMatch(same, /data-ref="Ephesians 3:19"/);
    const attached = ScriptureRefs.linkScriptureInHtml('<p>Daniel 2 (<em>vv. 18–19</em>)</p>', EPH);
    assert.match(attached, /data-ref="Daniel 2:18-19"/);
    const reset = ScriptureRefs.linkScriptureInHtml('<p>See 2:11-22.</p><p><strong>v.1:</strong> Paul</p>', EPH);
    assert.match(reset, /data-ref="Ephesians 3:1"/);
    assert.doesNotMatch(reset, /data-ref="Ephesians 2:1"/);
  });
});

describe('API helpers', () => {
  it('splits KJV requests that span more than two chapters', () => {
    assert.deepEqual(
      ScriptureRefs.kjvRequestChunks('Ephesians 4:1-6:20'),
      ['Ephesians 4:1-32', 'Ephesians 5', 'Ephesians 6:1-20']
    );
    assert.deepEqual(
      ScriptureRefs.kjvRequestChunks('Ephesians 4:17-5:21'),
      ['Ephesians 4:17-5:21']
    );
  });
});
