// Every project is a collectible card. Swap these four for your real projects.
const CARDS = [
  { no: '#01', stars: 3, bg: '#DDE8C6', title: 'Project title', text: 'What it is in one line.',
    art: <svg viewBox="0 0 80 80" aria-hidden="true"><rect x="8" y="16" width="64" height="44" rx="8" fill="#9DB76A" /><rect x="16" y="24" width="30" height="6" rx="3" fill="#1F2560" /><rect x="16" y="36" width="44" height="6" rx="3" fill="#fff" /><rect x="28" y="62" width="24" height="6" rx="3" fill="#1F2560" /></svg> },
  { no: '#02', stars: 2, bg: '#F8D3CC', title: 'Project title', text: 'The problem it solved.',
    art: <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="28" fill="#E5413F" /><circle cx="40" cy="40" r="12" fill="#fff" /><path d="M40 6v12M40 62v12M6 40h12M62 40h12" stroke="#1F2560" strokeWidth="6" strokeLinecap="round" /></svg> },
  { no: '#03', stars: 4, bg: '#FFF9EF', title: 'Project title', text: 'A fun 3D side quest.',
    art: <svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 8 L70 26 L70 56 L40 74 L10 56 L10 26Z" fill="#F2C14E" /><path d="M40 8 L40 40 L70 26 M40 40 L10 26 M40 40 L40 74" stroke="#1F2560" strokeWidth="4" fill="none" strokeLinejoin="round" /></svg> },
  { no: '#04', stars: 1, bg: '#F3D9B6', title: 'Project title', text: "Something you're proud of.",
    art: <svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 10 L48 32 L72 33 L53 47 L60 70 L40 57 L20 70 L27 47 L8 33 L32 32Z" fill="#E8935A" /></svg> },
];

export default function Projects() {
  return (
    <>
      <p className="lead">Every project is a collectible. Here's the set so far.</p>
      <div className="pcards">
        {CARDS.map((c) => (
          <article className="pcard" key={c.no}>
            <div className="art" style={{ background: c.bg }}>
              <span className="no">{c.no}</span>
              <span className="rar" aria-label={c.stars + ' star rarity'}>{'★'.repeat(c.stars)}</span>
              {c.art}
            </div>
            <div className="info"><h3>{c.title}</h3><p>{c.text}</p></div>
          </article>
        ))}
      </div>
      <span className="sample">sample cards: swap in yours</span>
    </>
  );
}
