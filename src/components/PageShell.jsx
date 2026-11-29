import { Fragment, useEffect, useRef } from 'react';
import Hanger from './Hanger';

// The paper page every capsule opens: label, bouncy title, content, back button, hanging claw.
export default function PageShell({ section, show, onBack, children }) {
  const page = useRef(null);
  const backBtn = useRef(null);
  const gb = section?.id === 'guestbook';

  useEffect(() => { if (page.current) page.current.scrollTop = 0; }, [section]);
  useEffect(() => { if (show) backBtn.current?.focus({ preventScroll: true }); }, [show]);

  let n = 0;
  return (
    <section ref={page} className={'page' + (section ? ' on' : '') + (show ? ' show' : '') + (gb ? ' gb' : '')}
      style={{ '--acc': section?.acc }} aria-labelledby="ptitle">
      {section && (
        <>
          <div className="page-in">
            <p className="plabel">({section.label})</p>
            <h2 className="ptitle" id="ptitle" aria-label={section.title}>
              {section.title.split(' ').map((w, wi) => (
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
            <button type="button" className="back" ref={backBtn} onClick={onBack}>
              {gb ? '← back to home' : '← back to the claw machine'}
            </button>
          </div>
          <Hanger cap={section.cap} />
        </>
      )}
    </section>
  );
}
