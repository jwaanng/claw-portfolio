import { VISIBLE } from '../data/sections';

// The menu shows on every page. On full-screen pages the logo becomes a back link.
export default function Header({ current, full, onHome, onPick }) {
  return (
    <header className="bar">
      {full
        ? <button type="button" className="logo back-home" onClick={onHome}>← back to home</button>
        : <button type="button" className="logo" onClick={onHome}>jessie_wang</button>}
      <nav aria-label="Pages">
        {VISIBLE.map((s, i) => (
          <button key={s.id} type="button" aria-current={current === i ? 'page' : undefined} onClick={() => onPick(i)}>
            {s.label}
          </button>
        ))}
      </nav>
    </header>
  );
}
