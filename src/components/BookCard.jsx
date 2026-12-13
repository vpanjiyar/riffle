import { useState } from 'react';
import { coverUrl, workUrl } from '../core/openlibrary.js';
import { LABELS } from '../core/engine.js';

const stars = r => `${Number(r.toFixed(1))}★`;
// "Gay / MLM lead" -> "gay / MLM lead", but keep "LGBTQ+", "AI and technology", "SF/F ..." as written.
const inSentence = l => /^[A-Z][a-z]/.test(l) ? l[0].toLowerCase() + l.slice(1) : l;

export function Cover({ id, title, author, size = 'M', className = 'cover' }) {
  const [failed, setFailed] = useState(false);
  const url = coverUrl(id, size);
  return url && !failed
    ? <img className={className} src={url} alt="" draggable={false} loading="lazy" onError={() => setFailed(true)} />
    : <div className={className + ' blank'} aria-hidden><span>{title}</span><small>{author}</small></div>;
}

// Plain-sentence reasons, spoken to the reader (Riffle never talks about itself).
const AWARD = { 'queer-award': ['an LGBTQ book prize pick', 'LGBTQ book prize picks'], 'genre-award': ['an SF and fantasy award pick', 'SF and fantasy award picks'],
  'literary-award': ['a literary prize pick', 'literary prize picks'], 'award-winner': ['an award winner', 'award winners'] };
function sentence(w, i, mean) {
  const ex = w.examples[0];
  const award = AWARD[w.theme];
  const theme = <strong>{award ? award[1] : inSentence(w.label)}</strong>;
  if (!w.yourBooks) return <>You asked for more {theme}.</>;
  if (i === 0 && ex) return award
    ? <>Like {ex.title}, which you gave {stars(ex.rating)}, it's <strong>{award[0]}</strong>.</>
    : <>It shares {theme} with {ex.title}, which you gave {stars(ex.rating)}.</>;
  const avg = w.avgRating && w.avgRating >= mean ? `, ${stars(w.avgRating)} across ${w.yourBooks} books` : ` across ${w.yourBooks} of your books`;
  return <>You rate {theme} highly{avg}{ex ? <>, {ex.title} among them</> : null}.</>;
}

function awardLine(awards) {
  const won = [...new Set(awards.filter(a => a.result === 'won').map(a => a.prize))];
  const short = [...new Set(awards.filter(a => a.result !== 'won' && !won.includes(a.prize)).map(a => a.prize))];
  const list = xs => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0];
  if (won.length) return `Won the ${list(won.slice(0, 3))}`;
  if (short.length) return `Shortlisted for the ${list(short.slice(0, 3))}`;
  return null;
}

export default function BookCard({ card, mean }) {
  const { d, t, why } = card;
  const author = d.author_name?.[0];
  const awards = awardLine(t.awards);
  const others = [...t.themes.keys()].filter(k => !why.some(w => w.theme === k)).slice(0, 4);
  return (
    <article className="card">
      <div className="card-head">
        <Cover id={d.cover_i} title={d.title} author={author} />
        <div className="meta">
          <h2>{d.title}</h2>
          <p className="by">{author}{d.first_publish_year ? ` · ${d.first_publish_year}` : ''}</p>
          {awards && <p className="small">{awards}</p>}
          {d.ratings_average && d.ratings_count >= 5 && <p className="small">{d.ratings_average.toFixed(1)}★ from {d.ratings_count} Open Library readers</p>}
        </div>
      </div>
      {why.length > 0 && (
        <div className="why">
          <h3>Why it's a match</h3>
          {why.slice(0, 2).map((w, i) => <p key={w.theme}>{sentence(w, i, mean)}</p>)}
        </div>
      )}
      <div className="card-foot">
        <div className="tags">{[...why.slice(2).map(w => w.label), ...others.map(k => LABELS[k] ?? k)].slice(0, 4).map(l => <span key={l} className="tag">{l}</span>)}</div>
        {workUrl(d.key) && <a className="more" href={workUrl(d.key)} target="_blank" rel="noreferrer" onPointerDown={e => e.stopPropagation()}>Open Library ↗</a>}
      </div>
    </article>
  );
}
