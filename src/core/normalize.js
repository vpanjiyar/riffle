// Turns StoryGraph (and later Goodreads) rows into one normalized library entry per *work*.
import { parseCsv } from './csv.js';

const STATUS = {
  'read': 'read', 'to-read': 'to-read', 'currently-reading': 'reading',
  'did-not-finish': 'dnf', 'paused': 'paused', '': 'shelved', // '' = owned/added with no status
};

// Unicode-safe text key: curly quotes -> straight, accents stripped, punctuation dropped.
export function textKey(s) {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[‘’‛]/g, "'").replace(/[“”]/g, '"')
    .toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

// Pull "Vol. 5" / "Book 2" / "(Series, #3)" off a title; strip "(Novel)" and subtitles for the work key.
export function splitTitle(raw) {
  let title = raw.replace(/\s+/g, ' ').trim();
  let volume = null;
  const vol = title.match(/\s*(?:,\s*)?(?:Vol(?:ume)?\.?|Book|#)\s*(\d+(?:\.\d+)?)\s*\)?\s*$/i);
  if (vol) { volume = Number(vol[1]); title = title.slice(0, vol.index).trim(); }
  const seriesTitle = volume != null ? title.replace(/\s*\((?:Novel|Light Novel)\)\s*$/i, '').trim() : null;
  // Work-level title: main title before ':' (subtitles vary by edition), without bracketed notes.
  const main = title.replace(/\s*\((?:Novel|Light Novel)\)\s*$/i, '').split(/:\s/)[0].trim();
  return { title: raw.trim(), mainTitle: main, seriesTitle, volume };
}

// Authors: split on commas, drop names written only in non-Latin script when a Latin one exists
// (e.g. "Cyan Wings, 青色羽翼" = one author with two names).
export function splitAuthors(raw) {
  const names = raw.split(',').map(s => s.trim()).filter(Boolean);
  const latin = names.filter(n => /\p{Script=Latin}/u.test(n));
  return { authors: latin.length ? latin : names, altNames: names.filter(n => !latin.includes(n)) };
}

function parseIdentifier(raw) {
  const id = raw.replace(/[-\s]/g, '').toUpperCase();
  if (/^97[89]\d{10}$/.test(id)) return { isbn13: id };
  if (/^\d{9}[\dX]$/.test(id)) return { isbn10: id, isbn13: isbn10to13(id) };
  if (/^B0[A-Z0-9]{8}$/.test(id)) return { asin: id }; // Kindle edition
  return id ? { otherId: id } : {};
}
function isbn10to13(i10) {
  const core = '978' + i10.slice(0, 9);
  const sum = [...core].reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return core + ((10 - (sum % 10)) % 10);
}

const yesNo = v => ({ Yes: true, No: false }[v] ?? (v ? v : null));
const list = v => v ? v.split(',').map(s => s.trim()).filter(Boolean) : [];
const date = v => v ? v.replace(/\//g, '-') : null;

export function fromStoryGraphRow(r) {
  const t = splitTitle(r['Title']);
  const a = splitAuthors(r['Authors']);
  const rating = r['Star Rating'] ? Number(r['Star Rating']) : null; // quarter stars: 0.25..5
  const status = STATUS[r['Read Status']] ?? 'shelved';
  return {
    source: 'storygraph',
    ...t, ...a,
    contributors: list(r['Contributors']),
    translated: /\(Translator\)/.test(r['Contributors']),
    ids: parseIdentifier(r['ISBN/UID']),
    format: r['Format'] || null,
    status,
    rating: rating && rating > 0 ? rating : null,
    readCount: Number(r['Read Count'] || 0),
    dateAdded: date(r['Date Added']),
    lastRead: date(r['Last Date Read']),
    readRanges: list(r['Dates Read']).map(s => s.split('-').map(date)),
    review: r['Review'] ? r['Review'].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : null,
    // StoryGraph's own per-book review fields: present only where the user filled them in.
    moods: list(r['Moods']), pace: r['Pace'] || null,
    driven: r['Character- or Plot-Driven?'] || null,
    diverseCharacters: yesNo(r['Diverse Characters?']),
    userTags: list(r['Tags']),
    owned: r['Owned?'] === 'Yes',
  };
}

// Status precedence when one work appears more than once (editions, re-adds, volumes).
const RANK = { read: 5, reading: 4, dnf: 3, paused: 2, shelved: 1, 'to-read': 0 };

export function workKey(e) {
  return textKey(e.seriesTitle ?? e.mainTitle) + '|' + textKey(e.authors[0] ?? '');
}

// Collapse editions/translations of a book, and volumes of a multi-volume novel, into one work.
export function toLibrary(entries) {
  const works = new Map();
  for (const e of entries) {
    const key = workKey(e);
    const w = works.get(key) ?? {
      key, title: e.seriesTitle ?? e.mainTitle, authors: e.authors, altNames: e.altNames,
      volumes: [], editions: [], ids: [], status: e.status, ratings: [],
      moods: new Set(), review: [], translated: false,
    };
    w.editions.push({ title: e.title, volume: e.volume, format: e.format, status: e.status, rating: e.rating, ...e.ids });
    if (e.volume != null) w.volumes.push(e.volume);
    if (e.ids.isbn13) w.ids.push(e.ids.isbn13);
    if (e.rating != null) w.ratings.push(e.rating);
    if (RANK[e.status] > RANK[w.status]) w.status = e.status;
    e.moods.forEach(m => w.moods.add(m));
    if (e.review) w.review.push(e.review);
    w.translated ||= e.translated;
    w.lastRead = [w.lastRead, e.lastRead].filter(Boolean).sort().pop() ?? null;
    works.set(key, w);
  }
  return [...works.values()].map(w => ({
    ...w,
    volumes: w.volumes.sort((a, b) => a - b),
    rating: w.ratings.length ? +(w.ratings.reduce((s, x) => s + x, 0) / w.ratings.length).toFixed(2) : null,
    moods: [...w.moods],
    review: w.review.join(' / ') || null,
    // 'consumed' = must never be recommended. Shelved/to-read books are also excluded as recs,
    // but they are known-interest signals rather than taste signals.
    consumed: ['read', 'reading', 'dnf', 'paused'].includes(w.status),
  }));
}

export function parseStoryGraph(text) {
  return toLibrary(parseCsv(text).map(fromStoryGraphRow));
}

// Goodreads "Export Library" CSV. ISBNs come wrapped as ="978...". Unrated = 0.
// DNF lives on a custom shelf, so look for common DNF shelf names in Bookshelves.
export function fromGoodreadsRow(r) {
  const t = splitTitle(r['Title'] ?? '');
  const authors = [r['Author'], ...list(r['Additional Authors'])].filter(Boolean);
  const a = splitAuthors(authors.join(', '));
  const shelves = list(r['Bookshelves']).map(s => s.toLowerCase());
  const exclusive = (r['Exclusive Shelf'] ?? '').toLowerCase();
  let status = { read: 'read', 'to-read': 'to-read', 'currently-reading': 'reading' }[exclusive] ?? 'shelved';
  if (shelves.some(s => /^(dnf|did-not-finish|abandoned|gave-up)$/.test(s)) || /^(dnf|did-not-finish|abandoned)$/.test(exclusive)) status = 'dnf';
  const isbn = (v => v.replace(/[="]/g, ''))(r['ISBN13'] || r['ISBN'] || '');
  const rating = Number(r['My Rating'] || 0);
  return {
    source: 'goodreads', ...t, ...a, contributors: [], translated: false,
    ids: parseIdentifier(isbn), format: r['Binding'] || null, status,
    rating: rating > 0 ? rating : null, readCount: Number(r['Read Count'] || 0),
    dateAdded: date(r['Date Added']), lastRead: date(r['Date Read']), readRanges: [],
    review: r['My Review'] ? r['My Review'].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : null,
    moods: [], pace: null, driven: null, diverseCharacters: null, userTags: shelves, owned: Number(r['Owned Copies'] || 0) > 0,
  };
}

// Accepts a StoryGraph or Goodreads export; returns { source, works }.
export function parseLibraryCsv(text) {
  const rows = parseCsv(text);
  if (!rows.length) throw new Error('That file has no rows.');
  const cols = Object.keys(rows[0]);
  if (cols.includes('Read Status') && cols.includes('Star Rating')) return { source: 'StoryGraph', rows: rows.length, works: toLibrary(rows.map(fromStoryGraphRow)) };
  if (cols.includes('Exclusive Shelf') && cols.includes('My Rating')) return { source: 'Goodreads', rows: rows.length, works: toLibrary(rows.map(fromGoodreadsRow)) };
  throw new Error("This doesn't look like a StoryGraph or Goodreads export.");
}
