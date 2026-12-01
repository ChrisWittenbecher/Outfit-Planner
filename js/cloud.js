// @ts-nocheck
// Konto und Sicherung: Anmeldung mit E-Mail und Passwort (Supabase). Der ganze Stand liegt als eine Datei im eigenen Ordner des Kontos
// (Speicher „backups“, nur die Person selbst darf sie lesen) und ist auf jedem angemeldeten Gerät aktuell.
import * as Scraper from './scraper.js';
import { $, CATS, state } from './core.js';
import { cleanPieces, fixOrder } from './board.js';
import { renderAll } from './render.js';
import { closeDialog, showDialog } from './sheet.js';
import { confirmBox, toast } from './ui.js';
import { step, undo } from './history.js';
import { flush } from './storage.js';
import { mergeData } from './syncmerge.js';
import * as S from './supa.js';
import { LIMITS, cleanLine, explainError, isEmail, parseAuthReturn, passwordProblem } from './supamodel.js';

export const cloudEnabled = S.enabled;
export const signedIn = S.signedIn;

const SYNC = 'anprobe-sync', OLD_GOOGLE = 'anprobe-cloud', BUCKET = 'backups';
// Änderungen gehen fast sofort hinaus (kurz gebündelt); fremde Änderungen holt die App alle paar Sekunden, solange sie offen ist.
const DELAY = 1500, POLL = 15000;

// ---- Abgleichstand (gehört zu genau einem Konto) ----
/** @returns {{uid?: string, base?: string, dirty?: boolean, last?: number}} */
const meta = () => {
  try { const v = JSON.parse(localStorage.getItem(SYNC) || '{}'), id = S.account().id; return v && typeof v === 'object' && v.uid === id ? v : { uid: id }; }
  catch { return { uid: S.account().id }; }
};
const save = patch => { try { localStorage.setItem(SYNC, JSON.stringify({ ...meta(), ...patch, uid: S.account().id })); } catch { /* Speicher gesperrt */ } };
const file = () => S.account().id + '/data.json';

// ---- Abgleich ----
const exportText = () => { state.data.board = state.board; return JSON.stringify(state.data); };
let applying = false, chain = Promise.resolve(), timer = 0, lastCheck = 0, parked = false, info = { kind: 'idle', text: '' };

function setInfo(kind, text) { info = { kind, text }; paint(); }

async function apply(r, why) {
  applying = true;
  try {
    step();
    state.data = { items: r.items, outfits: r.outfits, wears: r.wears, plans: r.plans };
    state.board = fixOrder(cleanPieces(r.board)); state.sel = null; state.fitted = false;
    renderAll(); await flush();
  } finally { applying = false; }
  if (why) toast(why, { action: { label: 'Rückgängig', fn: undo } });
}

const parse = text => { const r = Scraper.parseBackup(text, CATS); if (!r.ok) throw S.fail('bad_remote'); return r; };
/** Gleicher Inhalt hier und im Konto? Beide Seiten laufen durch dieselbe Bereinigung, dann wird verglichen. */
function sameState(remote) {
  try {
    const mine = Scraper.parseBackup(exportText(), CATS);
    if (!mine.ok) return false;
    const pick = x => JSON.stringify({ items: x.items, outfits: x.outfits, wears: x.wears, plans: x.plans });
    return pick(mine) === pick(remote);
  } catch { return false; }
}
const empty = () => !state.data.items.length && !state.data.outfits.length;

async function remote() { return S.info(BUCKET, file()); }
async function upload(text) {
  if (text.length > Scraper.BACKUP_LIMITS.bytes) throw S.fail('too_large');
  await S.upload(BUCKET, file(), new Blob([text], { type: 'application/json' }), { upsert: true, type: 'application/json' });
  return (await remote())?.tag || '';
}
async function download(r) {
  if (r.size > Scraper.BACKUP_LIMITS.bytes) throw S.fail('too_large');
  return (await S.download(BUCKET, file())).text();
}

function askConflict() {
  return new Promise(res => {
    const dlg = $('cloudConflict');
    const pick = v => () => { dlg.dataset.pick = v; closeDialog(dlg); };
    for (const [id, v] of [['ccMerge', 'merge'], ['ccRemote', 'remote'], ['ccLocal', 'local']]) $(id).onclick = pick(v);
    dlg.addEventListener('close', () => res(dlg.dataset.pick || ''), { once: true });
    delete dlg.dataset.pick;
    showDialog(dlg);
  });
}

