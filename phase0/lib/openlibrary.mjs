import { getJson } from './http.mjs';
import { textKey } from './normalize.mjs';
export const FIELDS = 'key,title,author_name,first_publish_year,subject,ratings_average,ratings_count,want_to_read_count,already_read_count,language,number_of_pages_median';
const api = (params) => 'https://openlibrary.org/search.json?' + new URLSearchParams({ fields: FIELDS, ...params });

const lastName = s => textKey(s).split(' ').pop();
// A search hit is accepted only if title and an author surname actually match (OL fuzzy search can drift).
function plausible(doc, title, author) {
  const t = textKey(doc.title ?? ''), want = textKey(title);
  const titleOk = t === want || t.startsWith(want) || want.startsWith(t);
  const authorOk = !author || (doc.author_name ?? []).some(a => lastName(a) === lastName(author) || textKey(a).includes(lastName(author)));
  return titleOk && authorOk;
}

// Find the Open Library *work* for a library entry: try each ISBN, then title + author.
export async function findWork({ title, author, isbns = [] }) {
  for (const isbn of isbns.slice(0, 3)) {
    const r = await getJson(api({ q: `isbn:${isbn}`, limit: 1 }));
    const d = r?.docs?.[0];
    if (d && plausible(d, title, author)) return { ...d, matchedBy: 'isbn' };
  }
  // OL already filtered by author here (it also knows romanized/native-script variants),
  // so only the title has to match; prefer the best-tagged duplicate record.
  const r = await getJson(api({ title, author: author ?? '', limit: 5 }));
  const d = (r?.docs ?? []).filter(d => plausible(d, title, null))
    .sort((a, b) => (b.subject?.length ?? 0) - (a.subject?.length ?? 0))[0];
  if (d) return { ...d, matchedBy: 'title+author' };
  const r2 = await getJson(api({ q: `${title} ${author ?? ''}`, limit: 5 }));
  const d2 = r2?.docs?.find(d => plausible(d, title, author));
  return d2 ? { ...d2, matchedBy: 'fuzzy' } : null;
}

export async function searchSubject(subject, { limit = 100, sort = 'rating' } = {}) {
  const r = await getJson(api({ q: `subject:"${subject}"`, sort, limit }));
  return r?.docs ?? [];
}
