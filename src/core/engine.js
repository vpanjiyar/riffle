// Theme profile + recommendation scoring (ported from phase0/recommend.mjs, now pure and re-runnable
// in the browser so swipes and boost/mute settings re-rank the deck instantly).
import { tag, LABELS, SOFT } from './themes.js';
import { textKey } from './normalize.js';

export { LABELS };
export const surname = a => textKey(a ?? '').split(' ').pop();
export const titleKey = t => textKey((t ?? '').split(/:\s|\s\(|\s--\s/)[0]).replace(/^(the|a|an) /, '');

export function makeAwardLookup(awardList) {
  const idx = new Map();
  for (const e of awardList) for (const a of e.authors) idx.set(titleKey(e.title) + '|' + surname(a), e);
  return (title, authors = []) => authors.map(a => idx.get(titleKey(title) + '|' + surname(a))).find(Boolean)?.awards ?? [];
}

// ---- Library ------------------------------------------------------------------------------------
export function tagLibrary(lib, olWorks, awardsFor) {
  return lib.map(w => {
    const ol = olWorks[w.key];
    const subjects = ol?.subject ?? [];
    return { ...w, olKey: ol?.key ?? null, cover: ol?.cover_i ?? null, firstYear: ol?.first_publish_year ?? null,
      tags: tag({ subjects, awards: awardsFor(w.title, w.authors) }) };
  });
}

// ---- Profile ------------------------------------------------------------------------------------
// liking: rated above the reader's OWN mean (DNF -1, paused -0.4, to-read +0.1), shrunk with K pseudo-books.
// presence: share of what they actually read. Swipes count too: a "want" is like a book rated a bit above
// average, a "not for me" a mild negative. They never count as reading history (presence / threshold).
const K = 3;
export const SWIPE_WEIGHT = { want: 0.5, pass: -0.3 };
export function buildProfile(lib, feedback = {}) {
  const consumed = lib.filter(w => w.consumed);
  const rated = consumed.filter(w => w.rating != null);
  const mean = rated.length ? rated.reduce((s, w) => s + w.rating, 0) / rated.length : 3.5;
  const weight = w => w.status === 'dnf' ? -1 : w.status === 'paused' ? -0.4
    : w.status === 'read' ? (w.rating != null ? w.rating - mean : 0)
    : (w.status === 'to-read' || w.status === 'shelved') ? 0.1 : 0;
  const profile = new Map();
  const get = t => profile.get(t) ?? (profile.set(t, { theme: t, label: LABELS[t] ?? t, sum: 0, n: 0, read: 0, books: [], wants: 0, passes: 0 }), profile.get(t));
  for (const w of lib) {
    const wt = weight(w);
    for (const t of w.tags.themes.keys()) {
      const p = get(t);
      p.sum += wt; p.n += 1; if (w.consumed) p.read += 1;
      p.books.push({ title: w.title, rating: w.rating, status: w.status });
    }
  }
  for (const f of Object.values(feedback)) for (const t of f.themes ?? []) {
    const p = get(t); p.sum += SWIPE_WEIGHT[f.verdict] ?? 0; p.n += 1;
    if (f.verdict === 'want') p.wants++; else p.passes++;
  }
  for (const p of profile.values()) {
    p.liking = p.sum / (p.n + K);
    p.presence = consumed.length ? p.read / consumed.length : 0;
    p.affinity = p.liking + p.presence;
    const rs = p.books.filter(b => b.rating != null);
    p.avgRating = rs.length ? rs.reduce((s, b) => s + b.rating, 0) / rs.length : null;
    p.books.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  }
  const ranked = [...profile.values()].sort((a, b) => b.affinity - a.affinity);
  return { mean, consumed: consumed.length, profile, ranked };
}

// ---- Candidate queries --------------------------------------------------------------------------
export const THEME_QUERIES = {
  'sci-fi': ['science fiction'], 'space-opera': ['space opera'], 'hard-sf': ['hard science fiction'],
  'ai-tech': ['artificial intelligence'], 'fantasy': ['fantasy'], 'epic-fantasy': ['fiction, fantasy, epic'],
  'myth-retelling': ['greek mythology'], 'dystopian': ['dystopias'], 'romance': ['romance'],
  'lgbtq': ['LGBTQ novels', 'LGBTQ science fiction & fantasy', 'LGBTQ historical fiction'],
  'mlm': ['gay men', 'm m romance', 'gay fiction'], 'wlw': ['lesbians'], 'gender': ['gender identity'],
  'sports-romance': ['sports romance'], 'literary': ['fiction, literary'], 'historical': ['fiction, historical'],
  'mystery-thriller': ['mystery'], 'horror': ['horror'], 'satire-humor': ['satire'],
  'cn-fantasy': ['danmei', 'xianxia'], 'coming-of-age': ['coming of age'], 'campus': ['college students'],
  'war-military': ['war stories'], 'young-adult': ['young adult fiction'], 'east-asian': ['chinese fiction'],
  'black-lives': ['african american fiction'], 'migration': ['immigrants'], 'family': ['family sagas'],
  'contemporary': ['contemporary romance'], 'friendship': ['friendship'],
  'genre-award': ['hugo award winner', 'nebula award winner'], 'queer-award': ['lambda literary award winner', 'stonewall book awards'],
  'award-winner': ['award:hugo_award=novel'], 'literary-award': ['booker prize winner'],
};
export function candidateQueries({ ranked }, prefs = {}) {
  const top = ranked.filter(p => p.read >= 3 && prefs[p.theme] !== 'mute').slice(0, 14).map(p => p.theme);
  const boosted = Object.keys(prefs).filter(t => prefs[t] === 'boost');
  return [...new Set([...top, ...boosted].flatMap(t => THEME_QUERIES[t] ?? []))];
}

// ---- Exclusion: never recommend anything already on any shelf ----------------------------------
export function makeShelfCheck(lib) {
  const keys = new Set(), ol = new Set(), series = [];
  for (const w of lib) {
    for (const a of w.authors) keys.add(titleKey(w.title) + '|' + surname(a));
    if (w.olKey) ol.add(w.olKey);
    series.push({ prefix: titleKey(w.title), authors: w.authors.map(surname) });
  }
  return d => ol.has(d.key) || (d.author_name ?? []).some(a => keys.has(titleKey(d.title) + '|' + surname(a)))
    // other volumes / omnibus editions of a series already on a shelf, title prefix either way; long
    // distinctive titles match even when OL has the author wrong (it lists "Mo Dao Zu Shi" as an author)
    || series.some(s => { const t = titleKey(d.title); return t && s.prefix && (t.startsWith(s.prefix) || s.prefix.startsWith(t))
      && ((d.author_name ?? []).some(a => s.authors.includes(surname(a))) || s.prefix.split(' ').length >= 3); });
}

// ---- Candidates ---------------------------------------------------------------------------------
export function buildCandidates(candCache, queries, lib, awardsFor) {
  const onShelf = makeShelfCheck(lib);
  const pool = new Map();
  for (const q of queries) for (const d of candCache[q] ?? []) if (d?.key && !pool.has(d.key)) pool.set(d.key, d);
  const out = [];
  for (const d of pool.values()) {
    if (onShelf(d)) continue;
    const t = tag({ subjects: d.subject ?? [], awards: awardsFor(d.title, d.author_name) });
    if (t.themes.size < 3) continue; // too thinly tagged to explain
    if ((d.subject ?? []).some(x => /poetry|poems|^drama$|plays|anthologies/i.test(x)) || t.awards.some(a => /Poetry|Drama|Anthology/.test(a.category ?? ''))) continue;
    if ((d.ratings_count ?? 0) < 5 && !t.themes.has('award-winner')) continue; // obscure + unvetted
    out.push({ d, t });
  }
  // Rarer themes in the pool carry more signal.
  const df = new Map();
  for (const { t } of out) for (const k of t.themes.keys()) df.set(k, (df.get(k) ?? 0) + 1);
  const idf = k => Math.log(1 + out.length / (df.get(k) ?? 1));
  return { list: out, idf };
}

// prefs: { theme: 'boost' | 'mute' }. Muted themes hide the book; boosted ones count double
// (and count at all even with little reading history).
export function scoreCandidate({ d, t }, prof, idf, prefs = {}) {
  const parts = [];
  for (const k of t.themes.keys()) {
    if (prefs[k] === 'mute') return null;
    const p = prof.profile.get(k), boost = prefs[k] === 'boost';
    const known = p && p.read >= 3;
    if (!known && !boost) continue;
    let v = known ? (p.liking + 0.3 * p.presence) * idf(k) * (SOFT.has(k) ? 0.5 : 1) : 0;
    if (boost) v = (Math.max(v, 0) + 0.25 * idf(k)) * 2;
    parts.push({ theme: k, v, boost, evidence: t.themes.get(k) });
  }
  const quality = d.ratings_count ? (((d.ratings_average ?? 3) - 3.5) * Math.min(1, d.ratings_count / 50)) * 0.3 : 0;
  parts.sort((a, b) => b.v - a.v);
  // Only the 4 strongest matches count: classics with 60 subject headings shouldn't win on volume.
  const s = parts.slice(0, 4).reduce((x, p) => x + p.v, 0) + parts.filter(p => p.v < 0).reduce((x, p) => x + p.v, 0) + quality;
  return { s, parts };
}

// Reasons for a card: the strongest themes, each backed by the reader's own best-rated books.
export function reasons(parts, prof, n = 3) {
  return parts.filter(p => p.v > 0).slice(0, n).map(p => {
    const pr = prof.profile.get(p.theme);
    return {
      theme: p.theme, label: LABELS[p.theme] ?? p.theme, boost: p.boost, evidence: p.evidence ?? [],
      yourBooks: pr?.read ?? 0, avgRating: pr?.avgRating ?? null,
      examples: (pr?.books ?? []).filter(b => b.status === 'read' && b.rating >= prof.mean).slice(0, 2),
    };
  });
}

// Rank the deck. Default "mix" caps two books per author and avoids three cards in a row led by the
// same theme, so the deck blends your best niches instead of serving one in a block.
export function rankDeck(cands, prof, idf, { prefs = {}, feedback = {}, niche = [] } = {}) {
  const scored = [];
  for (const c of cands) {
    if (feedback[c.d.key]) continue;
    if (niche.length && !niche.every(k => c.t.themes.has(k))) continue;
    const r = scoreCandidate(c, prof, idf, prefs);
    if (!r || r.s <= 0 && !niche.length) continue;
    scored.push({ ...c, ...r });
  }
  scored.sort((a, b) => b.s - a.s);
  const perAuthor = new Map();
  const capped = scored.filter(r => { const a = surname(r.d.author_name?.[0]); perAuthor.set(a, (perAuthor.get(a) ?? 0) + 1); return perAuthor.get(a) <= 2; });
  if (niche.length) return capped;
  const out = [], rest = [...capped];
  while (rest.length) {
    const recent = out.slice(-2).map(r => r.parts[0]?.theme);
    let i = rest.findIndex((r, j) => j < 8 && !(recent.length === 2 && recent.every(t => t === r.parts[0]?.theme)));
    if (i < 0) i = 0;
    out.push(rest.splice(i, 1)[0]);
  }
  return out;
}

// Niche chips: themes you read enough of and like, plus anything boosted.
export function nicheOptions(prof, prefs = {}) {
  return prof.ranked.filter(p => prefs[p.theme] !== 'mute' && ((p.read >= 3 && p.liking > 0) || prefs[p.theme] === 'boost')).slice(0, 10);
}
