// @ts-check
// Reine Bausteine für Konto und Gruppen (Supabase): Prüfen, Übersetzen, Zusammenfassen. Ohne Netzwerk und ohne Oberfläche, damit sie sich testen lassen.

export const LIMITS = Object.freeze({ name: 40, group: 60, title: 80, note: 500, comment: 500, items: 30, password: 8, passwordMax: 72, email: 254 });

/** Text ohne Steuerzeichen und spitze Klammern, Leerraum zusammengefasst, gekürzt. @param {unknown} v @param {number} max */
export const cleanLine = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** Wie cleanLine, aber Zeilenumbrüche bleiben (höchstens zwei hintereinander). @param {unknown} v @param {number} max */
export const cleanText = (v, max) => typeof v === 'string'
  ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f<>]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max)
  : '';

/** Plausible E-Mail-Adresse? (Die echte Prüfung macht die Bestätigungsmail.) @param {unknown} v */
export const isEmail = v => typeof v === 'string' && v.length <= LIMITS.email && /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/.test(v);

/** Was am Passwort fehlt, oder '' wenn es passt. @param {unknown} v */
export function passwordProblem(v) {
  if (typeof v !== 'string' || v.length < LIMITS.password) return 'Das Passwort braucht mindestens ' + LIMITS.password + ' Zeichen.';
  if (new TextEncoder().encode(v).length > LIMITS.passwordMax) return 'Das Passwort ist zu lang (höchstens ' + LIMITS.passwordMax + ' Zeichen).';
  return '';
}

/** Einladungscode: Groß, ohne Leerzeichen und Bindestriche; '' wenn er nicht passen kann. @param {unknown} v */
export function normalizeCode(v) {
  const c = typeof v === 'string' ? v.toUpperCase().replace(/[\s-]/g, '') : '';
  return /^[0-9A-F]{8}$/.test(c) ? c : '';
}
/** Code lesbar in zwei Vierergruppen. @param {string} c */
export const showCode = c => (c.length === 8 ? c.slice(0, 4) + '-' + c.slice(4) : c);

/**
 * Rückkehr aus einer Mail von Supabase (Bestätigung, Passwort vergessen): Die Daten stehen im Adressteil nach dem #.
 * @param {unknown} hash
 * @returns {null | { error: string } | { access: string, refresh: string, expires: number, type: string }}
 */
export function parseAuthReturn(hash) {
  if (typeof hash !== 'string' || hash.length < 2 || hash.length > 8000) return null;
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  if (q.has('error') || q.has('error_code')) return { error: cleanLine(q.get('error_code') || q.get('error') || 'unknown', 60) };
  const access = q.get('access_token') || '', refresh = q.get('refresh_token') || '';
  if (!access || !refresh || !/^[\w.-]{20,4000}$/.test(access) || !/^[\w.-]{6,200}$/.test(refresh)) return null;
  const expires = Number(q.get('expires_in'));
  return { access, refresh, expires: Number.isFinite(expires) && expires > 0 ? Math.min(expires, 86400) : 3600, type: cleanLine(q.get('type') || '', 20) };
}

/** Kennung der Person aus dem Zugriffstoken (nur gelesen, nicht geprüft: das macht der Server bei jeder Anfrage). @param {string} jwt */
export function userOf(jwt) {
  try {
    const part = jwt.split('.')[1] || '';
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=')));
    return { id: typeof json.sub === 'string' && /^[0-9a-f-]{36}$/.test(json.sub) ? json.sub : '', email: cleanLine(json.email, LIMITS.email), name: cleanLine(json.user_metadata?.name, LIMITS.name) };
  } catch { return { id: '', email: '', name: '' }; }
}

