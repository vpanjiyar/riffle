import { useState } from 'react';
import { coverUrl, workUrl } from '../core/openlibrary.js';
import { LABELS } from '../core/engine.js';

const stars = r => r == null ? '' : `${Number(r.toFixed(2))}★`;

export function Cover({ id, title, author, size = 'M', className = 'cover' }) {
  const [failed, setFailed] = useState(false);
  const url = coverUrl(id, size);
  return url && !failed
    ? <img className={className} src={url} alt="" draggable={false} loading="lazy" onError={() => setFailed(true)} />
    : <div className={className + ' blank'}><span>{title}</span><small>{author}</small></div>;
}

export default function BookCard({ card }) {
  const { d, t, why } = card;
  const author = d.author_name?.[0];
  const awards = [...new Set(t.awards.filter(a => a.prize).map(a => `${a.prize} ${a.result === 'won' ? 'winner' : 'finalist'}`))].slice(0, 3);
  const others = [...t.themes.keys()].filter(k => !why.some(w => w.theme === k)).slice(0, 6);
  return (
    <article className="card">
      <div className="card-head">
        <Cover id={d.cover_i} title={d.title} author={author} />
        <div className="meta">
          <h2>{d.title}</h2>
          <p className="by">{author}{d.first_publish_year ? ` · ${d.first_publish_year}` : ''}</p>
          {d.ratings_average && <p className="ol">{d.ratings_average.toFixed(1)}★ on Open Library ({d.ratings_count})</p>}
          {awards.length > 0 && <p className="awards">🏆 {awards.join(' · ')}</p>}
        </div>
      </div>
      <h3 className="why-title">Why this one</h3>
      <ul className="why">
        {why.map(w => (
          <li key={w.theme}>
            <span className={w.boost ? 'pill boost' : 'pill'}>{w.label}{w.boost ? ' ↑' : ''}</span>
            <span className="because">
              {w.yourBooks > 0 ? `${w.yourBooks} of your books${w.avgRating ? `, avg ${w.avgRating.toFixed(1)}★` : ''}` : 'You boosted this'}
              {w.examples.length > 0 && <> · e.g. {w.examples.map(b => `${b.title} ${stars(b.rating)}`).join(', ')}</>}
            </span>
          </li>
        ))}
      </ul>
      {others.length > 0 && <p className="also">Also: {others.map(k => LABELS[k] ?? k).join(' · ')}</p>}
      {workUrl(d.key) && <a className="more" href={workUrl(d.key)} target="_blank" rel="noreferrer" onPointerDown={e => e.stopPropagation()}>Details on Open Library ↗</a>}
    </article>
  );
}
