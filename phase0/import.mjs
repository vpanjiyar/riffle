// Usage: node phase0/import.mjs <storygraph.csv> [out.json]
import { fileURLToPath } from 'node:url'; // .pathname breaks on Windows (C:\C:\...)
import { readFileSync, writeFileSync } from 'node:fs';
import { parseCsv } from './lib/csv.mjs';
import { fromStoryGraphRow, toLibrary } from './lib/normalize.mjs';

const [inPath, outPath = fileURLToPath(new URL('./data/library.json', import.meta.url))] = process.argv.slice(2);
const rows = parseCsv(readFileSync(inPath, 'utf8'));
const entries = rows.map(fromStoryGraphRow);
const lib = toLibrary(entries);
writeFileSync(outPath, JSON.stringify(lib, null, 1));

const count = (xs, f) => xs.reduce((m, x) => (m[f(x)] = (m[f(x)] ?? 0) + 1, m), {});
console.log(`rows ${rows.length} -> works ${lib.length}`);
console.log('row statuses', count(entries, e => e.status));
console.log('work statuses', count(lib, w => w.status));
console.log('ids', count(entries, e => Object.keys(e.ids).sort().join('+') || 'none'));
console.log('ratings', count(entries.filter(e => e.rating), e => e.rating));
console.log('rated works', lib.filter(w => w.rating).length, '| quarter-star rows', entries.filter(e => e.rating && e.rating % 0.5).length);
console.log('multi-volume works:'); lib.filter(w => w.volumes.length > 1).forEach(w => console.log('  ', w.title, 'vols', w.volumes.join(','), 'avg', w.rating));
console.log('merged editions:'); lib.filter(w => w.editions.length > 1 && !w.volumes.length).forEach(w => console.log('  ', w.title, w.editions.length));
console.log('translated', lib.filter(w => w.translated).map(w => w.title));
console.log('alt names', lib.filter(w => w.altNames.length).map(w => w.authors + ' / ' + w.altNames));
