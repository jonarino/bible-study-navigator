#!/usr/bin/env node
/**
 * Convert OpenBible.info cross-reference TSV into compact per-book JSON.
 *
 * Source: https://www.openbible.info/labs/cross-references/
 * Download: https://a.openbible.info/data/cross-references.zip
 * License: CC BY (file header: "www.openbible.info CC-BY")
 *
 * Usage:
 *   node scripts/build-openbible-xrefs.js
 *   node scripts/build-openbible-xrefs.js --input /path/to/cross_references.txt
 *   node scripts/build-openbible-xrefs.js --zip /path/to/cross-references.zip
 *
 * The site does not need this script at runtime. Re-run it only to refresh
 * the committed files under data/openbible/.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');
const { execFileSync } = require('child_process');
const os = require('os');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'data', 'openbible');
const DOWNLOAD_URL = 'https://a.openbible.info/data/cross-references.zip';
const TOP_N = 8;
const MIN_VOTES = 1;

const OSIS_TO_FILE = {
  Gen: 'gen', Exod: 'exod', Lev: 'lev', Num: 'num', Deut: 'deut',
  Josh: 'josh', Judg: 'judg', Ruth: 'ruth', '1Sam': '1sam', '2Sam': '2sam',
  '1Kgs': '1kgs', '2Kgs': '2kgs', '1Chr': '1chr', '2Chr': '2chr',
  Ezra: 'ezra', Neh: 'neh', Esth: 'esth', Job: 'job', Ps: 'ps',
  Prov: 'prov', Eccl: 'eccl', Song: 'song', Isa: 'isa', Jer: 'jer',
  Lam: 'lam', Ezek: 'ezek', Dan: 'dan', Hos: 'hos', Joel: 'joel',
  Amos: 'amos', Obad: 'obad', Jonah: 'jonah', Mic: 'mic', Nah: 'nah',
  Hab: 'hab', Zeph: 'zeph', Hag: 'hag', Zech: 'zech', Mal: 'mal',
  Matt: 'matt', Mark: 'mark', Luke: 'luke', John: 'john', Acts: 'acts',
  Rom: 'rom', '1Cor': '1cor', '2Cor': '2cor', Gal: 'gal', Eph: 'eph',
  Phil: 'phil', Col: 'col', '1Thess': '1thess', '2Thess': '2thess',
  '1Tim': '1tim', '2Tim': '2tim', Titus: 'titus', Phlm: 'phlm',
  Heb: 'heb', Jas: 'jas', '1Pet': '1pet', '2Pet': '2pet',
  '1John': '1john', '2John': '2john', '3John': '3john', Jude: 'jude', Rev: 'rev'
};

function parseArgs(argv) {
  const out = { input: null, zip: null };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--input') out.input = argv[++i];
    else if (argv[i] === '--zip') out.zip = argv[++i];
  }
  return out;
}

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close();
        fs.unlinkSync(dest);
        download(res.headers.location, dest).then(resolve, reject);
        return;
      }
      if (res.statusCode !== 200) {
        reject(new Error('Download failed: HTTP ' + res.statusCode));
        return;
      }
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
    }).on('error', reject);
  });
}

function parseFromVerse(osis) {
  const match = String(osis || '').match(/^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)$/);
  if (!match) return null;
  return { book: match[1], chapter: match[2], verse: match[3] };
}

function readSource(text) {
  const lines = String(text).split(/\r?\n/);
  const header = lines[0] || '';
  const dateMatch = header.match(/CC-BY\s+(\d{4}-\d{2}-\d{2})/i);
  const licenseMatch = header.match(/CC-BY/i);
  if (!licenseMatch) {
    throw new Error('Source header is missing the CC-BY license stamp: ' + header);
  }
  const byFrom = new Map();
  let rows = 0;
  let kept = 0;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const parts = line.split('\t');
    if (parts.length < 3) continue;
    rows += 1;
    const votes = parseInt(parts[2], 10);
    if (!Number.isFinite(votes) || votes < MIN_VOTES) continue;
    const from = parseFromVerse(parts[0]);
    if (!from || !OSIS_TO_FILE[from.book]) continue;
    kept += 1;
    const key = from.book + '|' + from.chapter + '|' + from.verse;
    if (!byFrom.has(key)) byFrom.set(key, { from: from, targets: [] });
    byFrom.get(key).targets.push([parts[1], votes]);
  }
  return {
    header: header,
    updated: dateMatch ? dateMatch[1] : null,
    rows: rows,
    kept: kept,
    byFrom: byFrom
  };
}

function compactBook(bookOsis, byFrom) {
  const chapters = {};
  byFrom.forEach((entry) => {
    if (entry.from.book !== bookOsis) return;
    const ranked = entry.targets
      .slice()
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, TOP_N);
    if (!ranked.length) return;
    if (!chapters[entry.from.chapter]) chapters[entry.from.chapter] = {};
    chapters[entry.from.chapter][entry.from.verse] = ranked;
  });
  return chapters;
}

async function resolveInput(args) {
  if (args.input) return fs.readFileSync(args.input, 'utf8');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'openbible-xrefs-'));
  const zipPath = args.zip || path.join(tmp, 'cross-references.zip');
  if (!args.zip) {
    process.stderr.write('Downloading ' + DOWNLOAD_URL + '\n');
    await download(DOWNLOAD_URL, zipPath);
  }
  execFileSync('unzip', ['-o', zipPath, 'cross_references.txt', '-d', tmp]);
  return fs.readFileSync(path.join(tmp, 'cross_references.txt'), 'utf8');
}

async function main() {
  const args = parseArgs(process.argv);
  const source = readSource(await resolveInput(args));
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const books = [];
  Object.keys(OSIS_TO_FILE).forEach((osis) => {
    const file = OSIS_TO_FILE[osis] + '.json';
    const data = compactBook(osis, source.byFrom);
    const json = JSON.stringify(data);
    fs.writeFileSync(path.join(OUT_DIR, file), json);
    books.push({
      osis: osis,
      file: file,
      verses: Object.values(data).reduce((sum, chapter) => sum + Object.keys(chapter).length, 0),
      bytes: Buffer.byteLength(json)
    });
  });

  const meta = {
    source: 'OpenBible.info Bible Cross References',
    sourceUrl: 'https://www.openbible.info/labs/cross-references/',
    downloadUrl: DOWNLOAD_URL,
    license: 'CC-BY',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    attribution: 'Cross-reference data from OpenBible.info, used under CC BY.',
    updated: source.updated,
    header: source.header.replace(/^\uFEFF/, ''),
    topN: TOP_N,
    minVotes: MIN_VOTES,
    sourceRows: source.rows,
    keptRows: source.kept,
    changes: 'Negative and zero-vote rows were dropped. Each verse keeps at most the top ' + TOP_N + ' remaining targets, ranked by votes. The table was split into one JSON file per book and OSIS labels are converted for display.',
    books: books
  };
  fs.writeFileSync(path.join(OUT_DIR, 'meta.json'), JSON.stringify(meta, null, 2) + '\n');
  fs.writeFileSync(path.join(OUT_DIR, 'NOTICE.txt'), [
    'OpenBible.info Bible cross references',
    meta.sourceUrl,
    'Download: ' + DOWNLOAD_URL,
    'Data version: ' + (source.updated || 'unknown') + '; source header: ' + source.header.trim(),
    'Licence: CC BY (https://creativecommons.org/licenses/by/4.0/)',
    meta.attribution,
    'Drawn mainly from the public-domain Treasury of Scripture Knowledge.',
    '',
    'Changes: ' + meta.changes,
    ''
  ].join('\n'));

  const totalBytes = books.reduce((sum, book) => sum + book.bytes, 0);
  process.stdout.write('Wrote ' + books.length + ' book files (' + totalBytes + ' bytes) to data/openbible/\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