async function run() {
  if (!S.signedIn()) return;
  setInfo('busy', 'Gleiche mit deinem Konto ab …');
  const m = meta(), r = await remote();
  const dirty = m.dirty || (!m.base && !empty());
  const stamp = () => { save({ last: Date.now() }); lastCheck = Date.now(); setInfo('ok', ''); };
  if (!r) { if (!empty()) save({ base: await upload(exportText()), dirty: false }); stamp(); return; }
  if (m.base && r.tag === m.base) { if (m.dirty) save({ base: await upload(exportText()), dirty: false }); stamp(); return; }
  // Das Konto hat einen anderen Stand als beim letzten Abgleich (oder dieses Gerät ist neu angemeldet)
  const theirs = parse(await download(r));
  if (!dirty) { await apply(theirs, 'Stand aus deinem Konto geholt'); save({ base: r.tag, dirty: false }); stamp(); return; }
  if (sameState(theirs)) { save({ base: r.tag, dirty: false }); stamp(); return; }   // gleicher Inhalt: kein Rückfragen nötig
  const choice = await askConflict();
  if (choice === 'remote') { await apply(theirs, 'Stand aus deinem Konto übernommen'); save({ base: r.tag, dirty: false }); }
  else if (choice === 'local') { save({ base: await upload(exportText()), dirty: false }); toast('Dieser Stand liegt jetzt in deinem Konto'); }
  else if (choice === 'merge') {
    await apply({ ...theirs, ...mergeData({ ...state.data, board: state.board }, theirs) }, 'Beide Stände zusammengeführt');
    save({ base: await upload(exportText()), dirty: false });
  } else { parked = true; setInfo('warn', 'Abgleich offen: Dieser Stand und dein Konto unterscheiden sich. Er wird bei der nächsten Änderung erneut angeboten.'); return; }
  stamp();
}

function explain(e) {
  const c = e.code || '';
  if (c === 'signed_out') return ['warn', 'Die Anmeldung ist abgelaufen. Bitte neu anmelden.'];
  if (c === 'offline') return ['warn', 'Keine Verbindung. Der Abgleich läuft später von selbst.'];
  if (c === 'too_large' || e.status === 413) return ['error', 'Der Stand ist zu groß für den Abgleich (höchstens 50 MB).'];
  if (c === 'bad_remote') return ['error', 'Der Stand in deinem Konto ist nicht lesbar. Dein Stand hier bleibt unverändert.'];
  return ['error', 'Der Abgleich ist fehlgeschlagen (' + (cleanLine(c, 40) || 'unbekannt') + '). Dein Stand hier ist sicher.'];
}

/** Ein Abgleich nach dem anderen; Fehler werden angezeigt, nie geworfen. */
export function syncNow() {
  return (chain = chain.then(run).catch(e => {
    const [kind, text] = explain(e); setInfo(kind, text);
    if (e.code === 'signed_out') toast(text, { ms: 12000, action: { label: 'Anmelden', fn: () => openAuth('in') } });
  }));
}
function later() { clearTimeout(timer); timer = setTimeout(syncNow, DELAY); }

