// @ts-nocheck
// Stiltyp und Maße: Körperanalyse nach Kibbe (Fragebogen), Ergebnis mit Stilregeln, Typ von Hand wählen und eigene Maße für die Figur.
// Gespeichert wird nur auf diesem Gerät (Browserspeicher, Schlüssel „anprobe-profile“), nichts geht ins Netz.
import { $ } from './core.js';
import { closeDialog, showDialog } from './sheet.js';
import { toast } from './ui.js';
import { haptic } from './haptics.js';
import { LETTERS, LINE_LABEL, LINES, MEASURE_LABEL, MEASURE_LIMITS, QUESTIONS, TYPES, TYPE_IDS, measures, readProfile, score } from './kibbe.js';

const KEY = 'anprobe-profile';
let profile = (() => { try { return readProfile(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return readProfile({}); } })();
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* Speicher gesperrt: gilt bis zum Neuladen */ }
  document.dispatchEvent(new Event('anprobe:profile'));
};

/** Typ, nach dem die Vorschläge planen ('' = keiner oder ausgeschaltet). */
export const activeType = () => (profile.use ? profile.type : '');
/** Bestimmter Typ, auch wenn die Vorschläge ihn gerade nicht nutzen. */
export const savedType = () => profile.type;
/** Maße für die Figur: eigene Werte, Lücken aus dem Typ. */
export const bodyMeasures = () => measures(profile.body, profile.type);
export const hasOwnMeasures = () => Object.keys(profile.body).length > 0;

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const say = text => { const l = $('kbLive'); l.textContent = ''; setTimeout(() => { l.textContent = text; }, 30); };
const dlg = $('kibbeDlg');
let step = 0, answers = [...profile.answers];

function screen(name) {
  for (const s of ['kbIntro', 'kbQuiz', 'kbResult', 'kbBody']) $(s).hidden = s !== name;
  $('kbTitle').textContent = { kbIntro: 'Körperanalyse nach Kibbe', kbQuiz: 'Körperanalyse', kbResult: 'Dein Stiltyp', kbBody: 'Deine Maße' }[name];
}

// ---- Fragebogen ----
function paintQuestion() {
  const q = QUESTIONS[step];
  $('kbStep').textContent = 'Frage ' + (step + 1) + ' von ' + QUESTIONS.length + ' · ' + q.area;
  $('kbBar').firstElementChild.style.width = Math.round((step / QUESTIONS.length) * 100) + '%';
  $('kbBar').setAttribute('aria-valuenow', String(step + 1));
  $('kbQ').textContent = q.q;
  $('kbOpts').replaceChildren(...q.a.map((text, i) => {
    const letter = LETTERS[i], lab = el('label', 'kb-opt'), r = el('input');
    r.type = 'radio'; r.name = 'kbA'; r.value = letter; r.checked = answers[step] === letter;
    r.onchange = () => { answers[step] = letter; haptic('select'); $('kbNext').disabled = false; };
    lab.append(r, el('span', '', text));
    return lab;
  }));
  $('kbBack').textContent = step ? 'Zurück' : 'Abbrechen';
  $('kbNext').textContent = step === QUESTIONS.length - 1 ? 'Auswerten' : 'Weiter';
  $('kbNext').disabled = !answers[step];
  $('kbQ').focus();
}
function startQuiz() { step = 0; answers = [...profile.answers]; screen('kbQuiz'); paintQuestion(); }
$('kbStart').onclick = startQuiz;
$('kbBack').onclick = () => { if (step) { step--; paintQuestion(); } else showResultOrIntro(); };
$('kbNext').onclick = () => {
  if (!answers[step]) return;
  if (step < QUESTIONS.length - 1) { step++; paintQuestion(); return; }
  const r = score(answers);
  if (!r) return;
  profile = { ...profile, type: r.type, answers: [...answers], manual: false, use: true };
  save(); haptic('success');
  paintResult(r); screen('kbResult'); $('kbTitle').focus();
  say('Ergebnis: ' + TYPES[r.type].name);
};
$('kbOpts').addEventListener('keydown', e => { if (e.key === 'Enter' && answers[step]) { e.preventDefault(); $('kbNext').click(); } });

// ---- Ergebnis ----
function paintResult(r) {
  const t = TYPES[profile.type];
  $('kbName').textContent = t.name; $('kbDe').textContent = t.de + (profile.manual ? ' · von Hand gewählt' : '');
  $('kbText').textContent = t.text;
  $('kbTips').replaceChildren(...t.tips.map(x => el('li', '', x)));
  $('kbAvoid').replaceChildren(...t.avoid.map(x => el('li', '', x)));
  const best = LINES.filter(l => t.lines[l] > 0).sort((a, b) => t.lines[b] - t.lines[a]), worst = LINES.filter(l => t.lines[l] < 0).sort((a, b) => t.lines[a] - t.lines[b]);
  $('kbLines').textContent = 'Bei den Vorschlägen zählen Tags und Namen deiner Teile. Bevorzugt: ' + best.map(l => LINE_LABEL[l]).join(', ') + '. Eher nicht: ' + worst.map(l => LINE_LABEL[l]).join(', ') + '.';
  $('kbCounts').hidden = !r;
  if (r) $('kbCounts').textContent = 'Deine Antworten: ' + LETTERS.map(l => l + ' ' + r.counts[l]).join(' · ') + ' (A lang und scharf, B breit und kräftig, C ausgewogen, D zierlich mit Kanten, E weich und rund)';
  $('kbUse').checked = profile.use;
  $('kbPick').value = profile.type;
}
function showResultOrIntro() {
  if (profile.type) { paintResult(profile.manual ? null : score(profile.answers)); screen('kbResult'); }
  else screen('kbIntro');
}
$('kbUse').onchange = () => { profile = { ...profile, use: $('kbUse').checked }; save(); };
$('kbPick').replaceChildren(new Option('Typ wählen …', ''), ...TYPE_IDS.map(id => new Option(TYPES[id].name + ' – ' + TYPES[id].de, id)));
$('kbPick').onchange = () => {
  const id = $('kbPick').value; if (!id) return;
  profile = { ...profile, type: id, manual: true, use: true }; save();
  paintResult(null); screen('kbResult'); say('Typ gewählt: ' + TYPES[id].name);
};
$('kbIntroPick').onchange = () => { $('kbPick').value = $('kbIntroPick').value; $('kbPick').onchange(); };
$('kbIntroPick').replaceChildren(new Option('Meinen Typ kenne ich schon …', ''), ...TYPE_IDS.map(id => new Option(TYPES[id].name + ' – ' + TYPES[id].de, id)));
$('kbAgain').onclick = startQuiz;
$('kbToBody').onclick = () => openBody();

