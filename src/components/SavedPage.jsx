import { useState } from 'react';
import { Cover } from './BookCard.jsx';
import { workUrl } from '../core/openlibrary.js';

export default function SavedPage({ feedback, setVerdict }) {
  const [show, setShow] = useState('want');
  const items = Object.values(feedback).filter(f => f.verdict === show).sort((a, b) => b.at.localeCompare(a.at));
  return (
    <section className="saved">
      <div className="seg">
        <button className={show === 'want' ? 'on' : ''} onClick={() => setShow('want')}>Want to read</button>
        <button className={show === 'pass' ? 'on' : ''} onClick={() => setShow('pass')}>Not for me</button>
      </div>
      {items.length === 0 && <p className="empty">{show === 'want' ? 'Swipe right on a card to save it here.' : 'Nothing passed on yet.'}</p>}
      <ul className="saved-list">
        {items.map(f => (
          <li key={f.key}>
            <Cover id={f.cover} title={f.title} author={f.author} size="S" className="thumb" />
            <div className="saved-meta">
              <a href={workUrl(f.key)} target="_blank" rel="noreferrer"><strong>{f.title}</strong></a>
              <span>{f.author}{f.year ? ` · ${f.year}` : ''}</span>
              {f.why?.length > 0 && <span className="saved-why">{f.why.join(' · ')}</span>}
            </div>
            <div className="saved-ctl">
              {show === 'want'
                ? <button onClick={() => setVerdict(f.key, 'pass')}>Not for me</button>
                : <button onClick={() => setVerdict(f.key, 'want')}>Want it</button>}
              <button onClick={() => setVerdict(f.key, null)} title="Put it back in the deck">Back to deck</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
