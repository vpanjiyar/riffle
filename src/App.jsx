import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePersistent, clearAll } from './core/store.js';
import { findWork, searchSubject } from './core/openlibrary.js';
import {
  makeAwardLookup, tagLibrary, buildProfile, candidateQueries, buildCandidates, rankDeck, reasons, nicheOptions,
} from './core/engine.js';
import ImportPage from './components/ImportPage.jsx';
import DeckPage from './components/DeckPage.jsx';
import ThemesPage from './components/ThemesPage.jsx';
import SavedPage from './components/SavedPage.jsx';
import LibraryPage from './components/LibraryPage.jsx';

export default function App() {
  const [library, setLibrary] = usePersistent('library', null);        // normalized works from the export
  const [importInfo, setImportInfo] = usePersistent('importInfo', null);
  const [olWorks, setOlWorks] = usePersistent('olWorks', {});          // work key -> Open Library doc (or null)
  const [candCache, setCandCache] = usePersistent('candidates', {});   // subject query -> docs
  const [feedback, setFeedback] = usePersistent('feedback', {});       // OL key -> swipe
  const [prefs, setPrefs] = usePersistent('themePrefs', {});           // theme -> 'boost' | 'mute'
  const [niche, setNiche] = usePersistent('niche', []);
  const [tab, setTab] = useState('deck');
  const [awards, setAwards] = useState(null);
  const [sync, setSync] = useState(null);   // { label, done, total } while fetching
  const [syncError, setSyncError] = useState(null);
  const [syncTick, setSyncTick] = useState(0); // re-checks for missing work after each sync pass
  const lastSwipe = useRef([]);

  useEffect(() => { fetch('/data/awards.json').then(r => r.json()).then(setAwards).catch(() => setAwards([])); }, []);
  const awardsFor = useMemo(() => makeAwardLookup(awards ?? []), [awards]);

  const lib = useMemo(() => library && awards ? tagLibrary(library, olWorks, awardsFor) : null, [library, olWorks, awardsFor, awards]);
  const prof = useMemo(() => lib ? buildProfile(lib, feedback) : null, [lib, feedback]);
  // Candidate queries follow your reading profile (not swipes, so the pool doesn't churn while you swipe).
  const baseProf = useMemo(() => lib ? buildProfile(lib) : null, [lib]);
  const queries = useMemo(() => baseProf ? candidateQueries(baseProf, prefs) : [], [baseProf, prefs]);
  const missingWorks = useMemo(() => (library ?? []).filter(w => !(w.key in olWorks)), [library, olWorks]);
  const missingQueries = useMemo(() => queries.filter(q => !(q in candCache)), [queries, candCache]);

  // ---- Background sync: look up your books on Open Library, then fetch candidate pools ---------------
  const running = useRef(false);
  useEffect(() => {
    if (running.current || !library || !awards || syncError) return;
    const works = missingWorks, qs = missingQueries;
    if (!works.length && !qs.length) return;
    running.current = true;
    (async () => {
      try {
        if (works.length) {
          let i = 0;
          for (const w of works) {
            setSync({ label: 'Finding your books on Open Library', done: library.length - works.length + i, total: library.length });
            const doc = await findWork({ title: w.title.split(/:\s/)[0], author: w.authors[0], isbns: w.ids });
            setOlWorks(prev => ({ ...prev, [w.key]: doc }));
            i++;
          }
        } else {
          let i = 0;
          for (const q of qs) {
            setSync({ label: `Gathering books that match (${q})`, done: i, total: qs.length });
            const docs = await searchSubject(q, { limit: 100 });
            setCandCache(prev => ({ ...prev, [q]: docs }));
            i++;
          }
        }
      } catch (e) {
        console.error(e);
        setSyncError('Open Library did not answer. Check your connection and try again.');
      } finally {
        running.current = false;
        setSync(null);
        setSyncTick(t => t + 1);
      }
    })();
  }, [library, awards, missingWorks, missingQueries, syncError, syncTick, setOlWorks, setCandCache]);

  // ---- Deck --------------------------------------------------------------------------------------------
  const cands = useMemo(() => lib ? buildCandidates(candCache, queries, lib, awardsFor) : { list: [], idf: () => 0 }, [lib, candCache, queries, awardsFor]);
  const activeNiche = useMemo(() => niche.filter(t => prefs[t] !== 'mute'), [niche, prefs]);
  const deck = useMemo(() => prof ? rankDeck(cands.list, prof, cands.idf, { prefs, feedback, niche: activeNiche }) : [], [cands, prof, prefs, feedback, activeNiche]);
  const niches = useMemo(() => prof ? nicheOptions(baseProf, prefs) : [], [prof, baseProf, prefs]);
  const cards = useMemo(() => deck.slice(0, 3).map(r => ({ ...r, why: reasons(r.parts, prof) })), [deck, prof]);

  const swipe = useCallback((card, verdict) => {
    const d = card.d;
    lastSwipe.current.push(d.key);
    setFeedback(prev => ({ ...prev, [d.key]: {
      verdict, at: new Date().toISOString(), key: d.key, title: d.title, author: d.author_name?.[0] ?? null,
      year: d.first_publish_year ?? null, cover: d.cover_i ?? null, themes: [...card.t.themes.keys()],
      why: card.why.map(w => w.label),
    } }));
  }, [setFeedback]);
  const undo = useCallback(() => {
    const k = lastSwipe.current.pop();
    if (k) setFeedback(prev => { const n = { ...prev }; delete n[k]; return n; });
  }, [setFeedback]);
  const setVerdict = useCallback((key, verdict) => setFeedback(prev => {
    const n = { ...prev };
    if (verdict) n[key] = { ...n[key], verdict }; else delete n[key];
    return n;
  }), [setFeedback]);

  const setPref = useCallback((t, v) => setPrefs(p => { const n = { ...p }; if (n[t] === v) delete n[t]; else n[t] = v; return n; }), [setPrefs]);
  const topThemes = useMemo(() => prof ? prof.ranked.filter(p => p.read >= 3 && p.liking > 0).slice(0, 5) : [], [prof]);

  const onImported = (parsed) => {
    setLibrary(parsed.works);
    setImportInfo({ source: parsed.source, rows: parsed.rows, works: parsed.works.length, at: new Date().toISOString() });
    setSyncError(null);
    setTab('deck');
  };
  const startOver = () => { clearAll(); location.reload(); };

  if (!library) return <Shell><ImportPage onImported={onImported} /></Shell>;

  const ready = lib && !missingWorks.length;
  const saved = Object.values(feedback).filter(f => f.verdict === 'want');
  return (
    <Shell tab={tab} setTab={setTab} savedCount={saved.length}>
      {syncError && <div className="banner">{syncError} <button className="link" onClick={() => setSyncError(null)}>Try again</button></div>}
      {tab === 'deck' && (
        <DeckPage ready={ready} sync={sync} cards={cards} remaining={deck.length} niches={niches} niche={activeNiche}
          setNiche={setNiche} onSwipe={swipe} onUndo={undo} canUndo={lastSwipe.current.length > 0}
          mean={prof?.mean ?? 3.5} shelfCount={prof?.consumed ?? 0} topThemes={topThemes} prefs={prefs} setPref={setPref}
          openThemes={() => setTab('themes')} />
      )}
      {tab === 'themes' && prof && <ThemesPage prof={prof} prefs={prefs} setPref={setPref} sync={sync} />}
      {tab === 'saved' && <SavedPage feedback={feedback} setVerdict={setVerdict} />}
      {tab === 'library' && (
        <LibraryPage info={importInfo} lib={lib} olWorks={olWorks} candidates={cands.list.length} sync={sync}
          onImported={onImported} onStartOver={startOver} />
      )}
    </Shell>
  );
}

function Shell({ children, tab, setTab, savedCount }) {
  const tabs = [['deck', 'For you'], ['themes', 'What you love'], ['saved', `My list${savedCount ? ` · ${savedCount}` : ''}`], ['library', 'Your shelves']];
  return (
    <div className="app">
      <header className="site-header">
        <div className="brand">Riffle</div>
        {setTab && (
          <nav>
            {tabs.map(([k, label]) => (
              <button key={k} className={tab === k ? 'tab active' : 'tab'} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>{label}</button>
            ))}
          </nav>
        )}
      </header>
      <main>{children}</main>
    </div>
  );
}