// ---- Dialog „Anmelden“: Anmelden, Registrieren, Passwort vergessen, neues Passwort ----
const dlg = $('authDlg');
let mode = 'in';
const MODES = {
  in: { title: 'Anmelden', ok: 'Anmelden', text: 'Mit deinem Konto ist dein Schrank auf jedem Gerät aktuell, und du kannst Outfits in Gruppen teilen.' },
  up: { title: 'Konto anlegen', ok: 'Konto anlegen', text: 'Dein Name ist für Mitglieder deiner Gruppen sichtbar, deine E-Mail-Adresse nicht. Du bekommst eine Mail zur Bestätigung.' },
  forgot: { title: 'Passwort vergessen', ok: 'Link senden', text: 'Wir schicken dir einen Link, mit dem du ein neues Passwort festlegst.' },
  reset: { title: 'Neues Passwort', ok: 'Passwort speichern', text: 'Lege ein neues Passwort für dein Konto fest.' },
};
function authMsg(text, err = false) { const s = $('authMsg'); s.textContent = text; s.hidden = !text; s.classList.toggle('err', err); }
export function openAuth(m = 'in') {
  mode = m; const c = MODES[m];
  $('authTitle').textContent = c.title; $('authText').textContent = c.text; $('authOk').textContent = c.ok;
  $('authNameRow').hidden = m !== 'up'; $('authMailRow').hidden = m === 'reset'; $('authPassRow').hidden = m === 'forgot';
  $('authPass').autocomplete = m === 'in' ? 'current-password' : 'new-password';
  $('authPassHint').hidden = m !== 'up' && m !== 'reset';
  $('authToUp').hidden = m !== 'in'; $('authToIn').hidden = m !== 'up' && m !== 'forgot'; $('authToForgot').hidden = m !== 'in';
  $('authPass').value = ''; authMsg('');
  if (!dlg.open) showDialog(dlg);
  const first = m === 'up' ? $('authName') : m === 'reset' ? $('authPass') : $('authMail');
  first.focus();
}
let busy = false;
async function submit() {
  if (busy) return;
  const name = cleanLine($('authName').value, LIMITS.name), mail = $('authMail').value.trim().toLowerCase(), pass = $('authPass').value;
  if (mode === 'up' && !name) return authMsg('Bitte gib einen Namen ein.', true);
  if (mode !== 'reset' && !isEmail(mail)) return authMsg('Bitte gib eine gültige E-Mail-Adresse ein.', true);
  if ((mode === 'up' || mode === 'reset') && passwordProblem(pass)) return authMsg(passwordProblem(pass), true);
  if (mode === 'in' && !pass) return authMsg('Bitte gib dein Passwort ein.', true);
  busy = true; $('authOk').setAttribute('aria-busy', 'true'); $('authOk').disabled = true;
  try {
    if (mode === 'in') { await S.signIn(mail, pass); closeDialog(dlg); toast('Angemeldet'); }
    else if (mode === 'up') {
      const r = await S.signUp(mail, pass, name);
      if (r.confirm) { $('authPass').value = ''; authMsg('Fast geschafft: Wir haben dir eine Mail an ' + mail + ' geschickt. Öffne den Link darin, dann bist du angemeldet.'); }
      else { closeDialog(dlg); toast('Konto angelegt, du bist angemeldet'); }
    } else if (mode === 'forgot') { await S.recover(mail); authMsg('Wenn es ein Konto zu ' + mail + ' gibt, ist der Link unterwegs. Schau auch im Spam-Ordner nach.'); }
    else { await S.setPassword(pass); closeDialog(dlg); toast('Neues Passwort gespeichert'); }
  } catch (e) { authMsg(explainError(e), true); }
  finally { busy = false; $('authOk').removeAttribute('aria-busy'); $('authOk').disabled = false; }
}
$('authForm').addEventListener('submit', e => { e.preventDefault(); submit(); });
$('authToUp').onclick = () => openAuth('up');
$('authToIn').onclick = () => openAuth('in');
$('authToForgot').onclick = () => openAuth('forgot');
$('authClose').onclick = () => closeDialog(dlg);

/** Rückkehr aus einer Mail (Bestätigung oder „Passwort vergessen“): Sitzung übernehmen, Adresszeile aufräumen. */
function comeBack() {
  const ret = parseAuthReturn(location.hash);
  if (!ret) return;
  history.replaceState(null, '', location.pathname + location.search);   // Schlüssel sofort aus der Adresszeile nehmen
  if ('error' in ret) { toast(explainError({ code: ret.error }), { kind: 'error', ms: 9000 }); return; }
  try { S.adopt(ret); } catch { toast('Die Anmeldung über den Link hat nicht geklappt.', { kind: 'error' }); return; }
  if (ret.type === 'recovery') openAuth('reset');
  else toast(ret.type === 'signup' ? 'E-Mail bestätigt, du bist angemeldet' : 'Angemeldet');
}

async function signOutFlow() {
  if (!await confirmBox({ title: 'Abmelden?', text: 'Dein Stand im Konto bleibt erhalten, hier wird er nicht mehr abgeglichen. Die Daten auf diesem Gerät bleiben unverändert.', ok: 'Abmelden', danger: true })) return;
  clearTimeout(timer); await S.signOut(); setInfo('idle', ''); toast('Abgemeldet');
}

