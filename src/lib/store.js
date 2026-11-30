// Shared data. With Supabase keys in .env.local, doodles, guest book notes and letters are
// shared with every visitor. Without keys, the site still works, but everything stays on
// the visitor's own screen.
import { createClient } from '@supabase/supabase-js';
import { getCaptchaToken } from './captcha';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = url && key ? createClient(url, key) : null;
export const shared = !!supabase;

// Each visitor quietly gets an anonymous account, so they can only ever change their own rows.
let userPromise = null;
export function getUser() {
  if (!supabase) return Promise.resolve(null);
  if (!userPromise) {
    userPromise = (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        // the saved sign-in can go stale (expired, or the guest account was deleted in the dashboard):
        // check it with the server, and if it's no good, start over with a fresh guest account
        const check = await supabase.auth.getUser();
        if (!check.error && check.data.user) return check.data.user;
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      }
      const captchaToken = await getCaptchaToken();
      const res = await supabase.auth.signInAnonymously(captchaToken ? { options: { captchaToken } } : undefined);
      if (res.error) throw res.error;
      return res.data.user;
    })().catch((e) => {
      console.warn('Guest sign-in failed, so this visit is local only:', e.message);
      return null;
    });
  }
  return userPromise;
}

const withTimeout = (p, ms = 10000) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

/* ---------- doodles: one row per visitor holding all their strokes ---------- */
export async function loadDoodles() {
  const { data, error } = await withTimeout(
    supabase.from('doodles').select('owner,strokes').order('updated_at', { ascending: false }).limit(150)
  );
  if (error) throw error;
  return data;
}
export function watchDoodles(onChange) {
  const ch = supabase
    .channel('doodles-feed')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'doodles' }, onChange)
    .subscribe();
  return () => supabase.removeChannel(ch);
}
// updated_at is set by the database (see supabase/rate_limits.sql), not by the visitor
export async function saveDoodles(owner, strokes) {
  const { error } = await supabase
    .from('doodles')
    .upsert({ owner, strokes });
  if (error) throw error;
}

/* ---------- guest book ---------- */
export const rowToNote = (r) => ({ id: r.id, owner: r.owner, m: r.msg, n: r.name, k: r.kind, c: r.color, t: Date.parse(r.created_at) });

export async function loadNotes() {
  const { data, error } = await withTimeout(
    supabase.from('guestbook').select('id,owner,msg,name,kind,color,created_at').order('created_at', { ascending: false }).limit(80)
  );
  if (error) throw error;
  return data.map(rowToNote);
}
export function watchNotes(onInsert, onDelete) {
  const ch = supabase
    .channel('guestbook-feed')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'guestbook' }, (p) => onInsert(rowToNote(p.new)))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'guestbook' }, (p) => onDelete(p.old.id))
    .subscribe();
  return () => supabase.removeChannel(ch);
}
export async function addNote({ m, n, k, c }) {
  const { data, error } = await supabase
    .from('guestbook')
    .insert({ msg: m, name: n, kind: k, color: c })
    .select('id,owner,msg,name,kind,color,created_at')
    .single();
  if (error) throw error;
  return rowToNote(data);
}

/* ---------- letters: anyone can send one, only Jessie can read them (in the Supabase dashboard) ---------- */
export async function sendLetter({ name, email, message }) {
  const { error } = await supabase.from('letters').insert({ name, email, message });
  if (error) throw error;
}

/* ---------- admin (Jessie only): sign in with her own login, then tidy the crayon wall ---------- */
// The database decides who's an admin (supabase/admin.sql); these only work for that account.
export async function adminSignIn(email, password) {
  const captchaToken = await getCaptchaToken();
  const { error } = await supabase.auth.signInWithPassword({ email, password, ...(captchaToken ? { options: { captchaToken } } : {}) });
  if (error) throw error;
  userPromise = null;
}
export async function adminSignOut() {
  await supabase.auth.signOut();
  userPromise = null;
}
export async function isAdmin() {
  const { data: s } = await supabase.auth.getSession();
  if (!s.session || s.session.user.is_anonymous) return false;
  const { data, error } = await supabase.rpc('is_admin');
  return !error && data === true;
}
export async function adminSetWall(owner, strokes) {
  const { data, error } = await supabase.from('doodles').update({ strokes }).eq('owner', owner).select('owner');
  if (error) throw error;
  if (!data?.length) throw new Error('not allowed');
}
export async function adminDeleteWall(owner) {
  const { data, error } = await supabase.from('doodles').delete().eq('owner', owner).select('owner');
  if (error) throw error;
  if (!data?.length) throw new Error('not allowed');
}
// shadow-ban: their doodles and notes vanish for everyone else (supabase/block.sql)
export async function adminBlock(owner) {
  const { error } = await supabase.rpc('admin_block', { target: owner });
  if (error) throw error;
}
// where a visitor's doodles/notes came from: last few IPs, countries, browsers (supabase/request_log.sql)
export async function adminWhois(owner) {
  const { data, error } = await supabase.rpc('admin_whois', { target: owner });
  if (error) throw error;
  return data || [];
}
// how many people have ever doodled (supabase/doodlers.sql); null if that isn't set up
export async function doodlerCount() {
  const { data, error } = await supabase.rpc('doodler_count');
  return error ? null : Number(data);
}
// how many guest book notes (creatures) exist in total, not just the newest ones on screen
export async function countNotes() {
  const { count, error } = await supabase.from('guestbook').select('id', { count: 'exact', head: true });
  return error ? null : count;
}
