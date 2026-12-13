export default function ThemeRow({ p, state, set, compact = false }) {
  const stat = p.read
    ? `${p.read} book${p.read === 1 ? '' : 's'}${p.avgRating ? `, you average ${p.avgRating.toFixed(1)}★` : ''}`
    : 'Not on your shelves yet';
  return (
    <li className={`theme-row ${state ?? ''}`}>
      <div className="theme-main">
        <div className="theme-name">{p.label}</div>
        <div className="theme-stats">{stat}{!compact && (p.wants || p.passes) ? ` · ${p.wants} added, ${p.passes} passed` : ''}</div>
        {!compact && p.books.length > 0 && <div className="theme-books">{p.books.slice(0, 3).map(b => b.title).join(' · ')}</div>}
      </div>
      <div className="theme-ctl">
        <button className={state === 'boost' ? 'pill-btn on-more' : 'pill-btn'} onClick={() => set(p.theme, 'boost')} aria-pressed={state === 'boost'}>
          {state === 'boost' ? 'More, please' : 'More'}
        </button>
        {(!compact || state === 'mute') && (
          <button className={state === 'mute' ? 'pill-btn on-less' : 'pill-btn'} onClick={() => set(p.theme, 'mute')} aria-pressed={state === 'mute'}>
            {state === 'mute' ? 'Less, please' : 'Less'}
          </button>
        )}
      </div>
    </li>
  );
}
