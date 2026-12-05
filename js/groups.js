// @ts-nocheck
// Gruppen: Outfits als Bild mit Teileliste teilen, mit Sternen bewerten und kommentieren. Daten liegen in Supabase,
// sichtbar nur für Mitglieder der Gruppe (Regeln in supabase/schema.sql). Beitreten geht nur mit dem Einladungscode.
import { $, item, state } from './core.js';
import { drawOutfit } from './share.js';
import { askText, confirmBox, toast } from './ui.js';
import { closeDialog, showDialog } from './sheet.js';
import { copyText } from './clip.js';
import { haptic } from './haptics.js';
import { currentView } from './nav.js';
import * as S from './supa.js';
import { openAuth } from './cloud.js';
import { LIMITS, cleanLine, cleanText, explainError, normalizeCode, postItems, readItems, showCode, starText, whenText } from './supamodel.js';

const PAGE = 20, BUCKET = 'posts', LAST = 'anprobe-group';
const view = { groups: [], gid: '', posts: [], urls: new Map(), more: false, loading: false, members: [] };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const button = (label, fn, cls = 'small') => { const b = el('button', cls, label); b.type = 'button'; b.onclick = fn; return b; };
const say = text => { const l = $('grpLive'); l.textContent = ''; setTimeout(() => { l.textContent = text; }, 30); };
const me = () => S.account().id;
const group = () => view.groups.find(g => g.id === view.gid);
const isOwner = () => group()?.owner === me();
const fail = e => toast(explainError(e), { kind: 'error' });
const q = encodeURIComponent;

// ---- Laden ----
async function loadGroups() {
  view.groups = (await S.db('groups?select=id,name,code,owner,created_at&order=created_at.asc')) || [];
  let last = ''; try { last = localStorage.getItem(LAST) || ''; } catch { /* egal */ }
  if (!view.groups.some(g => g.id === view.gid)) view.gid = view.groups.some(g => g.id === last) ? last : view.groups[0]?.id || '';
}
async function loadPosts(append = false) {
  const gid = view.gid; if (!gid) { view.posts = []; view.more = false; return; }
  const list = (await S.db(`post_feed?select=*&group_id=eq.${q(gid)}&order=created_at.desc&limit=${PAGE + 1}&offset=${append ? view.posts.length : 0}`)) || [];
  if (gid !== view.gid) return;
  view.more = list.length > PAGE;
  const page = list.slice(0, PAGE);
  const need = page.map(p => p.image).filter(p => typeof p === 'string' && !view.urls.has(p));
  if (need.length) for (const [k, v] of await S.signed(BUCKET, need).catch(() => new Map())) view.urls.set(k, v);
  view.posts = append ? [...view.posts, ...page] : page;
}
async function loadMembers() {
  view.members = view.gid ? (await S.db(`group_members?select=user_id,joined_at,profiles(name)&group_id=eq.${q(view.gid)}&order=joined_at.asc`)) || [] : [];
}

/** Alles neu holen und zeichnen. Fehler erscheinen als Hinweis auf der Seite. */
export async function refresh() {
  if (!S.enabled) return;
  paint();
  if (!S.signedIn() || view.loading) return;
  view.loading = true; $('grpState').textContent = 'Wird geladen …'; $('grpState').hidden = false;
  view.urls.clear();   // signierte Bildadressen gelten nur eine Stunde
  try { await loadGroups(); await Promise.all([loadPosts(), loadMembers()]); $('grpState').hidden = true; }
  catch (e) { $('grpState').textContent = explainError(e); }
  finally { view.loading = false; paint(); }
}

// ---- Zeichnen ----
function paint() {
  const on = S.signedIn(), g = group();
  $('grpOut').hidden = on; $('grpIn').hidden = !on; $('grpSide').hidden = !on || !g;
  if (!on) { $('grpFeed').replaceChildren(); return; }
  $('grpEmpty').hidden = !!view.groups.length || view.loading;
  $('grpChips').hidden = view.groups.length < 2;
  $('grpChips').replaceChildren(...view.groups.map(x => {
    const b = button(x.name, () => pick(x.id), ''); b.setAttribute('aria-pressed', String(x.id === view.gid)); return b;
  }));
  $('grpHead').hidden = !g; $('grpShare').disabled = !g;
  if (g) { $('grpName').textContent = g.name; $('grpCount').textContent = view.members.length === 1 ? '1 Mitglied' : view.members.length + ' Mitglieder'; }
  paintFeed(); paintSide();
}