async function deleteFlow() {
  if (!await confirmBox({ title: 'Konto löschen?', text: 'Gelöscht werden dein Konto, die Sicherung, deine Mitgliedschaften, Beiträge, Bewertungen und Kommentare sowie Gruppen, die du angelegt hast. Die Daten auf diesem Gerät bleiben. Das lässt sich nicht rückgängig machen.', ok: 'Endgültig löschen', danger: true })) return;
  try {
    const { id } = S.account();
    clearTimeout(timer);
    const mine = await S.db('posts?select=image&author=eq.' + encodeURIComponent(id));   // Bilder der eigenen Beiträge, solange die Rechte noch gelten
    const owned = await S.db('groups?select=id&owner=eq.' + encodeURIComponent(id));
    const images = (mine || []).map(p => p.image);
    for (const g of owned || []) for (const p of await S.db('posts?select=image&group_id=eq.' + encodeURIComponent(g.id)) || []) images.push(p.image);
    if (images.length) await S.remove('posts', [...new Set(images)]).catch(() => {});
    await S.remove(BUCKET, [file()]).catch(() => {});
    await S.rpc('delete_account');
    S.dropSession(); try { localStorage.removeItem(SYNC); } catch { /* egal */ }
    setInfo('idle', ''); toast('Dein Konto ist gelöscht');
  } catch (e) { toast(explainError(e), { kind: 'error' }); }
}

// ---- Konto-Knopf oben rechts und Menü ----
function paintAccount(on, a) {
  const acct = $('cloudBtn'); if (!acct) return;
  const ico = acct.querySelector('.acct-ico'), init = $('cloudInit');
  const word = cloudEnabled ? 'Anmelden' : 'Backup';
  const label = on ? 'Konto' + (a.name ? ': ' + a.name : '') : cloudEnabled ? 'Anmelden und Backup' : 'Backup und Wiederherstellen';
  acct.toggleAttribute('data-on', on); acct.setAttribute('aria-label', label);
  acct.title = on ? label : cloudEnabled ? 'Anmelden (dein Schrank wird in deinem Konto gesichert, Gruppen werden möglich), Backup und Wiederherstellen' : label;
  acct.querySelector('.acct-label').textContent = word;
  acct.setAttribute('aria-haspopup', 'true'); acct.setAttribute('aria-expanded', String($('acctMenu').matches(':popover-open')));
  $('cloudWho').hidden = !on; $('cloudState').hidden = !on; $('cloudOut').hidden = !on; $('cloudDel').hidden = !on; $('cloudIn').hidden = on || !cloudEnabled;
  const letter = (a.name || a.email || '?').trim().charAt(0).toUpperCase();
  ico.toggleAttribute('hidden', on); init.hidden = !on; init.textContent = on ? letter : '';
  if (on) { $('cloudName').textContent = a.name || 'Mein Konto'; $('cloudMail').textContent = a.email || ''; $('cloudWhoInit').textContent = letter; }
}

function paint() {
  const on = S.signedIn(), m = meta();
  paintAccount(on, S.account());
  const when = m.last ? new Date(m.last).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  const st = $('cloudState');
  st.textContent = !on ? '' : info.text || (m.dirty ? 'Änderungen werden gesichert …' : when ? 'Gesichert: ' + when + ' Uhr' : 'Noch nicht abgeglichen.');
  st.dataset.kind = !on ? '' : info.kind !== 'idle' && info.kind !== 'ok' ? info.kind : m.dirty ? 'busy' : 'ok';
}

