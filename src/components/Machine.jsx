import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import CapArt from './CapArt';
import Sparkles from './Sparkles';
import { ProngL, ProngR, Hub, Trolley } from './ClawParts';
import { createClaw, CR, RAIL, CS, OUT, TAGY } from '../lib/claw';
import { createTomato, onFace, onDome } from '../lib/tomato';
import { createDoodles } from '../lib/doodles';
import { confetti } from '../lib/confetti';
import { reduce, sleep, clamp } from '../lib/anim';
import { VISIBLE, MAKE } from '../data/sections';

const INK = '#4A2C1F';
const MACHINE = 'translate(285,14) scale(.6)';
const onMachine = (q) => q.x > 8 && q.x < 722 && q.y > -4 && q.y < 1096;
const inGlass = (q) => q.x > 126 && q.x < 582 && q.y > 282 && q.y < 676;
const onCoin = (q) => q.x > 76 && q.x < 312 && q.y > 852 && q.y < 1040; // the little door on the front
const viewBoxFor = () => (innerWidth / innerHeight < 0.85 ? '164 -200 680 1000' : '-330 -220 1670 1160');

const BURST = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 9) * Math.PI * 2;
  return { d: `M${(Math.cos(a) * 48).toFixed(0)} ${(Math.sin(a) * 48).toFixed(0)} L${(Math.cos(a) * 74).toFixed(0)} ${(Math.sin(a) * 74).toFixed(0)}`, c: ['#E24B3B', '#F2C14E', '#7FAE5E'][i % 3] };
});
const SPARKS = [[-40, -34, 9], [42, -18, 7], [30, 38, 6], [-34, 30, 5]];
const star = (r) => `M0 -${r} Q${r * 0.2} -${r * 0.2} ${r} 0 Q${r * 0.2} ${r * 0.2} 0 ${r} Q-${r * 0.2} ${r * 0.2} -${r} 0 Q-${r * 0.2} -${r * 0.2} 0 -${r}Z`;

/**
 * The landing page: the claw machine, the talking tomato, the coin slot and the shared crayon wall.
 * Props: onPage, gold, cover(), uncover(), openPage(i), onGold()
 */
