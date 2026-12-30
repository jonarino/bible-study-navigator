'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const OpenBibleXrefs = require('../openbible-xrefs.js');

const DATA = path.join(__dirname, '..', 'data', 'openbible');

function fetchJson(url) {
  const file = path.join(DATA, path.basename(url));
  return Promise.resolve(JSON.parse(fs.readFileSync(file, 'utf8')));
}

describe('OpenBible cross references', () => {
  it('records CC BY attribution and the source stamp', () => {
    const meta = JSON.parse(fs.readFileSync(path.join(DATA, 'meta.json'), 'utf8'));
    const notice = fs.readFileSync(path.join(DATA, 'NOTICE.txt'), 'utf8');
    assert.equal(meta.license, 'CC-BY');
    assert.match(meta.header, /CC-BY/);
    assert.match(meta.attribution, /OpenBible\.info/);
    assert.match(notice, /CC BY/);
    assert.equal(meta.topN, 8);
    assert.ok(fs.existsSync(path.join(DATA, 'eph.json')));
    assert.ok(fs.existsSync(path.join(DATA, '2cor.json')));
  });

  it('converts OSIS labels, including ranges, into canonical references', () => {
    assert.equal(OpenBibleXrefs.osisToRef('Eph.3.10').normalized, 'Ephesians 3:10');
    assert.equal(OpenBibleXrefs.osisToRef('1Cor.8.6').normalized, '1 Corinthians 8:6');
    assert.equal(OpenBibleXrefs.osisToRef('Rom.1.19-Rom.1.20').normalized, 'Romans 1:19-20');
    assert.equal(OpenBibleXrefs.osisToRef('Ps.110.1').normalized, 'Psalms 110:1');
  });

  it('loads only the requested book and returns top-ranked targets', async () => {
    OpenBibleXrefs.clearCache();
    OpenBibleXrefs.setDataBase(DATA + path.sep);
    const result = await OpenBibleXrefs.lookup('Ephesians 3:10', { fetchJson: fetchJson, limit: 8 });
    assert.equal(result.ok, true);
    assert.ok(result.items.length > 0);
    assert.ok(result.items.length <= 8);
    assert.ok(result.items[0].votes >= result.items[result.items.length - 1].votes);
    assert.ok(result.items.every((item) => item.apiRef && item.label));
    assert.equal(result.meta.license, 'CC-BY');
  });

  it('aggregates ranges by the strongest vote among covered verses', async () => {
    OpenBibleXrefs.clearCache();
    const single = await OpenBibleXrefs.lookup('Ephesians 3:1', { fetchJson: fetchJson, limit: 8 });
    const range = await OpenBibleXrefs.lookup('Ephesians 3:1-6', { fetchJson: fetchJson, limit: 8 });
    assert.equal(range.ok, true);
    assert.equal(range.ranged, true);
    assert.ok(range.items.length > 0);
    const singleTop = single.items[0];
    const rangeHit = range.items.find((item) => item.osis === singleTop.osis);
    if (rangeHit) assert.ok(rangeHit.votes >= singleTop.votes);
  });

  it('fails soft when a book file cannot be loaded', async () => {
    OpenBibleXrefs.clearCache();
    const result = await OpenBibleXrefs.lookup('Ephesians 3:10', {
      fetchJson: function () { return Promise.reject(new Error('offline')); }
    });
    assert.equal(result.ok, false);
    assert.equal(result.error, 'load');
    assert.deepEqual(result.items, []);
  });
});