// ---- Dropdown am Konto-Knopf (Popover-Element: Esc und Klick daneben schließen von selbst) ----
let menuClosedAt = 0;
const menu = () => $('acctMenu');
function closeMenu() { try { if (menu().matches(':popover-open')) menu().hidePopover(); } catch { /* schon zu */ } }
/** Rechte Kante des Menüs: am Konto-Knopf, aber so weit nach rechts, dass die linke Kante im Bild bleibt (am Handy steht der Knopf in der zweiten Zeile, nicht am Rand). */
function menuEdge(width) {
  const vw = document.documentElement.clientWidth;
  return Math.min(vw - 8, Math.max($('cloudBtn').getBoundingClientRect().right, width + 8));
}
function placeMenu() {
  const r = $('cloudBtn').getBoundingClientRect(), m = menu(), vw = document.documentElement.clientWidth;
  m.style.top = Math.round(r.bottom + 8) + 'px';
  m.style.right = Math.max(8, Math.round(vw - menuEdge(Math.min(300, vw - 16)))) + 'px';
}
function toggleMenu() {
  if (menu().matches(':popover-open')) { closeMenu(); return; }
  paint(); placeMenu(); menu().showPopover();
  // Genau an die Kante setzen: Scrollleisten verschieben die Bezugsbreite, daher nach dem Öffnen mit der echten Breite nachmessen
  const dx = menu().getBoundingClientRect().right - menuEdge(menu().offsetWidth);   // offsetWidth: unabhängig von der Einblend-Animation (sie skaliert das Menü kurz)
  if (Math.abs(dx) > 0.5) menu().style.right = Math.max(8, (parseFloat(menu().style.right) || 0) + Math.round(dx)) + 'px';
}

/** Die frühere Google-Sicherung gibt es nicht mehr: alten Schlüssel vergessen und einmal Bescheid sagen. */
function retireGoogle() {
  let had = false;
  try { had = !!JSON.parse(localStorage.getItem(OLD_GOOGLE) || '{}').rt; localStorage.removeItem(OLD_GOOGLE); } catch { /* egal */ }
  if (had) toast('Die Google-Sicherung gibt es nicht mehr. Deine Daten auf diesem Gerät sind unverändert.' + (cloudEnabled ? ' Neu: ein eigenes Konto mit E-Mail und Passwort (oben rechts).' : ' Lege bitte ab und zu ein Backup an.'), { ms: 15000, action: cloudEnabled ? { label: 'Konto', fn: () => openAuth('up') } : undefined });
}

export function startCloud() {
  // Das Konto-Menü gibt es immer, denn Backup und Wiederherstellen liegen darin; Anmelden nur mit eingerichtetem Supabase
  $('cloudBtn').hidden = false;
  $('cloudBtn').onclick = () => { if (Date.now() - menuClosedAt > 200) toggleMenu(); };   // Klick auf den Knopf bei offenem Menü: nur schließen
  menu().addEventListener('beforetoggle', e => { if (e.newState === 'closed') menuClosedAt = Date.now(); });   // Klick-daneben schließt schon beim Drücken, vor dem Klick-Ereignis
  menu().addEventListener('toggle', e => { $('cloudBtn').setAttribute('aria-expanded', String(e.newState === 'open')); });
  addEventListener('resize', closeMenu);
  for (const id of ['exp', 'imp']) $(id).addEventListener('click', closeMenu);   // die Aktion selbst hängt in exchange.js
  retireGoogle();
  paint();
  if (!cloudEnabled) return;
  S.onAccount(() => { parked = false; paint(); if (S.signedIn()) syncNow(); });
  $('cloudIn').onclick = () => { closeMenu(); openAuth('in'); };
  $('cloudOut').onclick = async () => { closeMenu(); await signOutFlow(); paint(); };
  $('cloudDel').onclick = async () => { closeMenu(); await deleteFlow(); paint(); };
  document.addEventListener('anprobe:saved', () => { if (applying || !S.signedIn()) return; parked = false; save({ dirty: true }); paint(); later(); });
  document.addEventListener('visibilitychange', () => {
    if (!S.signedIn()) return;
    if (document.visibilityState === 'hidden') { if (meta().dirty) { clearTimeout(timer); syncNow(); } }
    else { parked = false; syncNow(); }
  });
  addEventListener('online', () => { if (S.signedIn()) syncNow(); });
  // Fremde Änderungen (anderes Gerät) holen: eine kleine Abfrage, nur bei sichtbarer Seite und mit Netz
  setInterval(() => { if (S.signedIn() && !parked && document.visibilityState === 'visible' && navigator.onLine !== false) syncNow(); }, POLL);
  comeBack();
  addEventListener('hashchange', comeBack);   // Link aus der Mail, während die App schon offen ist
  if (S.signedIn() && !lastCheck) syncNow();
}
