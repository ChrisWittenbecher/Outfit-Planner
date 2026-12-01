// @ts-nocheck
// Kleiner Client für Supabase (Anmeldung, Datenbank, Dateien), nur mit fetch: keine Bibliothek, kein Build-Schritt.
// Gespeichert wird nur der Auffrisch-Schlüssel (localStorage), das Zugriffstoken bleibt im Arbeitsspeicher.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { userOf } from './supamodel.js';

export const enabled = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
const KEY = 'anprobe-account';

/** @returns {{ rt?: string, id?: string, email?: string, name?: string }} */
export const account = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const keep = patch => { try { localStorage.setItem(KEY, JSON.stringify({ ...account(), ...patch })); } catch { /* Speicher gesperrt */ } };
const forget = () => { at = ''; exp = 0; try { localStorage.removeItem(KEY); } catch { /* egal */ } changed(); };
export const signedIn = () => enabled && !!account().rt;

const subs = new Set();
/** Meldet An- und Abmeldung. @param {() => void} fn */
export const onAccount = fn => { subs.add(fn); };
const changed = () => { for (const fn of subs) try { fn(); } catch { /* eine Anzeige darf die anderen nicht stören */ } };

export const fail = (code, status = 0, message = '') => Object.assign(new Error(code), { code, status, message });

let at = '', exp = 0, refreshing = null;

/** Rücksprungadresse für Mails (Bestätigung, Passwort vergessen): die App selbst, ohne Suche und Anker. */
export const returnUrl = () => location.origin + location.pathname;

