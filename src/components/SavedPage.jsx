import { useState } from 'react';
import { Cover } from './BookCard.jsx';
import { workUrl } from '../core/openlibrary.js';

export default function SavedPage({ feedback, setVerdict }) {
  const [show, setShow] = useState('want');
  const items = Object.values(feedback).filter(f => f.verdict === show).sort((a, b) => b.at.localeCompare(a.at));
  const count = v => Object.values(feedback).filter(f => f.verdict === v).length;
  return (
    <section className="page saved">
      <h1>{show === 'want' ? 'My list' : 'Not for me'}</h1>
      <div className="seg">
        <button className={show === 'want' ? 'on' : ''} onClick={() => setShow('want')}>My list · {count('want')}</button>
        <button className={show === 'pass' ? 'on' : ''} onClick={() => setShow('pass')}>Not for me · {count('pass')}</button>
      </div>
      {items.length === 0 && <p className="lede">{show === 'want' ? 'Books you add from For you land here.' : 'Books you pass on land here, in case you change your mind.'}</p>}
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
                ? <button className="pill-btn" onClick={() => setVerdict(f.key, 'pass')}>Not for me</button>
                : <button className="pill-btn" onClick={() => setVerdict(f.key, 'want')}>Add to my list</button>}
              <button className="pill-btn" onClick={() => setVerdict(f.key, null)}>Back in the pile</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
