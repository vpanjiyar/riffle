import { useState } from 'react';
import { parseLibraryCsv } from '../core/normalize.js';

export default function ImportPage({ onImported, compact = false }) {
  const [error, setError] = useState(null);
  const [drag, setDrag] = useState(false);
  const read = async file => {
    setError(null);
    try { onImported(parseLibraryCsv(await file.text())); }
    catch (e) { setError(e.message); }
  };
  const picker = (
    <label className={drag ? 'drop over' : 'drop'}
      onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) read(f); }}>
      <input type="file" accept=".csv,text/csv" onChange={e => e.target.files[0] && read(e.target.files[0])} hidden />
      <strong>{compact ? 'Import a newer export' : 'Choose your export file'}</strong>
      <span>A .csv file, or drop it here</span>
    </label>
  );
  if (compact) return <>{picker}{error && <p className="error">{error}</p>}</>;
  return (
    <section className="import">
      <h1>Find your next book in the ones you already love</h1>
      <p className="lede">
        Bring your StoryGraph or Goodreads shelves. Riffle finds what the books you rate highest have in common,
        then hands you one unread book at a time, with the reasons it fits. Nothing already on your shelves comes back.
      </p>
      {picker}
      {error && <p className="error">{error}</p>}
      <div className="how">
        <div><h3>StoryGraph</h3><p>Manage Account, then Manage Your Data, then Export StoryGraph Library. The CSV arrives by email.</p></div>
        <div><h3>Goodreads</h3><p>My Books, then Import and export, then Export Library. Download the CSV when it's ready.</p></div>
      </div>
      <p className="fine">Your shelves stay in this browser. Only book titles and ISBNs go to Open Library, to look up what each book is about.</p>
    </section>
  );
}