async function call(path, { method = 'GET', body, headers = {}, auth = true, raw = false, retry = true } = {}) {
  const h = { apikey: SUPABASE_ANON_KEY, ...headers };
  if (auth) h.authorization = 'Bearer ' + await token();
  else h.authorization = 'Bearer ' + SUPABASE_ANON_KEY;
  if (body !== undefined && typeof body !== 'string' && !(body instanceof Blob) && !(body instanceof ArrayBuffer)) { h['content-type'] = 'application/json'; body = JSON.stringify(body); }
  let r;
  try { r = await fetch(SUPABASE_URL + path, { method, headers: h, body, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' }); }
  catch { throw fail('offline'); }
  if (r.status === 401 && auth && retry) { at = ''; return call(path, { method, body, headers: h, auth, raw, retry: false }); }   // Token kurz vor Ablauf: einmal frisch holen
  if (!r.ok) {
    let d = {}; try { d = await r.json(); } catch { /* ohne Inhalt */ }
    const code = d.error_code || d.code || (typeof d.error === 'string' ? d.error : '') || (typeof d.statusCode === 'string' ? d.statusCode : '') || 'http_' + r.status;
    throw fail(String(code).slice(0, 60), r.status, String(d.msg || d.message || d.error_description || '').slice(0, 300));
  }
  if (raw) return r;
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

function take(d) {
  if (!d || !d.access_token || !d.refresh_token) throw fail('no_session');
  at = d.access_token; exp = Date.now() + (Number(d.expires_in) || 3600) * 1000;
  const u = d.user ? { id: d.user.id, email: d.user.email || '', name: d.user.user_metadata?.name || '' } : userOf(at);
  const before = account().id;
  keep({ rt: d.refresh_token, id: u.id || '', email: String(u.email || '').slice(0, 254), name: String(u.name || '').slice(0, 40) || account().name || '' });
  if (before !== u.id) changed();
}

/** Gültiges Zugriffstoken (frischt bei Bedarf auf; mehrere gleichzeitige Anfragen teilen sich das Auffrischen). */
export async function token() {
  if (at && Date.now() < exp - 60000) return at;
  const { rt } = account();
  if (!rt) throw fail('signed_out');
  if (!refreshing) refreshing = (async () => {
    try { take(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: rt }, auth: false })); }
    catch (e) { if (e.status === 400 || e.status === 401 || e.status === 403) { forget(); throw fail('signed_out'); } throw e; }
    finally { refreshing = null; }
  })();
  await refreshing;
  return at;
}

// ---- Anmeldung ----
/** @returns {Promise<{ confirm: boolean }>} confirm = Bestätigungsmail unterwegs, noch nicht angemeldet */
export async function signUp(email, password, name) {
  const d = await call('/auth/v1/signup?redirect_to=' + encodeURIComponent(returnUrl()), { method: 'POST', body: { email, password, data: { name } }, auth: false });
  if (d && d.access_token) { take(d); return { confirm: false }; }
  return { confirm: true };
}
export async function signIn(email, password) { take(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, auth: false })); }
export async function recover(email) { await call('/auth/v1/recover?redirect_to=' + encodeURIComponent(returnUrl()), { method: 'POST', body: { email }, auth: false }); }
export async function setPassword(password) { await call('/auth/v1/user', { method: 'PUT', body: { password } }); }
/** Sitzung aus dem Link einer Mail übernehmen. @param {{ access: string, refresh: string, expires: number }} r */
export function adopt(r) { take({ access_token: r.access, refresh_token: r.refresh, expires_in: r.expires }); }
export async function signOut() {
  if (at || account().rt) { try { await call('/auth/v1/logout?scope=local', { method: 'POST' }); } catch { /* offline: hier trotzdem abmelden */ } }
  forget();
}
/** Nach dem Löschen des Kontos: nur noch hier vergessen. */
export const dropSession = forget;
export async function setName(name) {
  const { id } = account();
  await call('/rest/v1/profiles?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: { name }, headers: { prefer: 'return=minimal' } });
  keep({ name }); changed();
}

// ---- Datenbank ----
/** Anfrage an die Datenbank (PostgREST). @param {string} path z. B. 'post_feed?group_id=eq.…' */
export const db = (path, opt = {}) => call('/rest/v1/' + path, { ...opt, headers: { prefer: 'return=representation', ...(opt.headers || {}) } });
export const rpc = (fn, args = {}) => call('/rest/v1/rpc/' + fn, { method: 'POST', body: args });

// ---- Dateien ----
const enc = p => p.split('/').map(encodeURIComponent).join('/');
// Als ArrayBuffer senden: gleichwertig für den Server, und so lässt sich der Inhalt auch in der Safari-Engine der Tests mitlesen
export const upload = async (bucket, path, blob, { upsert = false, type } = {}) =>
  call(`/storage/v1/object/${bucket}/${enc(path)}`, { method: 'POST', body: await blob.arrayBuffer(), headers: { 'content-type': type || blob.type || 'application/octet-stream', 'x-upsert': String(upsert), 'cache-control': 'no-cache' } });
export const download = (bucket, path) => call(`/storage/v1/object/authenticated/${bucket}/${enc(path)}`, { raw: true });
/** Angaben zu einer Datei (eTag, Größe) oder null, wenn es sie nicht gibt. */
export async function info(bucket, path) {
  const i = path.lastIndexOf('/'), dir = path.slice(0, i), file = path.slice(i + 1);
  const list = await call(`/storage/v1/object/list/${bucket}`, { method: 'POST', body: { prefix: dir, search: file, limit: 10, offset: 0 } });
  const f = Array.isArray(list) ? list.find(x => x && x.name === file) : null;
  if (!f || !f.id) return null;
  const m = f.metadata || {};
  return { tag: String(m.eTag || f.updated_at || ''), size: Number(m.size) || 0 };
}
export const remove = (bucket, paths) => call(`/storage/v1/object/${bucket}`, { method: 'DELETE', body: { prefixes: paths } });
/** Zeitlich begrenzte Adressen für Bilder (eine Anfrage für viele Dateien). @returns {Promise<Map<string, string>>} */
export async function signed(bucket, paths, seconds = 3600) {
  const out = new Map();
  if (!paths.length) return out;
  const list = await call(`/storage/v1/object/sign/${bucket}`, { method: 'POST', body: { expiresIn: seconds, paths } });
  for (const x of Array.isArray(list) ? list : []) {
    if (x && typeof x.signedURL === 'string' && x.signedURL.startsWith('/') && !x.error) out.set(x.path, SUPABASE_URL + '/storage/v1' + x.signedURL);
  }
  return out;
}