const Machine = forwardRef(function Machine({ onPage, gold, cover, uncover, openPage, onGold }, ref) {
  const defs = useMemo(
    () => [...VISIBLE.map((s) => ({ id: s.id, label: s.label, cap: s.cap })), ...(gold ? [{ id: 'gold', label: '???', cap: 'gold' }] : [])],
    [gold]
  );
  const [viewBox, setViewBox] = useState(viewBoxFor);
  const [status, setStatus] = useState('');
  const [hasMine, setHasMine] = useState(false);
  const [drafts, setDrafts] = useState(0);

  const r = useRef({}).current; // DOM nodes
  const caps = useRef([]).current; // per capsule: {g, body, tag, tw, spark}
  const capNode = (i, key) => (node) => { caps[i] = caps[i] || {}; caps[i][key] = node; };
  const eng = useRef({}).current; // { claw, tomato, doodles }
  const live = useRef({}).current; // latest props for the engines' callbacks
  Object.assign(live, { onPage, cover, uncover, openPage, onGold });
  const coinBusy = useRef(false);

  useEffect(() => { if (eng.claw) eng.claw.state.onPage = onPage; eng.tomato?.hover(false); }, [onPage, eng]);

  useEffect(() => {
    const onResize = () => setViewBox(viewBoxFor());
    addEventListener('resize', onResize);
    return () => removeEventListener('resize', onResize);
  }, []);
  useEffect(() => { eng.doodles?.resize(); }, [viewBox, eng]);

  useEffect(() => {
    const claw = createClaw(
      { clawG: r.claw, pl: r.pl, pr: r.pr, str: r.str, trolley: r.trolley, burst: r.burst, held: r.held, caps },
      defs,
      { cover: () => live.cover(), uncover: () => live.uncover(), openPage: (i) => live.openPage(i), onGold: () => { live.onGold(); eng.tomato?.say('you found the golden one!!', 3200); } }
    );
    claw.state.onPage = live.onPage;
    const tomato = createTomato({ face: r.face, say: r.say, machine: r.machine, scene: r.scene }, () => live.onPage);
    const doodles = createDoodles({ canvas: r.canvas, scene: r.scene }, {
      status: setStatus,
      hasMine: setHasMine,
      hasDraft: setDrafts,
      milestone: () => { tomato.say('wow, the wall is getting crowded!', 3600); confetti(); },
    });
    Object.assign(eng, { claw, tomato, doodles });

    const scene = r.scene;
    const local = (e) => {
      const p = scene.createSVGPoint();
      p.x = e.clientX; p.y = e.clientY;
      return p.matrixTransform(r.machine.getScreenCTM().inverse());
    };
    async function insertCoin() {
      if (claw.state.busy || live.onPage || coinBusy.current) return;
      coinBusy.current = true; claw.state.busy = true;
      const pt = scene.createSVGPoint();
      pt.x = 190; pt.y = 900;
      const at = pt.matrixTransform(r.machine.getScreenCTM());
      const c = document.createElement('div');
      c.className = 'credit'; c.textContent = '+1 credit';
      c.style.left = at.x + 'px'; c.style.top = at.y + 'px';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 1400);
      await sleep(reduce ? 300 : 900);
      await live.cover();
      live.openPage(MAKE);
      await live.uncover();
      claw.state.busy = false; coinBusy.current = false;
    }

    const down = (e) => {
      if (live.onPage || e.button > 0) return;
      if (onMachine(local(e))) return;
      e.preventDefault();
      // admin mode: clicking the wall picks a stroke instead of drawing
      if (doodles.admin) { live.onPick?.(doodles.pick(e)); return; }
      try { scene.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      doodles.start(e);
    };
    const up = () => doodles.end();
    const move = (e) => {
      if (live.onPage) return;
      if (doodles.drawing) { doodles.move(e); return; }
      const q = local(e), s = claw.state;
      tomato.hover(onFace(q));
      scene.classList.toggle('poke', onDome(q) || onCoin(q));
      const inside = inGlass(q);
      s.ptr = inside ? q : null; s.kbd = false;
      scene.classList.toggle('claw-cursor', inside && e.pointerType === 'mouse');
      scene.classList.toggle('pen', !onMachine(q) && !doodles.admin);
      scene.classList.toggle('pick', !onMachine(q) && doodles.admin);
      s.hover = claw.hitCapsule(q, CR + 14);
    };
    const leave = () => { claw.state.ptr = null; claw.state.hover = -1; tomato.hover(false); };
    const click = (e) => {
      if (live.onPage || doodles.justDrew) return;
      const q = local(e);
      if (onDome(q)) { tomato.poke(); return; }
      if (onCoin(q)) { insertCoin(); return; }
      const h = claw.hitCapsule(q);
      if (h >= 0) claw.grab(h);
      else if (claw.state.ptr && !claw.state.busy) claw.emptyGrab();
    };
    scene.addEventListener('pointerdown', down);
    scene.addEventListener('pointerup', up);
    scene.addEventListener('pointercancel', up);
    scene.addEventListener('pointermove', move);
    scene.addEventListener('pointerleave', leave);
    scene.addEventListener('click', click);
    return () => {
      scene.removeEventListener('pointerdown', down);
      scene.removeEventListener('pointerup', up);
      scene.removeEventListener('pointercancel', up);
      scene.removeEventListener('pointermove', move);
      scene.removeEventListener('pointerleave', leave);
      scene.removeEventListener('click', click);
      claw.destroy(); tomato.destroy(); doodles.destroy();
    };
  }, [defs]); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({
    grab: (i) => eng.claw?.grab(i),
    busy: () => !!eng.claw?.state.busy || coinBusy.current,
    resetForHome: () => eng.claw?.resetForHome(),
    popBack: (c) => eng.claw?.popBack(c),
    switchHeld: (i) => eng.claw?.switchHeld(i),
    // arrow keys move the claw between capsules, Enter/Space grabs
    arrow(d) {
      const s = eng.claw.state, n = VISIBLE.length;
      s.kbd = true;
      s.sel = s.sel < 0 ? (d > 0 ? 0 : n - 1) : clamp(s.sel + d, 0, n - 1);
    },
    enter() { const s = eng.claw.state; eng.claw.grab(s.sel < 0 ? 0 : s.sel); },
    // admin mode (Jessie only; the database enforces it)
    setAdmin(on, onPick) { if (!eng.doodles) return; eng.doodles.admin = on; live.onPick = onPick; if (!on) eng.doodles.unpick(); },
    adminPreview: (whole) => eng.doodles?.preview(whole),
    adminUnpick: () => eng.doodles?.unpick(),
    adminErase: (whole) => eng.doodles?.erase(whole),
    adminBlock: () => eng.doodles?.block(),
  }), [eng]);

  return (
    <>
      <canvas id="doodle" ref={(n) => (r.canvas = n)} aria-hidden="true" />
      <div className="stage">
        <h1 className="sr-only">Jessie Wang</h1>
        <p className="sr-only">i like to make things fun :&gt;</p>
        <svg id="scene" ref={(n) => (r.scene = n)} viewBox={viewBox} preserveAspectRatio="xMidYMid meet" role="img"
          aria-label="A drawing of a tomato-shaped claw machine full of capsules. Each capsule opens a page.">
          <defs>
            <clipPath id="glassClip"><rect x="126" y="282" width="456" height="392" /></clipPath>
            {/* soft paper patch behind the tagline, so doodles on the wall can't cover it */}
            <radialGradient id="tagPaper">
              <stop offset="0" stopColor="#FBF4E6" stopOpacity="1" />
              <stop offset=".62" stopColor="#FBF4E6" stopOpacity=".96" />
              <stop offset="1" stopColor="#FBF4E6" stopOpacity="0" />
            </radialGradient>
            <filter id="shadowBlur" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="7" /></filter>
          </defs>
          <Sparkles />
          <g ref={(n) => (r.machine = n)} transform={MACHINE}>
            {/* shadow under the machine: a wide soft one plus a darker one right under the base */}
            <ellipse cx="365" cy="1090" rx="385" ry="30" fill={INK} opacity=".18" filter="url(#shadowBlur)" />
            <ellipse cx="365" cy="1086" rx="330" ry="17" fill={INK} opacity=".4" filter="url(#shadowBlur)" />
            <rect x="128" y="284" width="452" height="390" fill="#fff" opacity=".55" />
            <image href="/assets/machine.webp" x="0" y="0" width="730" height="1100" />
            <image ref={(n) => (r.face = n)} href="/assets/face-angry.png" x="235" y="120" width="120" height="79" opacity="0" />
            <ellipse cx="365" cy="1157" rx="330" ry="62" fill="url(#tagPaper)" />
            <text x="365" y="1170" textAnchor="middle" fontFamily="Be Vietnam Pro, sans-serif" fontSize="38" fill="#C8473A" aria-hidden="true">
              i like to make things fun :&gt;
            </text>
            <g clipPath="url(#glassClip)">
              <g>
                {defs.map((d, i) => (
                  <g key={d.id} ref={capNode(i, 'g')}>
                    {d.id === 'gold' && (
                      <g className="spark" ref={capNode(i, 'spark')} aria-hidden="true">
                        <circle className="glow" r="50" fill="#FFE38A" />
                        {SPARKS.map(([x, y, rr], k) => (
                          <path key={k} style={{ '--d': k * 0.4 + 's' }} transform={`translate(${x},${y})`} d={star(rr)} fill="#FFF6C8" stroke="#C27A12" strokeWidth="1.6" />
                        ))}
                      </g>
                    )}
                    <g className="body" ref={capNode(i, 'body')}><CapArt cap={d.cap} /></g>
                  </g>
                ))}
              </g>
              <g>
                <line ref={(n) => (r.str = n)} x1="350" y1={RAIL} x2="350" y2="340" stroke={OUT} strokeWidth="4.6" strokeLinecap="round" />
                <g ref={(n) => (r.trolley = n)} transform={`translate(350,${RAIL - 36}) scale(${CS})`}><Trolley /></g>
                <g ref={(n) => (r.claw = n)}>
                  <g ref={(n) => (r.held = n)} />
                  <g transform={`scale(${CS})`}>
                    <g ref={(n) => (r.pl = n)}><ProngL /></g>
                    <g ref={(n) => (r.pr = n)}><ProngR /></g>
                    <Hub />
                  </g>
                </g>
                <g ref={(n) => (r.burst = n)} opacity="0">
                  {BURST.map((b, i) => <path key={i} d={b.d} stroke={b.c} strokeWidth="7" strokeLinecap="round" />)}
                </g>
              </g>
            </g>
          </g>
          {/* capsule names, shown only while you hover a capsule */}
          <g transform={MACHINE}>
            {defs.map((d, i) => (
              <g key={d.id} ref={capNode(i, 'tw')}>
                <g ref={capNode(i, 'tag')} transform={`translate(0,${TAGY[i]})`} opacity="0">
                  <text x="0" y="0" textAnchor="middle" fontFamily="Be Vietnam Pro, sans-serif" fontWeight="700" fontSize="40" fill="#C8473A"
                    stroke="#FBF4E6" strokeWidth="10" strokeLinejoin="round" paintOrder="stroke">{d.label}</text>
                </g>
              </g>
            ))}
          </g>
        </svg>
        <ul className="sr-only" aria-label="Capsules">
          {defs.map((d, i) => (
            <li key={d.id}>
              <button type="button" onClick={() => eng.claw?.grab(i)}
                onFocus={() => { if (eng.claw) { eng.claw.state.kbd = true; eng.claw.state.sel = i; } }}>
                {d.id === 'gold' ? 'Open the golden capsule' : 'Open ' + d.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="tsay" ref={(n) => (r.say = n)} role="status" aria-live="polite" />
      {/* keyboard hint; hidden on touch screens, where there are no arrow keys */}
      <p className="khint" aria-hidden="true" hidden={drafts > 0 || status.length > 40}>hint: <kbd>←</kbd> <kbd>→</kbd> to pick a capsule, <kbd>enter</kbd> to grab it</p>
      <div className="dbar">
        <span className="sr-only">Drag outside the machine to doodle.</span>
        <button type="button" hidden={!drafts} onClick={() => eng.doodles?.undo()}>undo</button>
        <button type="button" hidden={!drafts} onClick={() => eng.doodles?.clear()}>clear all</button>
        <button type="button" className="stick" hidden={!drafts} onClick={() => eng.doodles?.publish()}>stick it on the wall ✿</button>
        <button type="button" hidden={!!drafts || !hasMine} onClick={() => eng.doodles?.takeDown()}>clear mine</button>
        <span className="st" role="status">{status}</span>
      </div>
    </>
  );
});
export default Machine;
