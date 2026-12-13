import ImportPage from './ImportPage.jsx';
import Progress from './Progress.jsx';

export default function LibraryPage({ info, lib, olWorks, candidates, sync, onImported, onStartOver }) {
  const count = s => lib?.filter(w => w.status === s).length ?? 0;
  const matched = lib?.filter(w => olWorks[w.key]).length ?? 0;
  return (
    <section className="library">
      <h1>Your library</h1>
      {info && <p className="lede">Imported from {info.source} on {new Date(info.at).toLocaleDateString()}: {info.rows} rows, {info.works} books.</p>}
      <Progress sync={sync} />
      {lib && (
        <dl className="stats">
          <div><dt>Read</dt><dd>{count('read')}</dd></div>
          <div><dt>Reading</dt><dd>{count('reading')}</dd></div>
          <div><dt>Did not finish</dt><dd>{count('dnf') + count('paused')}</dd></div>
          <div><dt>To read</dt><dd>{count('to-read') + count('shelved')}</dd></div>
          <div><dt>Found on Open Library</dt><dd>{matched}/{lib.length}</dd></div>
          <div><dt>Books in the deck pool</dt><dd>{candidates}</dd></div>
        </dl>
      )}
      <h2>Update</h2>
      <p>Export again from StoryGraph or Goodreads after you've read more. Your swipes and theme settings are kept.</p>
      <ImportPage onImported={onImported} compact />
      <h2>Start over</h2>
      <p>Removes your library, swipes and settings from this browser.</p>
      <button className="danger" onClick={() => { if (confirm('Remove all Riffle data from this browser?')) onStartOver(); }}>Remove my data</button>
    </section>
  );
}
