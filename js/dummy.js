// @ts-nocheck
// Figur auf dem Board: zeigt eine Schneiderpuppe nach deinen Maßen und zieht die Teile an. Jedes freigestellte Bild wird dafür in waagerechten
// Streifen gestaucht oder gedehnt (js/body.js rechnet den Plan), bis Schultern, Taille, Hüfte und Saum auf der Figur sitzen.
// Die verzogenen Bilder entstehen nur auf dem Gerät und nur für die Anzeige; die Teile im Schrank bleiben unverändert.
import { $, item, loadImg, state } from './core.js';
import { thumbKey } from './model.js';
import { accessorySlots, bodyKey, bodyModel, fitPlan, silhouette } from './body.js';
import { aspects, renderBoard } from './board.js';
import { hooks } from './hooks.js';
import { bodyMeasures, hasOwnMeasures, openBody } from './profile.js';
import { persist } from './storage.js';
import { toast } from './ui.js';
import { fitBoard } from './fitter.js';

const PREF = 'anprobe-dummy', SVG = 'http://www.w3.org/2000/svg', MAX_ROWS = 360, SCALE = 2;
let on = (() => { try { return localStorage.getItem(PREF) === '1'; } catch { return false; } })();
export const dummyOn = () => on;

let body = bodyModel(bodyMeasures()), bkey = bodyKey(bodyMeasures());
const warped = new Map();   // id → { key, url, aspect } (Bild auf der Figur)
const shapes = new Map();   // Bildschlüssel → Promise<Garment>

// ---- Umriss ----
function paintFigure() {
  let svg = $('dummy');
  if (!on) { svg?.remove(); return; }
  if (!svg) {
    svg = document.createElementNS(SVG, 'svg'); svg.id = 'dummy'; svg.setAttribute('viewBox', '0 0 400 600'); svg.setAttribute('aria-hidden', 'true');
    for (const cls of ['dummy-body', 'dummy-head']) { const p = document.createElementNS(SVG, 'path'); p.setAttribute('class', cls); svg.append(p); }
    $('board').prepend(svg);
  }
  const s = silhouette(body);
  svg.querySelector('.dummy-body').setAttribute('d', s.body);
  svg.querySelector('.dummy-head').setAttribute('d', s.head);
}

// ---- Form eines Bildes messen ----
function shapeOf(it) {
  const key = it.id + ':' + thumbKey(it.img);
  if (!shapes.has(key)) shapes.set(key, (async () => {
    const im = await loadImg(it.img);
    const h = Math.max(8, Math.min(MAX_ROWS, im.naturalHeight)), w = Math.max(4, Math.round(im.naturalWidth * (h / im.naturalHeight)));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
    const px = x.getImageData(0, 0, w, h).data, ext = [];
    let lo = w, hi = -1;
    for (let r = 0; r < h; r++) {
      let a = -1, b = -1;
      if (it.cut) for (let col = 0; col < w; col++) if (px[(r * w + col) * 4 + 3] >= 128) { if (a < 0) a = col; b = col; }
      if (!it.cut) { a = 0; b = w - 1; }
      ext.push(a < 0 ? 0 : b - a + 1);
      if (a >= 0) { lo = Math.min(lo, a); hi = Math.max(hi, b); }
    }
    c.width = c.height = 0;
    return { img: im, g: { w, h, ext, cx: hi >= lo ? (lo + hi + 1) / 2 : w / 2 } };
  })().catch(e => { shapes.delete(key); throw e; }));
  return shapes.get(key);
}

/** Zeichnet das Bild nach Plan: Zeile für Zeile mit eigenem waagerechtem Maßstab, um die Mitte der Form herum. */
async function render(it, plan, shape) {
  const { img, g } = shape, W = Math.max(2, Math.round(plan.width * SCALE)), H = Math.max(2, Math.round((plan.bottom - plan.top) * SCALE));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), sy = img.naturalHeight / g.h, sx = img.naturalWidth / g.w;
  for (let ty = 0; ty < H; ty++) {
    const row = Math.min(g.h - 1, Math.floor((ty / H) * g.h)), k = plan.k[row] * SCALE;   // Bildpunkte der gemessenen Form → Pixel im Ergebnis
    const srcY = ((ty / H) * g.h) * sy, srcH = Math.max(sy * (g.h / H), 1);
    x.drawImage(img, 0, srcY, img.naturalWidth, srcH, W / 2 - g.cx * k, ty, g.w * k, 1.2);
  }
  const blob = await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob')), 'image/png'));
  c.width = c.height = 0;
  return { url: URL.createObjectURL(blob), aspect: H / W };
}