// ---- Maße ----
const KEYS = Object.keys(MEASURE_LIMITS);
function paintBody() {
  const typical = measures({}, profile.type);
  $('kbFields').replaceChildren(...KEYS.map(k => {
    const box = el('div'), id = 'kbM_' + k, lab = el('label', '', MEASURE_LABEL[k] + ' (cm)'), inp = el('input');
    lab.htmlFor = id; inp.id = id; inp.inputMode = 'decimal'; inp.autocomplete = 'off'; inp.maxLength = 5; inp.dataset.key = k;
    inp.value = profile.body[k] != null ? String(profile.body[k]).replace('.', ',') : '';
    inp.placeholder = String(typical[k]).replace('.', ',');
    box.append(lab, inp);
    return box;
  }));
  $('kbBodyNote').textContent = profile.type ? 'Leere Felder nimmt die Figur aus typischen Maßen von ' + TYPES[profile.type].name + ' (grau vorgegeben).' : 'Leere Felder füllt die Figur mit durchschnittlichen Maßen. Mit einem Stiltyp werden sie genauer.';
  $('kbBodyErr').hidden = true;
}
export function openBody() { paintBody(); screen('kbBody'); if (!dlg.open) showDialog(dlg); $('kbTitle').focus(); }
$('kbBodySave').onclick = () => {
  const raw = {}, bad = [];
  for (const inp of $('kbFields').querySelectorAll('input')) {
    const k = inp.dataset.key, v = inp.value.trim().replace(',', '.');
    inp.removeAttribute('aria-invalid');
    if (!v) continue;
    const n = Number(v), [lo, hi] = MEASURE_LIMITS[k];
    if (!Number.isFinite(n) || n < lo || n > hi) { bad.push(MEASURE_LABEL[k] + ' (' + lo + '–' + hi + ' cm)'); inp.setAttribute('aria-invalid', 'true'); continue; }
    raw[k] = n;
  }
  if (bad.length) { $('kbBodyErr').textContent = 'Bitte prüfen: ' + bad.join(', ') + '.'; $('kbBodyErr').hidden = false; return; }
  const m = measures(raw, profile.type), body = {};
  for (const k of m.own) body[k] = m[k];
  profile = { ...profile, body }; save();
  closeDialog(dlg); toast('Maße gespeichert. Die Figur passt sich an.', { haptic: 'success' });
};
$('kbBodyReset').onclick = () => { for (const inp of $('kbFields').querySelectorAll('input')) inp.value = ''; };
$('kbClose').onclick = () => closeDialog(dlg);
$('kbBodyClose').onclick = () => closeDialog(dlg);
$('kbIntroClose').onclick = () => closeDialog(dlg);

/** Öffnet die Analyse: mit bestimmtem Typ das Ergebnis, sonst den Einstieg. */
export function openKibbe() { showResultOrIntro(); if (!dlg.open) showDialog(dlg); $('kbTitle').focus(); }

// ---- Abschnitt auf der Seite „Vorschläge“ ----
function paintSection() {
  const t = profile.type ? TYPES[profile.type] : null;
  $('styleNow').textContent = t ? t.name + ' (' + t.de + ')' : 'Noch nicht bestimmt';
  $('styleOpen').textContent = t ? 'Ansehen oder ändern' : 'Körperanalyse starten';
  $('styleUse').checked = !!t && profile.use; $('styleUse').disabled = !t;
  $('styleHint').textContent = t ? 'Vorschläge bevorzugen Teile, deren Tags oder Namen zu deinem Typ passen (z. B. „' + bestWord(t) + '“).' : 'Ein kurzer Fragebogen (15 Fragen) zu Körperbau und Gesicht ergibt deinen Typ. Die Vorschläge planen dann danach.';
}
const bestWord = t => { const l = LINES.filter(x => t.lines[x] > 0).sort((a, b) => t.lines[b] - t.lines[a])[0]; return { scharf: 'Blazer', locker: 'oversized', klar: 'klassisch', weich: 'fließend', figurnah: 'tailliert', verspielt: 'cropped' }[l] || 'klassisch'; };
$('styleOpen').onclick = openKibbe;
$('styleUse').onchange = () => { profile = { ...profile, use: $('styleUse').checked }; save(); };
$('mStyle').onclick = () => { closeDialog($('moreDlg')); openKibbe(); };
document.addEventListener('anprobe:profile', paintSection);
paintSection();
