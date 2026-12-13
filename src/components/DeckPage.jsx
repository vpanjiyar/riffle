import { useEffect, useRef } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'motion/react';
import BookCard from './BookCard.jsx';
import Progress from './Progress.jsx';
import ThemeRow from './ThemeRow.jsx';

const OUT = 700;
const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Up late?' : h < 12 ? 'Good morning.' : h < 18 ? 'Good afternoon.' : 'Good evening.'; };

function TopCard({ card, mean, onSwipe, register }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-10, 10]);
  const want = useTransform(x, [30, 140], [0, 1]);
  const pass = useTransform(x, [-140, -30], [1, 0]);
  const leaving = useRef(false);
  const fly = async dir => {
    if (leaving.current) return;
    leaving.current = true;
    await animate(x, dir * OUT, { duration: 0.3, ease: [0.32, 0.72, 0, 1] });
    onSwipe(card, dir > 0 ? 'want' : 'pass');
  };
  useEffect(() => register(fly));
  return (
    <motion.div className="slot top" style={{ x, rotate }} drag="x" dragSnapToOrigin dragElastic={0.9}
      onDragEnd={(_, info) => {
        if (info.offset.x > 120 || info.velocity.x > 600) fly(1);
        else if (info.offset.x < -120 || info.velocity.x < -600) fly(-1);
      }}>
      <motion.div className="stamp want" style={{ opacity: want }}>Add to my list</motion.div>
      <motion.div className="stamp pass" style={{ opacity: pass }}>Not for me</motion.div>
      <BookCard card={card} mean={mean} />
    </motion.div>
  );
}

export default function DeckPage({ ready, sync, cards, remaining, niches, niche, setNiche, onSwipe, onUndo, canUndo, mean, shelfCount, topThemes, prefs, setPref, openThemes }) {
  const flyRef = useRef(null);
  const register = fn => { flyRef.current = fn; };
  useEffect(() => {
    const onKey = e => {
      if (e.target.closest?.('input,textarea')) return;
      if (e.key === 'ArrowRight') flyRef.current?.(1);
      else if (e.key === 'ArrowLeft') flyRef.current?.(-1);
      else if (e.key === 'z' || e.key === 'Backspace') onUndo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onUndo]);

  const toggle = t => setNiche(niche.includes(t) ? niche.filter(x => x !== t) : [...niche, t]);
  return (
    <div className="deck-layout">
      <section className="deck-page">
        <div className="hello">
          <h1>{greeting()} {cards.length ? "Here's a good match for you." : ''}</h1>
          {shelfCount > 0 && <p>Matched against the {shelfCount} books on your shelves</p>}
        </div>
        {niches.length > 0 && (
          <div className="niches">
            <button className={niche.length ? 'chip' : 'chip on'} onClick={() => setNiche([])}>A bit of everything</button>
            {niches.map(p => <button key={p.theme} className={niche.includes(p.theme) ? 'chip on' : 'chip'} aria-pressed={niche.includes(p.theme)} onClick={() => toggle(p.theme)}>{p.label}</button>)}
          </div>
        )}
        <Progress sync={sync} />
        <div className="deck">
          {cards.length === 0 ? (
            <div className="empty">
              {!ready || sync ? <p>Getting your first books ready. This takes a minute or two the first time.</p>
                : niche.length ? <p>No more books match all of those. Drop one to see more.</p>
                : <p>That's the whole pile for now. Ask for more of a theme in What you love to widen it.</p>}
            </div>
          ) : (
            cards.slice().reverse().map((c, i, arr) => i === arr.length - 1
              ? <TopCard key={c.d.key} card={c} mean={mean} onSwipe={onSwipe} register={register} />
              : <div key={c.d.key} className={`slot under u${arr.length - 1 - i}`} aria-hidden><BookCard card={c} mean={mean} /></div>)
          )}
        </div>
        <div className="actions">
          <button className="btn secondary" onClick={() => flyRef.current?.(-1)} disabled={!cards.length}>Not for me</button>
          <button className="icon-btn" onClick={onUndo} disabled={!canUndo} aria-label="Undo">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg>
          </button>
          <button className="btn primary" onClick={() => flyRef.current?.(1)} disabled={!cards.length}>Add to my list</button>
        </div>
        <p className="hint">Swipe, or use ← and →. Z takes the last one back. {remaining} books in the pile.</p>
      </section>
      {topThemes.length > 0 && (
        <aside className="side">
          <h2>What you love to read</h2>
          <p className="lede">Drawn from your ratings. Ask for more of anything, and your picks follow.</p>
          <ol className="theme-list">{topThemes.map(p => <ThemeRow key={p.theme} p={p} state={prefs[p.theme]} set={setPref} compact />)}</ol>
          <button className="link" onClick={openThemes}>See all your themes</button>
        </aside>
      )}
    </div>
  );
}
