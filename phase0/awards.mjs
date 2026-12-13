// Step 3: award winners + nominees for genre, literary and LGBTQ prizes, from Wikidata.
// Used to tag library books with awards Open Library misses, and as a recommendation candidate pool.
// Usage: node phase0/awards.mjs  -> data/awards.json
// Note: keep these queries plain (VALUES + wdt + rdfs:label). The label service, UNIONs and
// property paths over prize sub-categories all time out on the public endpoint.
import { writeFileSync } from 'node:fs';
import { getJson } from './lib/http.mjs';

export const AWARDS = {
  Q255032: 'Hugo', Q266012: 'Nebula', Q2576795: 'Locus SF', Q607354: 'Locus Fantasy',
  Q708830: 'Arthur C. Clarke', Q1030402: 'Campbell Memorial', Q1341487: 'Philip K. Dick',
  Q4836602: 'BSFA', Q1681198: 'Otherwise (Tiptree)', Q7575278: 'Spectrum',
  Q594550: 'Lambda Literary', Q17006165: 'Ferro-Grumley', Q2005272: 'Stonewall Book',
  Q160082: 'Booker', Q833633: 'Pulitzer Fiction', Q18884: "Women's Prize",
  Q3873144: 'National Book Award', Q1362723: 'Dublin Literary', Q6418326: 'Kitschies',
};
const sparql = async query => (await getJson('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query),
  { minGapMs: 1000, headers: { Accept: 'application/sparql-results+json' } }))?.results?.bindings ?? [];
const id = uri => uri.split('/').pop();

const books = new Map();
for (const [root, prize] of Object.entries(AWARDS)) {
  // Category items (e.g. "Lambda Literary Award for Gay Fiction") hang off the root prize.
  const catRows = await sparql(`SELECT ?p ?l WHERE { ?p wdt:P279|wdt:P361 wd:${root} . OPTIONAL { ?p rdfs:label ?l . FILTER(LANG(?l) = "en") } }`);
  const catLabel = Object.fromEntries(catRows.map(b => [id(b.p.value), b.l?.value]));
  const cats = Object.keys(catLabel).map(q => 'wd:' + q);
  let n = 0;
  for (const [prop, result] of [['P166', 'won'], ['P1411', 'nominated']]) {
    const rows = await sparql(`SELECT ?book ?t ?a ?prize WHERE {
      VALUES ?prize { wd:${root} ${cats.join(' ')} }
      ?book wdt:${prop} ?prize .
      ?book rdfs:label ?t . FILTER(LANG(?t) = "en")
      ?book wdt:P50/rdfs:label ?a . FILTER(LANG(?a) = "en") }`);
    for (const b of rows) {
      const key = id(b.book.value);
      const e = books.get(key) ?? { wikidata: key, title: b.t.value, authors: [], awards: [] };
      if (!e.authors.includes(b.a.value)) e.authors.push(b.a.value);
      const category = catLabel[id(b.prize.value)] ?? null; // e.g. "Lambda Literary Award for Gay Fiction"
      if (!e.awards.some(a => a.prize === prize && a.result === result && a.category === category)) e.awards.push({ prize, result, category });
      books.set(key, e); n++;
    }
  }
  console.log(prize, n);
}
// A win supersedes a nomination for the same prize.
const out = [...books.values()].map(e => ({ ...e, awards: e.awards.filter(a => a.result === 'won' || !e.awards.some(b => b.prize === a.prize && b.category === a.category && b.result === 'won')) }));
writeFileSync(new URL('./data/awards.json', import.meta.url), JSON.stringify(out));
console.log(out.length, 'award-listed works');
