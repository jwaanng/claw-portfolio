import { useCallback, useEffect, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import SvgDefs from './components/SvgDefs';
import Header from './components/Header';
import Machine from './components/Machine';
import PageShell from './components/PageShell';
import Wipe from './components/Wipe';
import ScareModal from './components/ScareModal';
import AdminPanel from './components/AdminPanel';
import About from './pages/About';
import Guestbook from './pages/Guestbook';
import ComingSoon from './components/ComingSoon';
import { SECTIONS, VISIBLE } from './data/sections';
import { sleep, clamp } from './lib/anim';

// projects, letters and making show "coming soon..." for now; their old drafts are still in src/pages
const PAGES = { about: About, guestbook: Guestbook, projects: ComingSoon, letters: ComingSoon, making: ComingSoon };

export default function App() {
  // about 1 visit in 20 a golden capsule shows up (add #golden to the address to force it)
  const [gold] = useState(() => Math.random() < 0.05 || location.hash === '#golden');
  const [pageIdx, setPageIdx] = useState(-1);
  const [show, setShow] = useState(false);
  const [scare, setScare] = useState(false);
  // Jessie's wall tidy-up panel lives at /#adminnn
  const [admin, setAdmin] = useState(() => location.hash === '#adminnn');
  useEffect(() => {
    const f = () => setAdmin(location.hash === '#adminnn');
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  const machine = useRef(null);
  const wipe = useRef(null);
  const busy = useRef(false);
  const section = pageIdx >= 0 ? SECTIONS[pageIdx] : null;
  const Page = section ? PAGES[section.id] : null;

  useEffect(() => {
    document.body.classList.toggle('on-page', pageIdx >= 0);
  }, [pageIdx, section]);

  const cover = useCallback(() => wipe.current.cover(), []);
  const uncover = useCallback(() => wipe.current.uncover(), []);
  // show the page, then add "show" a frame later so the title letters bounce in
  const openPage = useCallback((i) => {
    setShow(false);
    setPageIdx(i);
    requestAnimationFrame(() => requestAnimationFrame(() => setShow(true)));
  }, []);

  const goHome = useCallback(async () => {
    if (busy.current || pageIdx < 0 || machine.current?.busy()) return;
    busy.current = true;
    await cover();
    setShow(false);
    setPageIdx(-1);
    // let go of whatever button took us home, so Enter/Space go to the claw machine again
    document.activeElement?.blur?.();
    const c = machine.current.resetForHome();
    await uncover();
    await machine.current.popBack(c);
    busy.current = false;
  }, [pageIdx, cover, uncover]);

  const switchPage = useCallback(async (i) => {
    if (busy.current || i === pageIdx) return;
    busy.current = true;
    setShow(false);
    await sleep(220);
    machine.current.switchHeld(i);
    openPage(i);
    busy.current = false;
  }, [pageIdx, openPage]);

  // menu clicks skip the claw: just the crayon wipe straight to the page
  const goPage = useCallback(async (i) => {
    if (pageIdx >= 0) { switchPage(i); return; }
    if (busy.current || machine.current?.busy()) return;
    busy.current = true;
    await cover();
    openPage(i);
    await uncover();
    busy.current = false;
  }, [pageIdx, switchPage, cover, uncover, openPage]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input,textarea') || scare) return;
      if (e.key === 'Escape') { goHome(); return; }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        if (e.target.closest?.('.stk')) return; // arrow keys nudge a focused sticker on the me page
        e.preventDefault();
        const d = e.key === 'ArrowRight' ? 1 : -1;
        if (pageIdx >= 0) switchPage(clamp(pageIdx + d, 0, VISIBLE.length - 1));
        else {
          // arrows on the home page mean "pick a capsule": drop focus from any clicked button
          // so the Enter that follows grabs the capsule instead of pressing that button
          if (e.target.closest?.('button,a')) e.target.blur();
          machine.current.arrow(d);
        }
        return;
      }
      if ((e.key === ' ' || e.key === 'Enter') && pageIdx < 0 && !e.target.closest?.('button,a')) {
        e.preventDefault();
        machine.current.enter();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [pageIdx, scare, goHome, switchPage]);

  return (
    <>
      <SvgDefs />
      <Header current={pageIdx} full={!!section?.full} onHome={goHome} onPick={goPage} />
      <Machine ref={machine} onPage={pageIdx >= 0} gold={gold} cover={cover} uncover={uncover} openPage={openPage}
        onGold={() => setScare(true)} />
      <PageShell section={section} show={show} onBack={goHome}>
        {Page && <Page key={section.id} />}
      </PageShell>
      <Wipe ref={wipe} />
      <ScareModal open={scare} onClose={() => setScare(false)} />
      {/* Vercel Web Analytics: page views, no cookies (turn it on in the project's Analytics tab) */}
      <Analytics />
      {admin && <AdminPanel machine={machine} onPage={pageIdx >= 0} />}
    </>
  );
}
