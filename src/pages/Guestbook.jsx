import { useEffect, useRef, useState } from 'react';
import { createMeadow, preloadCreatures } from '../lib/meadow';
import { isBad, isBadName } from '../lib/wordFilter';
import { shared, getUser, loadNotes, watchNotes, addNote, countNotes } from '../lib/store';
import { COLS, MAXLEN, NAMELEN, MAX_CREATURES } from '../data/creatures';

const LOCAL_KEY = 'jw-my-notes';
const len = (s) => [...s].length;
const cut = (s, n) => [...s].slice(0, n).join('');

// notes from other people are untrusted: drop anything malformed or unkind
function valid(e) {
  if (!e || typeof e.m !== 'string' || typeof e.n !== 'string') return null;
  const m = cut(e.m.trim(), MAXLEN), n = cut(e.n.trim(), NAMELEN), k = Number(e.k), c = Number(e.c), t = Number(e.t);
  if (!m || !n || !Number.isInteger(k) || k < 0 || k > 7 || !Number.isInteger(c) || c < 0 || c >= COLS.length || !Number.isFinite(t)) return null;
  if (isBad(m) || isBadName(n)) return null;
  return { ...e, m, n, k, c, t };
}
const same = (a, b) => a.m === b.m && a.n === b.n && a.k === b.k && a.c === b.c;

