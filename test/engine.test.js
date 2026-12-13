// Runs the engine on a real export when one is available locally (never committed):
//   RIFFLE_DATA=path/to/phase0/data RIFFLE_CSV=path/to/export.csv npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parseLibraryCsv } from '../src/core/normalize.js';
import { makeAwardLookup, tagLibrary, buildProfile, candidateQueries, buildCandidates, rankDeck, makeShelfCheck, reasons } from '../src/core/engine.js';

const dir = process.env.RIFFLE_DATA, csv = process.env.RIFFLE_CSV;
const have = dir && csv && existsSync(csv);

test('Goodreads CSV is recognised', () => {
  const text = 'Book Id,Title,Author,Additional Authors,ISBN,ISBN13,My Rating,Exclusive Shelf,Bookshelves\n1,"Dune (Dune, #1)",Frank Herbert,,"=""0441013597""","=""9780441013593""",5,read,\n2,Gideon the Ninth,Tamsyn Muir,,,,0,to-read,\n3,Some Book,A Person,,,,0,read,dnf\n';
  const { source, works } = parseLibraryCsv(text);
  assert.equal(source, 'Goodreads');
  assert.equal(works.length, 3);
  assert.equal(works[0].title, 'Dune (Dune');  // series suffix handling is shared with StoryGraph
  assert.equal(works[0].rating, 5);
  assert.deepEqual(works[0].ids, ['9780441013593']);
  assert.equal(works[2].status, 'dnf');
});

test('real export: deck never contains shelved books', { skip: !have }, () => {
  const read = f => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  const awardsFor = makeAwardLookup(read('awards.json'));
  const lib = tagLibrary(parseLibraryCsv(readFileSync(csv, 'utf8')).works, read('ol-works.json'), awardsFor);
  const prof = buildProfile(lib);
  const qs = candidateQueries(prof);
  const { list, idf } = buildCandidates(read('ol-candidates.json'), qs, lib, awardsFor);
  const deck = rankDeck(list, prof, idf);
  const onShelf = makeShelfCheck(lib);
  assert.ok(deck.length > 20, `deck has ${deck.length}`);
  assert.equal(deck.filter(r => onShelf(r.d)).length, 0);
  console.log('works', lib.length, 'queries', qs.length, 'cands', list.length, 'deck', deck.length);
  for (const r of deck.slice(0, 12)) console.log(r.s.toFixed(2), r.d.title, '-', r.d.author_name?.[0], '|', reasons(r.parts, prof).map(x => x.label).join(', '));
  const muted = rankDeck(list, prof, idf, { prefs: { historical: 'mute' } });
  assert.equal(muted.filter(r => r.t.themes.has('historical')).length, 0);
  const niche = rankDeck(list, prof, idf, { niche: ['sci-fi', 'mlm'] });
  console.log('sci-fi + mlm:', niche.slice(0, 6).map(r => r.d.title).join('; '));
});
