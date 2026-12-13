import Progress from './Progress.jsx';

export default function ThemesPage({ prof, prefs, setPrefs, sync }) {
  const set = (t, v) => setPrefs(p => { const n = { ...p }; if (n[t] === v) delete n[t]; else n[t] = v; return n; });
  const rows = prof.ranked.filter(p => p.read > 0 || prefs[p.theme]);
  const max = Math.max(...rows.map(p => Math.abs(p.affinity)), 0.01);
  return (
    <section className="themes">
      <h1>Your reading themes</h1>
      <p className="lede">
        Worked out from your {prof.consumed} finished, reading and DNF books (your average rating is {prof.mean.toFixed(2)}★, so a book only
        counts in a theme's favour when you rated it above that). Boost a theme to see more of it, mute it to hide books that carry it.
      </p>
      <Progress sync={sync} />
      <ol className="theme-list">
        {rows.map(p => {
          const state = prefs[p.theme];
          return (
            <li key={p.theme} className={state ?? ''}>
              <div className="theme-main">
                <div className="theme-name">{p.label}</div>
                <div className="theme-stats">
                  {p.read} books{p.avgRating ? ` · avg ${p.avgRating.toFixed(1)}★` : ''}
                  {(p.wants || p.passes) ? ` · swipes ${p.wants}♥ ${p.passes}✕` : ''}
                  {p.read < 3 && ' · too few to use yet'}
                </div>
                <div className="affinity"><div className={p.affinity < 0 ? 'neg' : ''} style={{ width: `${Math.round(100 * Math.abs(p.affinity) / max)}%` }} /></div>
                {p.books.length > 0 && <div className="theme-books">{p.books.slice(0, 3).map(b => b.title).join(' · ')}</div>}
              </div>
              <div className="theme-ctl">
                <button className={state === 'boost' ? 'on boost' : ''} onClick={() => set(p.theme, 'boost')}>Boost</button>
                <button className={state === 'mute' ? 'on mute' : ''} onClick={() => set(p.theme, 'mute')}>Mute</button>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
