import { useEffect, useRef } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'motion/react';
import BookCard from './BookCard.jsx';
import Progress from './Progress.jsx';

const OUT = 700;

function TopCard({ card, onSwipe, register }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-14, 14]);
  const want = useTransform(x, [30, 140], [0, 1]);
  const pass = useTransform(x, [-140, -30], [1, 0]);
  const leaving = useRef(false);
  const fly = async dir => {
    if (leaving.current) return;
    leaving.current = true;
    await animate(x, dir * OUT, { duration: 0.28, ease: [0.32, 0.72, 0, 1] });
    onSwipe(card, dir > 0 ? 'want' : 'pass');
  };
  useEffect(() => register(fly));
  return (
    <motion.div className="slot top" style={{ x, rotate }} drag="x" dragSnapToOrigin dragElastic={0.9}
      onDragEnd={(_, info) => {
        if (info.offset.x > 120 || info.velocity.x > 600) fly(1);
        else if (info.offset.x < -120 || info.velocity.x < -600) fly(-1);
      }}>
      <motion.div className="stamp want" style={{ opacity: want }}>Want to read</motion.div>
      <motion.div className="stamp pass" style={{ opacity: pass }}>Not for me</motion.div>
      <BookCard card={card} />
    </motion.div>
  );
}

export default function DeckPage({ ready, sync, cards, remaining, niches, niche, setNiche, onSwipe, onUndo, canUndo }) {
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
    <section className="deck-page">
      {niches.length > 0 && (
        <div className="niches">
          <button className={niche.length ? 'chip' : 'chip on'} onClick={() => setNiche([])}>Mix for you</button>
          {niches.map(p => <button key={p.theme} className={niche.includes(p.theme) ? 'chip on' : 'chip'} onClick={() => toggle(p.theme)}>{p.label}</button>)}
        </div>
      )}
      <Progress sync={sync} />
      <div className="deck">
        {cards.length === 0 ? (
          <div className="empty">
            {!ready || sync ? <p>Getting your first cards ready…</p>
              : niche.length ? <p>No more books match all of those themes. Drop one to widen the deck.</p>
              : <p>You've been through the whole deck. Boost a theme on "Your themes" to pull in more books.</p>}
          </div>
        ) : (
          cards.slice().reverse().map((c, i, arr) => i === arr.length - 1
            ? <TopCard key={c.d.key} card={c} onSwipe={onSwipe} register={register} />
            : <div key={c.d.key} className={`slot under u${arr.length - 1 - i}`} aria-hidden><BookCard card={c} /></div>)
        )}
      </div>
      <div className="actions">
        <button className="round pass" onClick={() => flyRef.current?.(-1)} disabled={!cards.length} title="Not for me (←)">✕</button>
        <button className="round undo" onClick={onUndo} disabled={!canUndo} title="Undo (Z)">↺</button>
        <button className="round want" onClick={() => flyRef.current?.(1)} disabled={!cards.length} title="Want to read (→)">♥</button>
      </div>
      <p className="hint">Swipe or use ← → · {remaining} books in this deck</p>
    </section>
  );
}
