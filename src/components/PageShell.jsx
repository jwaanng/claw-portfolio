import { Fragment, useEffect, useRef } from 'react';
import Hanger from './Hanger';

// The paper page every capsule opens: label, bouncy title, content, back button, hanging claw.
export default function PageShell({ section, show, onBack, children }) {
  const page = useRef(null);
  const backBtn = useRef(null);
  const gb = section?.id === 'guestbook';
  const full = !!section?.full;
  // full pages show their short label in the corner instead of the big bouncy title
  const heading = full ? section.label : section?.title;

  useEffect(() => { if (page.current) page.current.scrollTop = 0; }, [section]);
  useEffect(() => { if (show) backBtn.current?.focus({ preventScroll: true }); }, [show]);

  let n = 0;
  return (
    <section ref={page} className={'page' + (section ? ' on' : '') + (show ? ' show' : '') + (full ? ' full' : '') + (gb ? ' gb' : '') + (section?.id === 'about' ? ' ab' : '')}
      style={{ '--acc': section?.acc }} aria-labelledby="ptitle">
      {section && (
        <>
          <div className="page-in">
            <p className="plabel">({section.label})</p>
            <h2 className="ptitle" id="ptitle" aria-label={heading}>
              {heading.split(' ').map((w, wi) => (
                <Fragment key={wi}>
                  {wi > 0 && ' '}
                  <span style={{ whiteSpace: 'nowrap' }}>
                    {[...w].map((ch, ci) => (
                      <span key={ci} className="ch" aria-hidden="true" style={{ '--i': n++ }}>{ch}</span>
                    ))}
                  </span>
                </Fragment>
              ))}
            </h2>
            <div className="pbody">{children}</div>
            {!full && (
              <button type="button" className="back" ref={backBtn} onClick={onBack}>
                ← back to the claw machine
              </button>
            )}
          </div>
          {!full && <Hanger cap={section.cap} />}
        </>
      )}
    </section>
  );
}
