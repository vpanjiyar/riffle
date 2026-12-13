// Step 2: look up every library work on Open Library and cache its subjects.
// Usage: node phase0/enrich.mjs   (reads data/library.json, writes data/ol-works.json cache)
import { fileURLToPath } from 'node:url'; // .pathname breaks on Windows (C:\C:\...)
import { readFileSync } from 'node:fs';
import { cache } from './lib/http.mjs';
import { findWork } from './lib/openlibrary.mjs';

const dir = fileURLToPath(new URL('./data/', import.meta.url));
const lib = JSON.parse(readFileSync(dir + 'library.json', 'utf8'));
const c = cache(dir + 'ol-works.json');
let n = 0;
for (const w of lib) {
  if (c.get(w.key) !== undefined) continue;
  // For multi-volume works search the series title without the romanized subtitle.
  const title = w.title.split(/:\s/)[0];
  const doc = await findWork({ title, author: w.authors[0], isbns: w.ids });
  c.set(w.key, doc);
  if (++n % 10 === 0) { c.save(); console.log(n, 'looked up'); }
}
c.save();
const vals = lib.map(w => c.get(w.key));
console.log(`found ${vals.filter(Boolean).length}/${lib.length}`, 'by', vals.filter(Boolean).reduce((m, d) => (m[d.matchedBy] = (m[d.matchedBy] ?? 0) + 1, m), {}));
console.log('missing:', lib.filter(w => !c.get(w.key)).map(w => w.title));
