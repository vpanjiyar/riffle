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
      <strong>{compact ? 'Import a newer export' : 'Choose your export (.csv)'}</strong>
      <span>or drop it here</span>
    </label>
  );
  if (compact) return <>{picker}{error && <p className="error">{error}</p>}</>;
  return (
    <section className="import">
      <h1>Books picked from what you actually loved</h1>
      <p className="lede">
        Riffle reads your shelves and ratings, works out the themes behind the books you rate highest,
        and deals you unread books one card at a time, with the themes behind each pick. Nothing on your shelves is ever suggested.
      </p>
      {picker}
      {error && <p className="error">{error}</p>}
      <div className="how">
        <div><h3>StoryGraph</h3><p>Manage Account, then Manage Your Data, then Export StoryGraph Library. The CSV arrives by email.</p></div>
        <div><h3>Goodreads</h3><p>My Books, then Import and export, then Export Library. Download the CSV when it's ready.</p></div>
      </div>
      <p className="fine">Your export stays in this browser. Riffle only sends book titles and ISBNs to Open Library to look up subjects.</p>
    </section>
  );
}
