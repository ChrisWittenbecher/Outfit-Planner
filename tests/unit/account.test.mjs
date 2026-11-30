import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  LIMITS, cleanLine, cleanText, explainError, isEmail, normalizeCode, parseAuthReturn, passwordProblem, postItems, readItems, safeLink, showCode, starText, userOf, whenText,
} from '../../js/supamodel.js';

const read = f => readFile(new URL('../../' + f, import.meta.url), 'utf8');

test('Supabase-Adresse steht in der Inhaltsrichtlinie (oder Konto und Gruppen sind aus)', async () => {
  const cfg = await read('js/config.js');
  const url = (cfg.match(/SUPABASE_URL = '([^']*)'/) || [])[1], key = (cfg.match(/SUPABASE_ANON_KEY = '([^']*)'/) || [])[1];
  assert.notEqual(url, undefined); assert.notEqual(key, undefined);
  assert.equal(!!url, !!key, 'Adresse und Schlüssel gehören zusammen');
  const connect = (await read('index.html')).match(/connect-src ([^;"]*)/)[1].split(' ');
  if (url) { assert.match(url, /^https:\/\/[a-z0-9-]+\.supabase\.co$/); assert.ok(connect.includes(url), 'connect-src enthält ' + url); }
  else assert.ok(!connect.some(c => c.includes('supabase')), 'ohne Supabase keine Freigabe');
  assert.doesNotMatch(cfg, /service_role|GOOGLE_CLIENT/, 'kein Dienst-Schlüssel und keine Google-Reste im Code');
});

test('Google ist vollständig entfernt (Seite, Module, Inhaltsrichtlinie)', async () => {
  const html = await read('index.html');
  assert.doesNotMatch(html, /google/i);
  for (const f of ['js/cloud.js', 'js/config.js', 'js/supa.js', 'js/groups.js']) assert.doesNotMatch((await read(f)).replace(/OLD_GOOGLE[^;]*;|retireGoogle|Google-Sicherung gibt es nicht mehr/g, ''), /googleapis|accounts\.google|GOOGLE_CLIENT_ID/, f);
});

test('Schema: jede Tabelle hat Row Level Security, Gäste bekommen nichts', async () => {
  const sql = await read('supabase/schema.sql');
  const tables = [...sql.matchAll(/create table if not exists public\.(\w+)/g)].map(m => m[1]);
  assert.deepEqual(tables.sort(), ['comments', 'group_members', 'groups', 'posts', 'profiles', 'ratings']);
  for (const t of tables) assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`), t);
  assert.match(sql, /revoke all on public\.profiles, public\.groups, public\.group_members, public\.posts, public\.ratings, public\.comments, public\.post_feed from anon/);
  assert.match(sql, /with \(security_invoker = on\)/, 'die Übersicht läuft mit den Rechten der Person');
  for (const fn of sql.matchAll(/create or replace function public\.(\w+)[^$]*?security definer([^$]*?)as \$\$/g)) assert.match(fn[2], /set search_path = ''/, fn[1] + ' braucht einen festen search_path');
  assert.match(sql, /'backups', 'backups', false/); assert.match(sql, /'posts', 'posts', false/);
});

test('Text säubern: keine Steuerzeichen, keine spitzen Klammern, gekürzt', () => {
  assert.equal(cleanLine('  <b>Hallo</b>\u0000 Welt  ', 40), 'b Hallo /b Welt');
  assert.equal(cleanLine('x'.repeat(100), 10), 'x'.repeat(10));
  assert.equal(cleanLine(5, 10), '');
  assert.equal(cleanText('Zeile 1\r\n\r\n\r\n\r\nZeile 2\t<script>', 100), 'Zeile 1\n\nZeile 2 script');
});

test('E-Mail und Passwort', () => {
  for (const ok of ['a@b.de', 'erika.muster+test@example.org']) assert.equal(isEmail(ok), true, ok);
  for (const bad of ['', 'a@b', 'a b@c.de', '<a@b.de>', 'a@b.d', null, 'x'.repeat(250) + '@b.de']) assert.equal(isEmail(bad), false, String(bad));
  assert.match(passwordProblem('kurz'), /mindestens 8/);
  assert.equal(passwordProblem('lang-genug-1'), '');
  assert.match(passwordProblem('ä'.repeat(40)), /zu lang/);   // 80 Bytes: mehr nimmt bcrypt nicht
  assert.equal(LIMITS.password, 8);
});

test('Einladungscode: Groß- und Kleinschreibung, Bindestrich und Leerzeichen egal', () => {
  assert.equal(normalizeCode('3f9a-c21b'), '3F9AC21B');
  assert.equal(normalizeCode(' 3F9A C21B '), '3F9AC21B');
  for (const bad of ['', '3F9A', 'ZZZZZZZZ', '3F9AC21B1', null, "' or 1=1"]) assert.equal(normalizeCode(bad), '', String(bad));
  assert.equal(showCode('3F9AC21B'), '3F9A-C21B');
});

test('Rückkehr aus der Mail: Sitzung, Fehler oder nichts', () => {
  const at = 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ sub: '0f8fad5b-d9cb-469f-a165-70867728950e', email: 'erika@example.org', user_metadata: { name: 'Erika <M>' } })).toString('base64url') + '.sig';
  const r = parseAuthReturn(`#access_token=${at}&expires_in=3600&refresh_token=abc123def&token_type=bearer&type=recovery`);
  assert.deepEqual(r, { access: at, refresh: 'abc123def', expires: 3600, type: 'recovery' });
  assert.deepEqual(parseAuthReturn('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid'), { error: 'otp_expired' });
  for (const none of ['', '#', '#vorschlaege', '#gruppen', '#access_token=x', null, '#access_token=<script>&refresh_token=abc123def']) assert.equal(parseAuthReturn(none), null, String(none));
  assert.equal(parseAuthReturn(`#access_token=${at}&refresh_token=abc123def&expires_in=999999`).expires, 86400);
  assert.deepEqual(userOf(at), { id: '0f8fad5b-d9cb-469f-a165-70867728950e', email: 'erika@example.org', name: 'Erika M' });
  assert.deepEqual(userOf('kaputt'), { id: '', email: '', name: '' });
});

test('Fehlermeldungen sind verständlich und verraten nichts Technisches', () => {
  assert.match(explainError({ code: 'invalid_credentials', status: 400 }), /Passwort stimmen nicht/);
  assert.match(explainError({ code: 'email_not_confirmed' }), /bestätige/);
  assert.match(explainError({ code: 'user_already_exists' }), /schon ein Konto/);
  assert.match(explainError({ code: 'P0001', message: 'bad_code' }), /Einladungscode/);
  assert.match(explainError({ code: 'offline' }), /Keine Verbindung/);
  assert.match(explainError({ status: 429 }), /Zu viele/);
  assert.match(explainError({ code: 'otp_expired' }), /abgelaufen/);
  assert.match(explainError({ code: 'x<script>' }), /\(x script\)/);
});

test('Geteiltes Outfit: nur Name, Kategorie, Farbe, Preis, Link und Wunsch, keine Bilder', () => {
  const items = { a: { id: 'a', name: 'Hemd', cat: 'Oberteil', color: 'Blau', price: 49.999, cur: 'EUR', link: 'https://shop.example/h', img: 'data:image/png;base64,AAAA', tags: ['Büro'], status: 'wish' },
    b: { id: 'b', name: '<b>Hose</b>', cat: 'Unsinn', price: null, link: 'javascript:alert(1)' }, c: { id: 'c', name: 'Schuh', cat: 'Schuhe', price: 80, cur: 'xx', link: 'https://u:p@shop.example' } };
  const out = postItems([{ id: 'a' }, { id: 'b' }, { id: 'a' }, { id: 'weg' }, { id: 'c' }], id => items[id]);
  assert.deepEqual(out, [
    { name: 'Hemd', cat: 'Oberteil', color: 'Blau', price: 50, cur: 'EUR', link: 'https://shop.example/h', wish: true },
    { name: 'b Hose /b', cat: 'Accessoire' },
    { name: 'Schuh', cat: 'Schuhe', price: 80, cur: 'EUR' },
  ]);
  assert.ok(!JSON.stringify(out).includes('data:'));
  assert.equal(postItems(Array.from({ length: 50 }, (_, i) => ({ id: 'x' + i })), id => ({ name: id, cat: 'Oberteil' })).length, LIMITS.items);
});

test('Teileliste aus der Datenbank wird beim Anzeigen erneut geprüft', () => {
  assert.deepEqual(readItems([{ name: 'Hemd', cat: 'Oberteil', link: 'javascript:alert(1)', wish: 'ja', img: 'x' }, null, 'kaputt']), [{ name: 'Hemd', cat: 'Oberteil' }]);
  assert.deepEqual(readItems('kein Array'), []);
  assert.equal(safeLink('http://a.example/x'), 'http://a.example/x');
  assert.equal(safeLink('data:text/html,1'), '');
});

test('Sterne und Datum als Text', () => {
  assert.equal(starText(0, 0), 'Noch keine Bewertung');
  assert.equal(starText(4.25, 1), '4,3 von 5 (1 Bewertung)');
  assert.equal(starText(3, 4), '3 von 5 (4 Bewertungen)');
  const now = new Date(2026, 10, 30, 15, 0);
  assert.match(whenText(new Date(2026, 10, 30, 9, 5).toISOString(), now), /^heute, 09:05$/);
  assert.equal(whenText(new Date(2026, 10, 29, 23, 0).toISOString(), now), 'gestern');
  assert.equal(whenText(new Date(2026, 2, 12, 12).toISOString(), now), '12.3.2026');
  assert.equal(whenText('kaputt', now), '');
});
