import { useEffect, useRef, useState } from 'react';
import { shared, adminSignIn, adminSignOut, isAdmin, adminWhois } from '../lib/store';

// "Mozilla/5.0 (iPhone; ...) Safari" -> "Safari on iPhone"
function browser(ua = '') {
  const b = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'browser';
  const os = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '?';
  return b + ' on ' + os;
}
const ago = (t) => { const m = Math.round((Date.now() - Date.parse(t)) / 60000); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };

// Jessie's tidy-up tool for the crayon wall, shown only at /#adminnn.
// Hiding it behind a URL just keeps it out of sight; what actually protects the wall is the
// database rule in supabase/admin.sql, which only lets her account erase other people's strokes.
export default function AdminPanel({ machine, onPage }) {
  const [state, setState] = useState('checking'); // checking | signin | admin | denied
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState(false);
  const box = useRef(null);

  // drag the panel by its title bar; it remembers where you left it
  useEffect(() => {
    const el = box.current;
    const keep = (x, y) => {
      x = Math.max(0, Math.min(innerWidth - el.offsetWidth, x));
      y = Math.max(0, Math.min(innerHeight - el.offsetHeight, y));
      Object.assign(el.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
      return [x, y];
    };
    try { const p = JSON.parse(localStorage.getItem('jw-admin-pos')); if (p) keep(p[0], p[1]); } catch { /* ignore */ }
    const bar = el.querySelector('.admin-h');
    let d = null;
    const down = (e) => {
      if (e.button > 0 || e.target.closest('button')) return;
      const r = el.getBoundingClientRect();
      d = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      bar.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    const move = (e) => { if (d) keep(e.clientX - d.dx, e.clientY - d.dy); };
    const up = () => {
      if (!d) return;
      d = null;
      const r = el.getBoundingClientRect();
      try { localStorage.setItem('jw-admin-pos', JSON.stringify([r.left, r.top])); } catch { /* ignore */ }
    };
    bar.addEventListener('pointerdown', down);
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
    bar.addEventListener('pointercancel', up);
    return () => {
      bar.removeEventListener('pointerdown', down);
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', up);
      bar.removeEventListener('pointercancel', up);
    };
  }, []);
  const [who, setWho] = useState(null); // null = loading, [] = nothing logged

  // look up where the picked visitor's doodles and notes came from
  useEffect(() => {
    if (!pick) return;
    let live = true;
    setWho(null);
    adminWhois(pick.owner).then((rows) => live && setWho(rows)).catch(() => live && setWho([]));
    return () => { live = false; };
  }, [pick?.owner]);

  useEffect(() => {
    if (!shared) { setState('denied'); setMsg('no Supabase keys, so there is no shared wall to tidy'); return; }
    isAdmin().then((ok) => setState(ok ? 'admin' : 'signin'));
  }, []);

  // switch the wall into pick mode while signed in as admin on the home page
  useEffect(() => {
    const on = state === 'admin' && !onPage;
    machine.current?.setAdmin(on, (p) => { setPick(p); setMsg(p ? '' : 'no stroke there. click right on a line'); });
    if (!on) setPick(null);
    return () => machine.current?.setAdmin(false);
  }, [state, onPage, machine]);

  async function signIn(e) {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      await adminSignIn(email.trim(), pw);
      if (await isAdmin()) location.reload(); // reload so the whole site picks up the new login
      else { await adminSignOut(); setMsg("that login isn't an admin"); }
    } catch (err) { setMsg(err.message || "couldn't sign in"); }
    setBusy(false);
  }
  async function erase(whole) {
    setBusy(true); setMsg('');
    try { await machine.current.adminErase(whole); setPick(null); setMsg(whole ? 'wall erased' : 'stroke erased'); }
    catch (err) { setMsg(err.message === 'not allowed' ? 'the database said no (are you still signed in?)' : "couldn't erase: " + err.message); }
    setBusy(false);
  }
  async function block() {
    if (!confirm("block this visitor? their doodles and guest book notes will be hidden from everyone else (they won't know)")) return;
    setBusy(true); setMsg('');
    try { await machine.current.adminBlock(); setPick(null); setMsg('visitor blocked'); }
    catch (err) { setMsg("couldn't block: " + err.message); }
    setBusy(false);
  }
  const cancel = () => { machine.current?.adminUnpick(); setPick(null); };
  const out = async () => { await adminSignOut(); location.hash = ''; location.reload(); };

  return (
    <div className="admin" ref={box} role="region" aria-label="admin">
      <p className="admin-h">admin <button type="button" className="admin-x" onClick={() => { location.hash = ''; }}>hide</button></p>
      {state === 'checking' && <p>checking…</p>}
      {state === 'signin' && (
        <form onSubmit={signIn}>
          <input type="email" placeholder="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input type="password" placeholder="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
          <button type="submit" disabled={busy}>sign in</button>
        </form>
      )}
      {state === 'admin' && (onPage ? <p>go back to the claw machine to tidy the wall</p> : !pick ? (
        <p>click any doodle line to select it</p>
      ) : (
        <>
          <p>picked stroke {pick.i + 1} of {pick.count} on this visitor’s wall</p>
          <div className="admin-who">
            <code>{pick.owner}</code>
            {who === null ? <span>looking up…</span> : !who.length ? <span>no location logged yet</span> : who.map((w, k) => (
              <span key={k}>{w.kind} · {w.country || '??'} · {w.ip || 'no IP'} · {browser(w.user_agent)} · {ago(w.at)}</span>
            ))}
          </div>
          <div className="admin-row">
            <button type="button" disabled={busy} onMouseEnter={() => machine.current.adminPreview(false)} onClick={() => erase(false)}>erase stroke</button>
            <button type="button" disabled={busy} onMouseEnter={() => machine.current.adminPreview(true)} onMouseLeave={() => machine.current.adminPreview(false)} onClick={() => erase(true)}>erase whole wall</button>
            <button type="button" disabled={busy} onMouseEnter={() => machine.current.adminPreview(true)} onMouseLeave={() => machine.current.adminPreview(false)} onClick={block}>block this visitor</button>
            <button type="button" onClick={cancel}>cancel</button>
          </div>
        </>
      ))}
      {msg && <p className="admin-msg">{msg}</p>}
      {state === 'admin' && <button type="button" className="admin-out" onClick={out}>sign out</button>}
    </div>
  );
}