export default function Guestbook() {
  const meadowEl = useRef(null), canvas = useRef(null), bubble = useRef(null), form = useRef(null), msgInput = useRef(null), nameInput = useRef(null);
  const meadow = useRef(null);
  const notes = useRef(new Map()); // key -> note
  const uid = useRef(null);
  const lastSend = useRef(0);
  const [msg, setMsg] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [items, setItems] = useState([]);
  const [live, setLive] = useState('');
  const [total, setTotal] = useState(null); // every creature ever made

  const push = () => {
    const list = [...notes.current].sort((a, b) => b[1].t - a[1].t);
    meadow.current?.sync(list);
    setItems(list.slice(0, MAX_CREATURES));
  };

  useEffect(() => {
    preloadCreatures();
    meadow.current = createMeadow({ canvas: canvas.current, bubble: bubble.current, form: form.current });
    if (import.meta.env.DEV) window.__meadow = meadow.current; // local testing only
    let stop = null, gone = false;
    (async () => {
      if (!shared) {
        try { JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]').map(valid).filter(Boolean).forEach((e) => notes.current.set('local:' + e.t, e)); } catch { /* ignore */ }
        setLoaded(true); push();
        return;
      }
      const user = await getUser();
      if (gone) return;
      uid.current = user?.id || null;
      if (!user) setNote("you can meet everyone's creatures, but yours only lives on your screen");
      try {
        const rows = await loadNotes();
        if (gone) return;
        rows.map(valid).filter(Boolean).forEach((e) => notes.current.set('db:' + e.id, e));
        countNotes().then((n) => { if (!gone && n != null) setTotal(n); });
      } catch (e) {
        console.warn(e.message);
        setNote("the guestbook can't load right now");
      }
      setLoaded(true); push();
      stop = watchNotes(
        (row) => {
          const e = valid(row);
          if (!e) return;
          const key = 'db:' + e.id;
          if (notes.current.has(key)) return;
          // my own note coming back from the server: keep the creature that's already walking
          const pend = [...notes.current].find(([k, v]) => k.startsWith('pending:') && same(v, e));
          if (pend) { notes.current.delete(pend[0]); meadow.current.rekey(pend[0], key); }
          notes.current.set(key, e);
          setTotal((t) => (t == null ? t : t + 1));
          push();
        },
        (id) => { notes.current.delete('db:' + id); setTotal((t) => (t == null ? t : Math.max(0, t - 1))); push(); }
      );
    })();
    return () => { gone = true; stop?.(); meadow.current.destroy(); };
  }, []);

  async function submit(ev) {
    ev.preventDefault();
    setErr('');
    const m = msg.trim().replace(/\s+/g, ' '), n = name.trim().replace(/\s+/g, ' ');
    const no = (t, el) => { setErr(t); el.current?.focus(); };
    if (!m) return no('write a little note first', msgInput);
    if (len(m) > MAXLEN) return no('keep it to ' + MAXLEN + ' characters or less', msgInput);
    if (!n) return no('add your name so your creature knows who sent it', nameInput);
    if (len(n) > NAMELEN) return no('that name is a bit long. try a shorter one?', nameInput);
    if (isBad(m) || isBadName(n)) return no("hmm, let's keep it kind. try different words?", isBad(m) ? msgInput : nameInput);
    if (performance.now() - lastSend.current < 4000) return no('one at a time! your last creature is still stretching', msgInput);
    lastSend.current = performance.now();

    const entry = { m, n, k: Math.floor(Math.random() * 8), c: Math.floor(Math.random() * COLS.length), t: Date.now() };
    setMsg('');
    setLive('');
    setTimeout(() => setLive('your creature is out wandering with your note'), 50);

    if (shared && uid.current) {
      const key = 'pending:' + entry.t;
      notes.current.set(key, entry);
      meadow.current.spawn(key, entry);
      push();
      try {
        const row = await addNote(entry);
        countNotes().then((n) => { if (n != null) setTotal(n); });
        const k2 = 'db:' + row.id;
        if (notes.current.has(key)) {
          notes.current.delete(key);
          if (!notes.current.has(k2)) { notes.current.set(k2, { ...entry, ...row }); meadow.current.rekey(key, k2); }
          push();
        }
      } catch (e) {
        notes.current.delete(key);
        push();
        console.warn(e.message);
        setErr(/row-level security/i.test(e.message) ? "you've left lots of notes today! come back tomorrow"
          : /busy/i.test(e.message) ? 'the meadow is a little crowded right now. try again in a few minutes'
          : /jwt|token|foreign key|not authorized|auth/i.test(e.message) ? 'your visit got a little mixed up. refresh the page and try again!'
          : "couldn't send that one. try again?");
      }
    } else {
      const key = 'local:' + entry.t;
      notes.current.set(key, entry);
      meadow.current.spawn(key, entry);
      push();
      if (!shared) {
        const mine = [...notes.current.values()].slice(-5);
        try { localStorage.setItem(LOCAL_KEY, JSON.stringify(mine)); } catch { /* ignore */ }
      }
      if (!note) setNote('your creature only lives on this screen');
    }
  }

  const count = len(msg);
  const all = Math.max(total ?? items.length, items.length);
  const status = note || (loaded && items.length ? items.length + '/' + all + (all === 1 ? ' creature is' : ' creatures are') + ' wandering around' : '');

  return (
    <>
      <div className="meadow" ref={meadowEl}>
        <canvas ref={canvas} aria-hidden="true" />
        <div className="gbub" ref={bubble} aria-hidden="true"><span className="m" /><span className="n" /></div>
        {loaded && !items.length && <p className="gbempty">no one's here yet. be the first!</p>}
      </div>
      <ul className="sr-only" aria-label="Guestbook notes">
        {items.map(([k, e]) => <li key={k}>{e.n}: {e.m}</li>)}
      </ul>
      <form className="gbform" ref={form} onSubmit={submit} noValidate>
        <div className="fld grow">
          <label className="sr-only" htmlFor="gbmsg">Your note</label>
          <input id="gbmsg" ref={msgInput} value={msg} maxLength={60} placeholder="say something~" autoComplete="off"
            onChange={(e) => { setErr(''); setMsg(e.target.value); }} />
          <span className={'cnt' + (count > MAXLEN ? ' over' : '')} aria-hidden="true">{count}/{MAXLEN}</span>
        </div>
        <div className="fld">
          <label className="sr-only" htmlFor="gbname">Your name</label>
          <input id="gbname" ref={nameInput} value={name} maxLength={40} placeholder="your name" autoComplete="nickname"
            onChange={(e) => { setErr(''); setName(e.target.value); }} />
        </div>
        <button className="send" type="submit">send &#9825;</button>
      </form>
      <p className="err" role="alert">{err}</p>
      <p className="gbst">{status}</p>
      <p className="sr-only" role="status">{live}</p>
    </>
  );
}
