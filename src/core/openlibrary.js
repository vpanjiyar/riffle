// Open Library lookups from the browser. One request per ~350ms (OL asks for <=3/s).
import { textKey } from './normalize.js';

export const FIELDS = 'key,title,author_name,first_publish_year,subject,ratings_average,ratings_count,cover_i,language';
const api = params => 'https://openlibrary.org/search.json?' + new URLSearchParams({ fields: FIELDS, ...params });

let last = 0;
async function getJson(url, minGapMs = 350) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const wait = last + minGapMs - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    last = Date.now();
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (res.ok) return await res.json();
      if (res.status === 404) return null;
      if (res.status !== 429 && res.status < 500) throw new Error(`${res.status} ${url}`);
    } catch (e) { if (attempt === 3) throw e; }
    await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
  }
}

// Keep only what the app uses, so the local cache stays small.
const slim = d => d && ({
  key: d.key, title: d.title, author_name: d.author_name?.slice(0, 3), first_publish_year: d.first_publish_year,
  subject: d.subject?.slice(0, 80), ratings_average: d.ratings_average, ratings_count: d.ratings_count,
  cover_i: d.cover_i, ...(d.matchedBy ? { matchedBy: d.matchedBy } : {}),
});

const lastName = s => textKey(s).split(' ').pop();
// A search hit is accepted only if title and an author surname actually match (OL fuzzy search drifts).
function plausible(doc, title, author) {
  const t = textKey(doc.title ?? ''), want = textKey(title);
  const titleOk = t === want || t.startsWith(want) || want.startsWith(t);
  const authorOk = !author || (doc.author_name ?? []).some(a => lastName(a) === lastName(author) || textKey(a).includes(lastName(author)));
  return titleOk && authorOk;
}

// Find the Open Library work for a library entry: each ISBN, then title + author, then fuzzy.
export async function findWork({ title, author, isbns = [] }) {
  for (const isbn of isbns.slice(0, 3)) {
    const r = await getJson(api({ q: `isbn:${isbn}`, limit: 1 }));
    const d = r?.docs?.[0];
    if (d && plausible(d, title, author)) return slim({ ...d, matchedBy: 'isbn' });
  }
  const r = await getJson(api({ title, author: author ?? '', limit: 5 }));
  const d = (r?.docs ?? []).filter(d => plausible(d, title, null))
    .sort((a, b) => (b.subject?.length ?? 0) - (a.subject?.length ?? 0))[0];
  if (d) return slim({ ...d, matchedBy: 'title+author' });
  const r2 = await getJson(api({ q: `${title} ${author ?? ''}`, limit: 5 }));
  const d2 = r2?.docs?.find(d => plausible(d, title, author));
  return d2 ? slim({ ...d2, matchedBy: 'fuzzy' }) : null;
}

export async function searchSubject(subject, { limit = 100, sort = 'rating' } = {}) {
  const r = await getJson(api({ q: `subject:"${subject}"`, sort, limit }));
  return (r?.docs ?? []).map(slim);
}

export const coverUrl = (id, size = 'M') => id ? `https://covers.openlibrary.org/b/id/${id}-${size}.jpg` : null;
export const workUrl = key => key ? `https://openlibrary.org${key}` : null;
