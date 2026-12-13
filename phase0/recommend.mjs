// Step 4: infer the reader's theme profile from rated history, then rank unread candidates.
// Usage: node phase0/recommend.mjs  (needs data/library.json, ol-works.json, awards.json; fetches candidates)
import { fileURLToPath } from 'node:url'; // .pathname breaks on Windows (C:\C:\...)
import { readFileSync, writeFileSync } from 'node:fs';
import { cache } from './lib/http.mjs';
import { searchSubject } from './lib/openlibrary.mjs';
import { textKey } from './lib/normalize.mjs';
import { tag, LABELS, SOFT } from './lib/themes.mjs';

const dir = fileURLToPath(new URL('./data/', import.meta.url));
const read = f => JSON.parse(readFileSync(dir + f, 'utf8'));
const lib = read('library.json'), olWorks = read('ol-works.json'), awardList = read('awards.json');

// ---- Matching helpers -------------------------------------------------------------------------
const surname = a => textKey(a ?? '').split(' ').pop();
const titleKey = t => textKey((t ?? '').split(/:\s|\s\(|\s--\s/)[0]).replace(/^(the|a|an) /, '');
const awardIndex = new Map();
for (const e of awardList) for (const a of e.authors) awardIndex.set(titleKey(e.title) + '|' + surname(a), e);
const awardsFor = (title, authors = []) => authors.map(a => awardIndex.get(titleKey(title) + '|' + surname(a))).find(Boolean)?.awards ?? [];

// ---- 1. Tag the library ------------------------------------------------------------------------
for (const w of lib) {
  const ol = olWorks[w.key];
  w.olKey = ol?.key ?? null;
  w.firstYear = ol?.first_publish_year ?? null;
  w.subjects = ol?.subject ?? [];
  w.tags = tag({ subjects: w.subjects, awards: awardsFor(w.title, w.authors) });
}

// ---- 2. Theme profile --------------------------------------------------------------------------
// Two signals per theme:
//  * liking: does the reader rate books with this theme above THEIR OWN average? Votes are centred on the
//    reader's mean rating (Vikash averages ~4.1, so a 4★ is neutral, not positive). DNF = -1, paused = -0.4,
//    finished-unrated = 0, to-read = +0.1 (mild interest). Shrunk toward 0 with K pseudo-books.
//  * presence: how much of what they actually read carries the theme (choosing to read it is a signal too).
const consumed = lib.filter(w => w.consumed);
const rated = consumed.filter(w => w.rating != null);
const mean = rated.reduce((s, w) => s + w.rating, 0) / rated.length;
function weight(w) {
  if (w.status === 'dnf') return -1;
  if (w.status === 'paused') return -0.4;
  if (w.status === 'read') return w.rating != null ? (w.rating - mean) : 0;
  if (w.status === 'to-read' || w.status === 'shelved') return 0.1;
  return 0; // currently reading
}
const profile = new Map();
for (const w of lib) {
  const wt = weight(w);
  for (const t of w.tags.themes.keys()) {
    const p = profile.get(t) ?? { theme: t, sum: 0, n: 0, read: 0, books: [] };
    p.sum += wt; p.n += 1; if (w.consumed) p.read += 1;
    p.books.push({ title: w.title, rating: w.rating, status: w.status, wt });
    profile.set(t, p);
  }
}
const K = 3;
for (const p of profile.values()) {
  p.liking = p.sum / (p.n + K);
  p.presence = p.read / consumed.length;
  p.affinity = p.liking + p.presence;
  p.books.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
}
const ranked = [...profile.values()].sort((a, b) => b.affinity - a.affinity);

// ---- 3. Candidate pool from Open Library subject searches ----------------------------------------
// Queries come from the reader's top themes plus combinations that fit their niches.
const THEME_QUERIES = {
  'sci-fi': ['science fiction'], 'space-opera': ['space opera'], 'hard-sf': ['hard science fiction'],
  'fantasy': ['fantasy'], 'epic-fantasy': ['fiction, fantasy, epic'], 'myth-retelling': ['greek mythology'],
  'lgbtq': ['LGBTQ novels', 'LGBTQ science fiction & fantasy', 'LGBTQ historical fiction'],
  'mlm': ['gay men', 'm m romance', 'gay fiction'], 'wlw': ['lesbians'], 'sports-romance': ['sports romance'],
  'literary': ['fiction, literary'], 'historical': ['fiction, historical'], 'cn-fantasy': ['danmei', 'xianxia'],
  'dystopian': ['dystopias'], 'coming-of-age': ['coming of age'], 'campus': ['college students'],
  'genre-award': ['hugo award winner', 'nebula award winner'], 'queer-award': ['lambda literary award winner', 'stonewall book awards'],
  'award-winner': ['award:hugo_award=novel'], 'literary-award': ['booker prize winner'],
};
const top = ranked.filter(p => p.read >= 3).slice(0, 14);
// Always include the niche that motivated Riffle (SF with gay leads), so it can be evaluated directly.
const queries = [...new Set([...top.flatMap(p => THEME_QUERIES[p.theme] ?? []), 'hard science fiction', 'space opera', 'danmei'])];
const cc = cache(dir + 'ol-candidates.json');
for (const q of queries) if (!cc.get(q)) { cc.set(q, await searchSubject(q, { limit: 100 })); cc.save(); }

// ---- 4. Exclusion: never recommend anything already on any shelf --------------------------------
const shelfKeys = new Set(), shelfOl = new Set(), consumedSeries = [];
for (const w of lib) {
  for (const a of w.authors) shelfKeys.add(titleKey(w.title) + '|' + surname(a));
  if (w.olKey) shelfOl.add(w.olKey);
  consumedSeries.push({ prefix: titleKey(w.title), authors: w.authors.map(surname) });
}
const onShelf = d => shelfOl.has(d.key) || (d.author_name ?? []).some(a => shelfKeys.has(titleKey(d.title) + '|' + surname(a)))
  // other volumes / omnibus editions of a series already read (e.g. "Heaven Official's Blessing Vol. 2")
  // and title-prefix matches either way: "Picture of Dorian Gray" vs "...and Other Writings", or other volumes
  // of a multi-volume work already on a shelf ("Heaven Official's Blessing Vol. 2")
  || consumedSeries.some(s => { const t = titleKey(d.title); return (t.startsWith(s.prefix) || s.prefix.startsWith(t))
       // long distinctive titles match even when OL has the author wrong (it lists "Mo Dao Zu Shi" as an author)
       && ((d.author_name ?? []).some(a => s.authors.includes(surname(a))) || s.prefix.split(' ').length >= 3); });

// ---- 5. Score candidates -----------------------------------------------------------------------
const pool = new Map();
for (const q of queries) for (const d of cc.get(q) ?? []) if (!pool.has(d.key)) pool.set(d.key, d);
const cands = [];
let excluded = 0;
for (const d of pool.values()) {
  if (onShelf(d)) { excluded++; continue; }
  const t = tag({ subjects: d.subject ?? [], awards: awardsFor(d.title, d.author_name) });
  if (t.themes.size < 3) continue;                       // too thinly tagged to explain
  // Forms Vikash doesn't read at all (no poetry, plays or anthologies on any shelf).
  if ((d.subject ?? []).some(x => /poetry|poems|^drama$|plays|anthologies/i.test(x)) || t.awards.some(a => /Poetry|Drama|Anthology/.test(a.category ?? ''))) continue;
  if ((d.ratings_count ?? 0) < 5 && !t.themes.has('award-winner')) continue; // obscure + unvetted
  cands.push({ d, t });
}
// Rarer themes in the pool carry more signal (a pool full of "fantasy" makes fantasy uninformative).
const df = new Map();
for (const { t } of cands) for (const k of t.themes.keys()) df.set(k, (df.get(k) ?? 0) + 1);
const idf = k => Math.log(1 + cands.length / (df.get(k) ?? 1));
function score({ d, t }) {
  const parts = [];
  for (const k of t.themes.keys()) {
    const p = profile.get(k);
    if (!p || p.read < 3) continue; // not enough of your own history to say anything
    // liking (rated above your average) drives the score; presence (you read a lot of it) is a mild boost
    parts.push({ theme: k, v: (p.liking + 0.3 * p.presence) * idf(k) * (SOFT.has(k) ? 0.5 : 1), evidence: t.themes.get(k) });
  }
  const quality = d.ratings_count ? (((d.ratings_average ?? 3) - 3.5) * Math.min(1, d.ratings_count / 50)) * 0.3 : 0;
  parts.sort((a, b) => b.v - a.v);
  // Only the 4 strongest matches count: classics with 60 subject headings shouldn't win on volume.
  const s = parts.slice(0, 4).reduce((x, p) => x + p.v, 0) + parts.filter(p => p.v < 0).reduce((x, p) => x + p.v, 0) + quality;
  return { s, parts, quality };
}
const perAuthor = new Map();
const scored = cands.map(c => ({ ...c, ...score(c) })).sort((a, b) => b.s - a.s)
  .filter(r => { const a = surname(r.d.author_name?.[0]); perAuthor.set(a, (perAuthor.get(a) ?? 0) + 1); return perAuthor.get(a) <= 2; });

// Reasons: top themes, each backed by the reader's own best-rated books that carry it.
function because(parts, n = 3) {
  return parts.filter(p => p.v > 0).slice(0, n).map(p => {
    const prof = profile.get(p.theme);
    const ex = prof.books.filter(b => b.status === 'read' && b.rating >= mean).slice(0, 2).map(b => `${b.title}${b.rating ? ` ${b.rating}★` : ''}`);
    return `${LABELS[p.theme]} (${prof.read} of your books, e.g. ${ex.join(', ')})`;
  });
}
const warnings = parts => parts.filter(p => p.v < 0).map(p => `${LABELS[p.theme]} (mixed history)`);

// ---- 6. Write results ----------------------------------------------------------------------------
const out = {
  readerMeanRating: +mean.toFixed(2),
  profile: ranked.map(p => ({ theme: p.theme, label: LABELS[p.theme], affinity: +p.affinity.toFixed(3), liking: +p.liking.toFixed(3), presence: +p.presence.toFixed(3), books: p.read,
    avgRating: +(p.books.filter(b => b.rating).reduce((s, b, _, a) => s + b.rating / a.length, 0)).toFixed(2) || null,
    top: p.books.slice(0, 3).map(b => b.title) })),
  pool: { queries, fetched: pool.size, excludedAsOnShelf: excluded, scored: scored.length },
  recs: scored.slice(0, 25).map(r => ({ title: r.d.title, author: r.d.author_name?.[0], year: r.d.first_publish_year, olKey: r.d.key,
    score: +r.s.toFixed(3), because: because(r.parts), caution: warnings(r.parts),
    themes: [...r.t.themes.keys()], olRating: r.d.ratings_average ? `${r.d.ratings_average.toFixed(2)} (${r.d.ratings_count})` : null })),
  tbr: lib.filter(w => w.status === 'to-read').map(w => ({ w, ...score({ d: { ratings_count: 0 }, t: w.tags }) }))
    .sort((a, b) => b.s - a.s).slice(0, 10).map(r => ({ title: r.w.title, score: +r.s.toFixed(3), because: because(r.parts, 2) })),
  niche: Object.fromEntries([['sci-fi', 'mlm'], ['hard-sf', 'mlm'], ['sci-fi', 'mlm', 'genre-award'], ['historical', 'mlm'], ['fantasy', 'mlm']]
    .map(combo => [combo.join(' + '), scored.filter(r => combo.every(k => r.t.themes.has(k))).slice(0, 6)
      .map(r => `${r.d.title} (${r.d.author_name?.[0]}, ${r.d.first_publish_year})`)])),
};
writeFileSync(dir + 'results.json', JSON.stringify(out, null, 1));
// Leakage check: no recommendation may be on any shelf.
const leaks = out.recs.filter(r => onShelf({ key: r.olKey, title: r.title, author_name: [r.author] }));
console.log('leaks', leaks.length, '| pool', out.pool);
console.log('\nPROFILE mean', out.readerMeanRating); out.profile.slice(0, 30).forEach(p => console.log(p.affinity.toFixed(2), p.liking.toFixed(2), p.presence.toFixed(2), p.books, p.avgRating, p.label, '|', p.top.join('; ')));
console.log('\nNEGATIVE'); out.profile.filter(p => p.liking < 0).forEach(p => console.log(p.affinity.toFixed(2), p.books, p.label, '|', p.top.join('; ')));
console.log('\nRECS'); out.recs.forEach(r => console.log(r.score, r.title, '-', r.author, r.year, r.olRating, '\n    ', r.because.join(' | '), r.caution.length ? ' !! ' + r.caution.join(', ') : ''));
console.log('\nTBR'); out.tbr.forEach(r => console.log(r.score, r.title, '|', r.because.join(' | ')));
console.log('\nNICHE'); console.log(out.niche);
