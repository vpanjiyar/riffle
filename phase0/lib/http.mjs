// Polite cached JSON fetch: one request per ~350ms (Open Library asks for <=3/s with a User-Agent).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const UA = 'riffle-phase0/0.1 (personal book-recs prototype; github.com/vpanjiyar/riffle)';
let last = 0;
export function cache(path) {
  const store = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
  return { get: k => store[k], set: (k, v) => { store[k] = v; }, save: () => writeFileSync(path, JSON.stringify(store)) };
}
export async function getJson(url, { minGapMs = 350, headers = {} } = {}) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const wait = last + minGapMs - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    last = Date.now();
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json', ...headers } });
      if (res.ok) return await res.json();
      if (res.status === 404) return null;
      if (res.status !== 429 && res.status < 500) throw new Error(`${res.status} ${url}`);
    } catch (e) { if (attempt === 3) throw e; }
    await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
  }
}