function paintFeed() {
  const g = group();
  if (!g) { $('grpFeed').replaceChildren(); $('grpMore').hidden = true; return; }
  if (!view.posts.length && !view.loading) {
    $('grpFeed').replaceChildren(el('li', 'grp-none', 'Noch keine Outfits in dieser Gruppe. Teile das erste!'));
  } else $('grpFeed').replaceChildren(...view.posts.map(card));
  $('grpMore').hidden = !view.more;
}

function card(p) {
  const li = el('li', 'post'); li.dataset.id = p.id;
  const fig = el('div', 'post-img'), im = new Image(); im.alt = 'Outfit „' + cleanLine(p.title, LIMITS.title) + '“'; im.loading = 'lazy'; im.decoding = 'async';
  const src = view.urls.get(p.image); if (src) im.src = src; fig.append(im);
  const body = el('div', 'post-body');
  body.append(el('h3', 'post-title', cleanLine(p.title, LIMITS.title)), el('p', 'post-by', cleanLine(p.author_name, LIMITS.name) + ' · ' + whenText(p.created_at)));
  const note = cleanText(p.note, LIMITS.note); if (note) body.append(el('p', 'post-note', note));
  const items = readItems(p.items);
  if (items.length) {
    const det = el('details', 'post-items'), sum = el('summary', '', items.length === 1 ? '1 Teil' : items.length + ' Teile'), ul = el('ul');
    for (const it of items) {
      const row = el('li'), t = el('span', 'pi-name', it.name);
      row.append(t, el('small', '', [it.cat, it.color, it.price != null ? money(it.price, it.cur) : ''].filter(Boolean).join(' · ')));
      if (it.wish) row.append(el('span', 'tag', 'Wunsch'));
      if (it.link) { const a = el('a', 'pi-link', host(it.link) + ' ↗'); a.href = it.link; a.target = '_blank'; a.rel = 'noopener noreferrer'; row.append(a); }
      ul.append(row);
    }
    det.append(sum, ul); body.append(det);
  }
  body.append(stars(p), commentBox(p));
  if (p.author === me() || isOwner()) body.append(button('Beitrag löschen', () => removePost(p), 'small post-del'));
  li.append(fig, body);
  return li;
}
const money = (v, c) => { try { return new Intl.NumberFormat('de-DE', { style: 'currency', currency: c || 'EUR' }).format(v); } catch { return v.toFixed(2) + ' ' + (c || 'EUR'); } };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'Shop'; } };