/** Bild auf der Figur für ein Teil (aus dem Zwischenspeicher oder neu erzeugt). */
const keyFor = it => thumbKey(it.img) + '|' + bkey + '|' + (it.cut ? 1 : 0) + '|' + it.cat;
const failed = new Set();   // Schlüssel, für die es kein Bild auf der Figur gibt (Bild lädt nicht, Form unbrauchbar)
async function dressed(it) {
  const key = keyFor(it);
  const old = warped.get(it.id);
  if (old && old.key === key) return old;
  const shape = await shapeOf(it).catch(() => null), plan = shape && fitPlan(it.cat, shape.g, body, !!it.cut);
  if (!plan) { failed.add(it.id + key); return null; }
  const r = await render(it, plan, shape), entry = { key, ...r, plan };
  if (old) URL.revokeObjectURL(old.url);
  warped.set(it.id, entry);
  return entry;
}

/** Board zeigt auf der Figur die verzogenen Bilder (sonst das Original). */
hooks.source = id => { const w = on && warped.get(id), it = w && item(id); return it && w.key === keyFor(it) ? w.url : null; };
hooks.fit = () => (on ? dress() : Promise.resolve(null));
hooks.figure = (ctx, scale) => drawFigure(ctx, scale, figureColor());

let tok = 0;
/**
 * Zieht alle Teile auf dem Board an: Oberteil, Jacke, Hose und Schuhe auf die Figur, Accessoires daneben.
 * @returns {Promise<boolean | null>} true = fertig, false = Fehler, null = abgelöst
 */
export async function dress() {
  const my = ++tok;
  try {
    const list = state.board.map(p => ({ p, it: item(p.id) })).filter(x => x.it);
    const done = await Promise.all(list.map(async x => ({ ...x, d: x.it.cat === 'Accessoire' ? null : await dressed(x.it).catch(() => null) })));
    if (my !== tok || !on) return null;
    const extras = [];
    for (const { p, it, d } of done) {
      if (d) { p.w = Math.round(d.plan.width * 10) / 10; p.x = Math.round((d.plan.cx - d.plan.width / 2) * 10) / 10; p.y = d.plan.top; p.r = 0; aspects.set(p.id, d.aspect); }
      else extras.push({ p, it });
    }
    const slots = accessorySlots(extras.map(({ it, p }) => aspects.get(p.id) ?? 1), body);
    extras.forEach(({ p }, i) => { p.x = slots[i].x; p.y = slots[i].y; p.w = slots[i].w; p.r = 0; });
    state.fitted = true;
    renderBoard(); persist();
    return true;
  } catch (e) { console.error('Anziehen fehlgeschlagen', e); return false; }
}

function setOn(v) {
  on = v;
  try { localStorage.setItem(PREF, v ? '1' : '0'); } catch { /* egal */ }
  paintButton(); paintFigure();
  document.dispatchEvent(new Event('anprobe:dummy'));
}
function paintButton() {
  const b = $('dummyBtn');
  b.textContent = 'Figur: ' + (on ? 'An' : 'Aus'); b.setAttribute('aria-pressed', String(on));
  b.title = on ? 'Figur ausblenden' : 'Figur nach deinen Maßen einblenden und die Teile anziehen';
  $('bodyBtn').hidden = !on;
}

$('dummyBtn').onclick = async () => {
  setOn(!on);
  if (on) {
    if (state.board.length) await dress(); else renderBoard();
    if (!hasOwnMeasures()) toast('Die Figur nutzt typische Maße. Mit deinen eigenen sitzen die Teile genauer.', { ms: 9000, action: { label: 'Maße', fn: openBody } });
  } else { renderBoard(); if (state.board.length) await fitBoard(); }   // ohne Figur: Originalbilder, wieder normal angeordnet
};
$('bodyBtn').onclick = openBody;

document.addEventListener('anprobe:profile', () => {
  const m = bodyMeasures(), k = bodyKey(m);
  if (k === bkey) return;
  body = bodyModel(m); bkey = k;
  paintFigure();
  if (on && state.fitted && state.board.length) dress();
});

/** Für das Bild zum Teilen: Figur unter die Teile zeichnen. */
export function drawFigure(ctx, scale, color) {
  if (!on) return;
  const s = silhouette(body);
  ctx.save(); ctx.scale(scale, scale); ctx.fillStyle = color;
  ctx.fill(new Path2D(s.body)); ctx.fill(new Path2D(s.head));
  ctx.restore();
}
export const figureColor = () => { const p = document.querySelector('#dummy .dummy-body'); return p ? getComputedStyle(p).fill : '#d9dbe2'; };

// Neue Teile auf dem Board (z. B. ein geladenes Outfit oder ein Vorschlag): einmal anziehen, solange ein Bild auf der Figur fehlt.
// Haben alle Teile ihr Bild, bleibt die Lage, wie du sie eingestellt hast.
document.addEventListener('anprobe:render', () => {
  if (on && state.board.some(p => { const it = item(p.id); return it && it.cat !== 'Accessoire' && warped.get(p.id)?.key !== keyFor(it) && !failed.has(it.id + keyFor(it)); })) dress();
});

paintButton(); paintFigure();
