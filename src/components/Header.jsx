import { VISIBLE } from '../data/sections';

export default function Header({ current, onHome, onPick }) {
  return (
    <header className="bar">
      <button type="button" className="logo" onClick={onHome}>jessie_wang</button>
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
