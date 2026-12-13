// Step 5: turn data/results.json into a self-contained page you can open in a browser.
// Usage: node phase0/report.mjs  -> data/report.html (git-ignored: it contains your reading history)
import { fileURLToPath } from 'node:url'; // .pathname breaks on Windows (C:\C:\...)
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('./data/', import.meta.url);
const r = JSON.parse(readFileSync(new URL('results.json', dir), 'utf8'));
const lib = JSON.parse(readFileSync(new URL('library.json', dir), 'utf8'));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const count = (xs, f) => xs.reduce((m, x) => (m[f(x)] = (m[f(x)] ?? 0) + 1, m), {});
const statuses = count(lib, w => w.status);

const themeRows = [...r.profile].filter(p => p.books >= 3).sort((a, b) => b.liking - a.liking).map(p => {
  const w = Math.round(Math.max(0, Math.min(1, (p.liking + 0.4) / 0.8)) * 100);
  return `<tr><td>${esc(p.label)}</td><td class="n">${p.books}</td><td class="n">${p.avgRating ?? ''}</td>
    <td style="white-space:nowrap"><div class="bar"><span style="width:${w}%" class="${p.liking < 0 ? 'neg' : ''}"></span></div> ${p.liking > 0 ? '+' : ''}${p.liking.toFixed(2)}</td>
    <td class="muted">${esc(p.top.join(', '))}</td></tr>`;
}).join('');

const recCards = r.recs.map((x, i) => `<li class="card"><div class="rank">${i + 1}</div><div>
  <div class="title"><a href="https://openlibrary.org${esc(x.olKey)}" target="_blank" rel="noopener">${esc(x.title)}</a></div>
  <div class="muted">${esc(x.author)}${x.year ? ` · ${x.year}` : ''}${x.olRating ? ` · Open Library ${esc(x.olRating)}` : ''}</div>
  <ul class="why">${x.because.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
  ${x.caution.length ? `<div class="warn">Careful: ${esc(x.caution.join(', '))}</div>` : ''}</div></li>`).join('');

const tbr = r.tbr.map(x => `<li><b>${esc(x.title)}</b> <span class="muted">${esc(x.because.join(' · '))}</span></li>`).join('');
const niche = Object.entries(r.niche).map(([k, v]) => `<h3>${esc(k.replace(/mlm/g, 'gay lead').replace(/-/g, ' '))}</h3>
  ${v.length ? `<ul>${v.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : '<p class="muted">Nothing found.</p>'}`).join('');

const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Riffle phase 0 results</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;max-width:960px;margin:2rem auto;padding:0 1rem;color:#1d1d1f;background:#fafafa}
h1{margin-bottom:.2rem}h2{margin-top:2.2rem;border-bottom:1px solid #ddd;padding-bottom:.3rem}
.muted{color:#6b6b70}.n{text-align:right}table{border-collapse:collapse;width:100%}td,th{padding:.35rem .5rem;border-bottom:1px solid #eee;vertical-align:top}
th{text-align:left;font-weight:600}.bar{display:inline-block;width:90px;height:8px;background:#eee;border-radius:4px;vertical-align:middle}
.bar span{display:block;height:100%;background:#4f7cff;border-radius:4px}.bar span.neg{background:#e0675c}
.stats{display:flex;gap:1rem;flex-wrap:wrap}.stat{background:#fff;border:1px solid #e5e5e5;border-radius:8px;padding:.6rem 1rem}.stat b{font-size:1.3rem;display:block}
ol.recs{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:.8rem}
.card{display:flex;gap:.7rem;background:#fff;border:1px solid #e5e5e5;border-radius:10px;padding:.8rem}
.rank{font-weight:700;color:#4f7cff;min-width:1.4rem}.title a{font-weight:600;color:inherit}.why{margin:.4rem 0 0;padding-left:1.1rem;font-size:13px}
.warn{font-size:12px;color:#b4553a;margin-top:.3rem}
</style>
<h1>Riffle phase 0</h1><p class="muted">Built from your StoryGraph export on this computer. Nothing here leaves it.</p>
<div class="stats">
<div class="stat"><b>${lib.length}</b>books on your shelves</div>
<div class="stat"><b>${statuses.read ?? 0}</b>read</div>
<div class="stat"><b>${statuses['to-read'] ?? 0}</b>to read</div>
<div class="stat"><b>${r.readerMeanRating}</b>your average rating</div>
<div class="stat"><b>${r.pool.scored}</b>candidates scored</div>
</div>
<h2>Your themes</h2>
<p class="muted">Liking = how you rate books with this theme compared with your own average (DNF counts against). Themes on at least 3 of your books.</p>
<table><tr><th>Theme</th><th class="n">Books</th><th class="n">Avg</th><th>Liking</th><th>Examples</th></tr>${themeRows}</table>
<h2>Top unread picks</h2><p class="muted">None of these is on any of your shelves. Tags come from Open Library and Wikidata, so some picks are noise.</p>
<ol class="recs">${recCards}</ol>
<h2>From your to-read shelf</h2><ul>${tbr}</ul>
<h2>Niche tests</h2>${niche}
</html>`;
writeFileSync(new URL('report.html', dir), html);
console.log('Wrote', fileURLToPath(new URL('report.html', dir)));