function stars(p) {
  const box = el('div', 'post-stars'), row = el('div', 'stars'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Bewerten: ' + cleanLine(p.title, LIMITS.title));
  const mine = Number(p.my_stars) || 0;
  for (let n = 1; n <= 5; n++) {
    const b = button(n <= mine ? '★' : '☆', () => rate(p, n === mine ? 0 : n), 'star');
    b.setAttribute('aria-label', n === mine ? 'Bewertung entfernen' : n + (n === 1 ? ' Stern' : ' Sterne') + ' geben'); b.setAttribute('aria-pressed', String(n <= mine)); b.title = b.getAttribute('aria-label');
    row.append(b);
  }
  box.append(row, el('small', 'star-sum', starText(Number(p.avg_stars) || 0, Number(p.ratings) || 0)));
  return box;
}

async function rate(p, n) {
  try {
    if (n) await S.db('ratings?on_conflict=post_id,user_id', { method: 'POST', body: { post_id: p.id, stars: n }, headers: { prefer: 'resolution=merge-duplicates,return=minimal' } });
    else await S.db(`ratings?post_id=eq.${q(p.id)}&user_id=eq.${q(me())}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } });
    haptic('select');
    const [fresh] = (await S.db(`post_feed?select=*&id=eq.${q(p.id)}`)) || [];
    if (fresh) { Object.assign(p, fresh); replaceCard(p, '.post-stars .star'); }
    say(n ? 'Mit ' + n + (n === 1 ? ' Stern' : ' Sternen') + ' bewertet' : 'Bewertung entfernt');
  } catch (e) { fail(e); }
}
/** Karte neu zeichnen; der Fokus bleibt in der Nähe (gleiches Element, sonst das erste passende). */
function replaceCard(p, focusSel) {
  const old = $('grpFeed').querySelector(`li[data-id="${CSS.escape(p.id)}"]`); if (!old) return;
  const label = document.activeElement && old.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
  const open = old.querySelector('.post-comments')?.open, items = old.querySelector('.post-items')?.open;
  const fresh = card(p); old.replaceWith(fresh);
  if (items) fresh.querySelector('.post-items').open = true;
  if (open) { fresh.querySelector('.post-comments').open = true; loadComments(p, fresh.querySelector('.post-comments')); }
  if (label != null) ([...fresh.querySelectorAll(focusSel)].find(x => x.getAttribute('aria-label') === label) || fresh.querySelector(focusSel))?.focus();
}

function commentBox(p) {
  const det = el('details', 'post-comments'), n = Number(p.comments) || 0;
  det.append(el('summary', '', n ? (n === 1 ? '1 Kommentar' : n + ' Kommentare') : 'Kommentieren'));
  const list = el('ul', 'c-list'), form = el('form', 'c-form'), ta = el('textarea');
  ta.rows = 2; ta.maxLength = LIMITS.comment; ta.placeholder = 'Was meinst du?'; ta.setAttribute('aria-label', 'Kommentar zu „' + cleanLine(p.title, LIMITS.title) + '“');
  const send = el('button', 'small pri', 'Senden'); send.type = 'submit';
  form.append(ta, send);
  form.onsubmit = async e => {
    e.preventDefault();
    const body = cleanText(ta.value, LIMITS.comment); if (!body) return;
    send.disabled = true;
    try { await S.db('comments', { method: 'POST', body: { post_id: p.id, body }, headers: { prefer: 'return=minimal' } }); ta.value = ''; p.comments = (Number(p.comments) || 0) + 1; det.querySelector('summary').textContent = p.comments === 1 ? '1 Kommentar' : p.comments + ' Kommentare'; await loadComments(p, det); say('Kommentar gesendet'); ta.focus(); }
    catch (err) { fail(err); }
    finally { send.disabled = false; }
  };
  ta.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } };
  det.append(list, form);
  det.addEventListener('toggle', () => { if (det.open) loadComments(p, det); });
  return det;
}
async function loadComments(p, det) {
  const list = det.querySelector('.c-list');
  try {
    const rows = (await S.db(`comments?select=id,body,created_at,author,profiles(name)&post_id=eq.${q(p.id)}&order=created_at.asc&limit=200`)) || [];
    list.replaceChildren(...rows.map(c => {
      const li = el('li'), head = el('div', 'c-head');
      head.append(el('b', '', cleanLine(c.profiles?.name, LIMITS.name) || 'Ehemaliges Mitglied'), el('small', '', whenText(c.created_at)));
      if (c.author === me() || isOwner()) head.append(button('Löschen', async () => {
        try { await S.db(`comments?id=eq.${q(c.id)}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } }); p.comments = Math.max(0, (Number(p.comments) || 1) - 1); det.querySelector('summary').textContent = p.comments ? (p.comments === 1 ? '1 Kommentar' : p.comments + ' Kommentare') : 'Kommentieren'; await loadComments(p, det); say('Kommentar gelöscht'); det.querySelector('textarea').focus(); }
        catch (e) { fail(e); }
      }, 'small c-del'));
      li.append(head, el('p', '', cleanText(c.body, LIMITS.comment)));
      return li;
    }));
  } catch (e) { list.replaceChildren(el('li', 'c-err', explainError(e))); }
}

