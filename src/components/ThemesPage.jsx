import Progress from './Progress.jsx';
import ThemeRow from './ThemeRow.jsx';

export default function ThemesPage({ prof, prefs, setPref, sync }) {
  const rows = prof.ranked.filter(p => p.read > 0 || prefs[p.theme]);
  const loved = rows.filter(p => p.read >= 3 && p.liking > 0);
  const rest = rows.filter(p => !loved.includes(p));
  return (
    <section className="page themes">
      <h1>What you love to read</h1>
      <p className="lede">
        Drawn from your ratings. Ask for more or less of anything, and your picks follow. You rate books {prof.mean.toFixed(1)}★
        on average, so a theme only counts in its favour when its books beat that.
      </p>
      <Progress sync={sync} />
      <ol className="theme-list">{loved.map(p => <ThemeRow key={p.theme} p={p} state={prefs[p.theme]} set={setPref} />)}</ol>
      {rest.length > 0 && <>
        <h2>Also on your shelves</h2>
        <p className="lede">Themes with too few books to go on yet, or ones you rate below your average.</p>
        <ol className="theme-list">{rest.map(p => <ThemeRow key={p.theme} p={p} state={prefs[p.theme]} set={setPref} />)}</ol>
      </>}
    </section>
  );
}
