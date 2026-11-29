import { useEffect, useRef, useState } from 'react';

// The golden capsule prize: a crumpled paper with a smug bunny on it.
export default function ScareModal({ open, onClose }) {
  const [visible, setVisible] = useState(false);
  const [on, setOn] = useState(false);
  const [dlText, setDlText] = useState('download');
  const closeBtn = useRef(null);
  const back = useRef(null);

  useEffect(() => {
    if (open) {
      back.current = document.activeElement;
      setVisible(true);
      requestAnimationFrame(() => requestAnimationFrame(() => { setOn(true); closeBtn.current?.focus({ preventScroll: true }); }));
    } else if (visible) {
      setOn(false);
      const t = setTimeout(() => setVisible(false), 200);
      back.current?.focus?.({ preventScroll: true });
      return () => clearTimeout(t);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  async function download() {
    try {
      const blob = await (await fetch('/assets/jumpscare.png')).blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'jumpscare.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch {
      setDlText("couldn't download, sorry");
    }
  }

  if (!visible) return null;
  return (
    <div className={'scare' + (on ? ' on' : '')} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="paper" role="dialog" aria-modal="true" aria-labelledby="scaretxt">
        <button type="button" className="x" ref={closeBtn} aria-label="Close" onClick={onClose}>&times;</button>
        <img src="/assets/jumpscare.png" alt="A smug bunny drawing, popping out at you" width="694" height="900" />
        <p id="scaretxt">did i jumpscare you?</p>
        <button type="button" className="dl" onClick={download}>{dlText}</button>
      </div>
    </div>
  );
}