async function removePost(p) {
  if (!await confirmBox({ title: 'Beitrag löschen?', text: '„' + cleanLine(p.title, LIMITS.title) + '“ verschwindet für alle in der Gruppe, mit Bewertungen und Kommentaren.', ok: 'Löschen', danger: true })) return;
  try {
    await S.db(`posts?id=eq.${q(p.id)}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } });
    await S.remove(BUCKET, [p.image]).catch(() => {});
    view.posts = view.posts.filter(x => x !== p); paintFeed(); toast('Beitrag gelöscht', { haptic: 'warn' }); $('grpName').focus();
  } catch (e) { fail(e); }
}

function paintSide() {
  const g = group(); if (!g) return;
  $('grpCode').textContent = showCode(g.code || '');
  $('grpNewCode').hidden = !isOwner();
  $('grpLeave').textContent = isOwner() ? 'Gruppe löschen' : 'Gruppe verlassen';
  $('grpMembers').replaceChildren(...view.members.map(m => {
    const li = el('li'), name = cleanLine(m.profiles?.name, LIMITS.name) || 'Unbekannt';
    li.append(el('span', '', name + (m.user_id === g.owner ? ' (Admin)' : '') + (m.user_id === me() ? ' – du' : '')));
    if (isOwner() && m.user_id !== me()) {
      const b = button('Entfernen', () => kick(m, name)); b.setAttribute('aria-label', name + ' aus der Gruppe entfernen'); li.append(b);
    }
    return li;
  }));
}

// ---- Aktionen ----
function pick(id) { view.gid = id; try { localStorage.setItem(LAST, id); } catch { /* egal */ } view.posts = []; view.members = []; paint(); Promise.all([loadPosts(), loadMembers()]).then(paint, fail); }

async function create() {
  const name = await askText({ title: 'Neue Gruppe', label: 'Name der Gruppe', value: '', ok: 'Anlegen' });
  const clean = cleanLine(name, LIMITS.group); if (!clean) return;
  try { const g = await S.rpc('create_group', { group_name: clean }); view.gid = g.id; try { localStorage.setItem(LAST, g.id); } catch { /* egal */ } await refresh(); toast('Gruppe „' + clean + '“ angelegt. Lade andere mit dem Code ' + showCode(g.code) + ' ein.', { haptic: 'success', ms: 9000 }); }
  catch (e) { fail(e); }
}
async function join() {
  const raw = await askText({ title: 'Gruppe beitreten', label: 'Einladungscode (8 Zeichen)', value: '', ok: 'Beitreten' });
  if (raw === null) return;
  const code = normalizeCode(raw); if (!code) { toast('Der Code hat 8 Zeichen (Ziffern 0–9 und Buchstaben A–F), z. B. 3F9A-C21B.', { kind: 'error' }); return; }
  try { const g = await S.rpc('join_group', { invite: code }); view.gid = g.id; try { localStorage.setItem(LAST, g.id); } catch { /* egal */ } await refresh(); toast('Willkommen in „' + cleanLine(g.name, LIMITS.group) + '“', { haptic: 'success' }); }
  catch (e) { fail(e); }
}
async function leave() {
  const g = group(); if (!g) return;
  const owner = isOwner();
  if (!await confirmBox(owner
    ? { title: 'Gruppe löschen?', text: '„' + g.name + '“ verschwindet für alle Mitglieder, mit allen Beiträgen, Bewertungen und Kommentaren.', ok: 'Gruppe löschen', danger: true }
    : { title: 'Gruppe verlassen?', text: 'Deine Beiträge bleiben in der Gruppe. Zurück kommst du nur mit einem neuen Einladungscode.', ok: 'Verlassen', danger: true })) return;
  try {
    if (owner) {
      const imgs = ((await S.db(`posts?select=image&group_id=eq.${q(g.id)}`)) || []).map(p => p.image);
      if (imgs.length) await S.remove(BUCKET, imgs).catch(() => {});
      await S.db(`groups?id=eq.${q(g.id)}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } });
    } else await S.db(`group_members?group_id=eq.${q(g.id)}&user_id=eq.${q(me())}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } });
    view.gid = ''; await refresh(); toast(owner ? 'Gruppe gelöscht' : 'Gruppe verlassen', { haptic: 'warn' }); $('grpTitle').focus();
  } catch (e) { fail(e); }
}
async function kick(m, name) {
  if (!await confirmBox({ title: name + ' entfernen?', text: 'Die Beiträge bleiben. Mit dem Einladungscode kann die Person wieder beitreten; erzeuge danach am besten einen neuen Code.', ok: 'Entfernen', danger: true })) return;
  try { await S.db(`group_members?group_id=eq.${q(view.gid)}&user_id=eq.${q(m.user_id)}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } }); await loadMembers(); paint(); say(name + ' entfernt'); }
  catch (e) { fail(e); }
}
async function newCode() {
  if (!await confirmBox({ title: 'Neuen Code erzeugen?', text: 'Der bisherige Code gilt dann nicht mehr. Wer schon Mitglied ist, bleibt es.', ok: 'Neuer Code' })) return;
  try { const c = await S.rpc('new_code', { gid: view.gid }); const g = group(); if (g) g.code = c; paintSide(); say('Neuer Code: ' + showCode(c)); }
  catch (e) { fail(e); }
}