/** Fehler von Supabase (Code oder Meldung) als verständlicher Satz. @param {{ code?: string, message?: string, status?: number }} e */
export function explainError(e) {
  const c = String(e.code || ''), m = String(e.message || '').toLowerCase(), s = e.status || 0;
  if (c === 'offline' || c === 'network') return 'Keine Verbindung. Bitte später noch einmal versuchen.';
  if (c === 'invalid_credentials' || m.includes('invalid login credentials')) return 'E-Mail-Adresse oder Passwort stimmen nicht.';
  if (c === 'email_not_confirmed' || m.includes('email not confirmed')) return 'Bitte bestätige zuerst deine E-Mail-Adresse (Link in der Mail).';
  if (c === 'user_already_exists' || c === 'email_exists' || m.includes('already registered')) return 'Zu dieser E-Mail-Adresse gibt es schon ein Konto. Melde dich an oder setze das Passwort zurück.';
  if (c === 'weak_password' || m.includes('password should')) return 'Das Passwort ist zu schwach. Nimm ein längeres oder weniger übliches.';
  if (c === 'over_email_send_rate_limit' || c === 'over_request_rate_limit' || s === 429) return 'Zu viele Versuche. Bitte warte kurz und versuche es dann noch einmal.';
  if (c === 'same_password') return 'Das neue Passwort muss sich vom alten unterscheiden.';
  if (c === 'otp_expired' || c === 'access_denied') return 'Der Link ist abgelaufen oder wurde schon benutzt. Fordere einfach einen neuen an.';
  if (c === 'signup_disabled') return 'Neue Konten sind gerade nicht möglich.';
  if (c === 'signed_out' || c === 'refresh_token_not_found' || c === 'session_not_found') return 'Die Anmeldung ist abgelaufen. Bitte neu anmelden.';
  if (m.includes('bad_code')) return 'Diesen Einladungscode gibt es nicht. Prüfe ihn oder frag nach einem neuen.';
  if (m.includes('group_full')) return 'Die Gruppe ist voll (höchstens 50 Mitglieder).';
  if (m.includes('too_many_groups')) return 'Du hast schon 20 Gruppen angelegt.';
  if (c === 'too_large' || s === 413) return 'Das ist zu groß für den Speicher.';
  if (s === 401 || s === 403 || c === '42501') return 'Dafür fehlt die Berechtigung. Bist du noch Mitglied der Gruppe?';
  return 'Das hat nicht geklappt' + (c ? ' (' + cleanLine(c, 40) + ')' : '') + '. Bitte später noch einmal versuchen.';
}

const CATS = ['Oberteil', 'Jacke', 'Hose/Rock', 'Schuhe', 'Accessoire'];
/**
 * Teileliste eines geteilten Outfits: nur, was andere sehen sollen (Name, Kategorie, Farbe, Preis, Shop-Link). Keine Bilder, keine Kennungen, keine Tags.
 * @param {{ id: string }[]} pieces
 * @param {(id: string) => any} lookup
 */
export function postItems(pieces, lookup) {
  /** @type {{ name: string, cat: string, color?: string, price?: number, cur?: string, link?: string, wish?: true }[]} */
  const out = [];
  const seen = new Set();
  for (const p of pieces) {
    if (out.length >= LIMITS.items || !p || seen.has(p.id)) continue;
    seen.add(p.id);
    const it = lookup(p.id); if (!it) continue;
    /** @type {{ name: string, cat: string, color?: string, price?: number, cur?: string, link?: string, wish?: true }} */
    const x = { name: cleanLine(it.name, 120) || 'Teil', cat: CATS.includes(it.cat) ? it.cat : 'Accessoire' };
    if (typeof it.color === 'string' && it.color) x.color = cleanLine(it.color, 30);
    if (typeof it.price === 'number' && Number.isFinite(it.price) && it.price >= 0 && it.price <= 100000) { x.price = Math.round(it.price * 100) / 100; x.cur = /^[A-Z]{3}$/.test(it.cur) ? it.cur : 'EUR'; }
    const link = safeLink(it.link); if (link) x.link = link;
    if (it.status === 'wish') x.wish = true;
    out.push(x);
  }
  return out;
}

/** Nur http(s)-Links ohne Zugangsdaten, sonst ''. @param {unknown} u */
export function safeLink(u) {
  if (typeof u !== 'string' || u.length > 2048) return '';
  try { const x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'http:') && !x.username && !x.password ? x.href : ''; } catch { return ''; }
}

/** Teileliste aus der Datenbank fürs Anzeigen wieder prüfen (sie kann von jedem Mitglied stammen). @param {unknown} raw */
export function readItems(raw) {
  if (!Array.isArray(raw)) return [];
  return postItems(raw.slice(0, LIMITS.items).map((_, i) => ({ id: String(i) })), id => {
    const r = raw[Number(id)];
    return r && typeof r === 'object' ? { ...r, status: r.wish === true ? 'wish' : 'own' } : null;
  });
}

/** Sterne als Text, z. B. „4,5 von 5 (3 Bewertungen)“. @param {number} avg @param {number} n */
export function starText(avg, n) {
  if (!n) return 'Noch keine Bewertung';
  return (Math.round(avg * 10) / 10).toLocaleString('de-DE') + ' von 5 (' + n + (n === 1 ? ' Bewertung)' : ' Bewertungen)');
}

/** Datum eines Beitrags: „heute, 14:05“, „gestern“, sonst „12.3.2026“. @param {string} iso @param {Date} [now] */
export function whenText(iso, now = new Date()) {
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return '';
  const day = (/** @type {Date} */ x) => x.getFullYear() * 10000 + x.getMonth() * 100 + x.getDate();
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (day(d) === day(now)) return 'heute, ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  if (day(d) === day(y)) return 'gestern';
  return d.toLocaleDateString('de-DE');
}