// ---- Outfit teilen ----
const pdlg = $('postDlg');
const BOARD = '__board';
function sources() {
  const list = state.data.outfits.filter(o => o.pieces.some(p => item(p.id))).map(o => ({ id: o.id, name: o.name, pieces: o.pieces }));
  if (state.board.some(p => item(p.id))) list.unshift({ id: BOARD, name: 'Aktuelles Board', pieces: state.board });
  return list;
}
let previewTok = 0, previewUrl = '';
async function preview() {
  const my = ++previewTok, src = sources().find(s => s.id === $('postPick').value);
  if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = ''; }
  $('postPrev').replaceChildren();
  if (!src) return;
  const blob = await render(src.pieces, src.id === BOARD).catch(() => null);
  if (my !== previewTok || !blob) return;
  previewUrl = URL.createObjectURL(blob);
  const im = new Image(); im.src = previewUrl; im.alt = 'Vorschau des Bildes'; $('postPrev').append(im);
}
async function render(pieces, board = false) {
  const { canvas, drawn } = await drawOutfit(pieces.map(p => ({ ...p })), getComputedStyle($('board')).backgroundColor || '#ececf1', { board });
  try {
    if (!drawn) throw new Error('leer');
    return await new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('toBlob')), 'image/jpeg', 0.85));
  } finally { canvas.width = canvas.height = 0; }
}
function openShare() {
  const list = sources();
  if (!list.length) { toast('Speichere zuerst ein Outfit oder lege Teile aufs Board.'); return; }
  $('postPick').replaceChildren(...list.map(s => new Option(s.name, s.id)));
  $('postGroup').replaceChildren(...view.groups.map(g => new Option(g.name, g.id))); $('postGroup').value = view.gid;
  $('postTitle').value = list[0].id === BOARD ? '' : list[0].name; $('postNote').value = ''; $('postErr').hidden = true;
  showDialog(pdlg); preview();
}
$('postPick').onchange = () => { const s = sources().find(x => x.id === $('postPick').value); if (s && s.id !== BOARD) $('postTitle').value = s.name; preview(); };
$('postClose').onclick = () => closeDialog(pdlg);
pdlg.addEventListener('close', () => { previewTok++; if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = ''; } $('postPrev').replaceChildren(); });
$('postForm').addEventListener('submit', async e => {
  e.preventDefault();
  const src = sources().find(x => x.id === $('postPick').value), gid = $('postGroup').value;
  const title = cleanLine($('postTitle').value, LIMITS.title), note = cleanText($('postNote').value, LIMITS.note);
  const err = t => { $('postErr').textContent = t; $('postErr').hidden = false; };
  if (!src || !gid) return err('Bitte Outfit und Gruppe wählen.');
  if (!title) return err('Bitte gib dem Outfit einen Titel.');
  const ok = $('postSend'); ok.disabled = true; ok.setAttribute('aria-busy', 'true'); $('postErr').hidden = true;
  const id = crypto.randomUUID(), path = gid + '/' + id + '.jpg';
  let uploaded = false;
  try {
    const blob = await render(src.pieces, src.id === BOARD).catch(() => { throw S.fail('render'); });
    await S.upload(BUCKET, path, blob, { type: 'image/jpeg' }); uploaded = true;
    await S.db('posts', { method: 'POST', body: { id, group_id: gid, title, note, image: path, items: postItems(src.pieces, item) }, headers: { prefer: 'return=minimal' } });
    closeDialog(pdlg);
    if (gid !== view.gid) pick(gid); else { await loadPosts(); paint(); }
    toast('„' + title + '“ ist in der Gruppe', { haptic: 'success' });
  } catch (x) {
    if (uploaded) S.remove(BUCKET, [path]).catch(() => {});
    err(x.code === 'render' ? 'Das Bild konnte nicht erstellt werden.' : explainError(x));
  } finally { ok.disabled = false; ok.removeAttribute('aria-busy'); }
});

// ---- Verdrahtung ----
$('grpLogin').onclick = () => openAuth('in');
$('grpSignup').onclick = () => openAuth('up');
$('grpNew').onclick = create; $('grpNew2').onclick = create;
$('grpJoin').onclick = join; $('grpJoin2').onclick = join;
$('grpShare').onclick = openShare;
$('grpReload').onclick = refresh;
$('grpLeave').onclick = leave;
$('grpNewCode').onclick = newCode;
$('grpCopy').onclick = async () => { const g = group(); if (g) say(await copyText('Komm in meine Gruppe „' + g.name + '“ im Outfit-Planner: ' + location.origin + location.pathname + '#gruppen – Einladungscode: ' + showCode(g.code)) ? 'Einladung kopiert' : 'Kopieren hat nicht geklappt'); };
$('grpMore').onclick = async () => { try { await loadPosts(true); paintFeed(); } catch (e) { fail(e); } };

export function startGroups() {
  if (!S.enabled) return;
  $('tab-gruppen').hidden = false;
  S.onAccount(() => { view.groups = []; view.gid = ''; view.posts = []; view.members = []; view.urls.clear(); if (currentView() === 'gruppen') refresh(); else paint(); });
  document.addEventListener('anprobe:view', e => { if (e.detail.view === 'gruppen') refresh(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && currentView() === 'gruppen') refresh(); });
  if (currentView() === 'gruppen') refresh(); else paint();
}
