// @ts-check
// Figur (Schneiderpuppe) auf dem Board: Körpermodell aus Maßen, Umriss zum Zeichnen und der Plan, wie ein Kleidungsbild auf die Figur gezogen wird.
// Reine Rechnung in Board-Koordinaten (400 × 600), ohne Oberfläche. Ein flaches Foto lässt sich nur in 2D anpassen: Das Bild wird in waagerechten
// Streifen gestaucht oder gedehnt, damit Schultern, Taille, Hüfte und Saum auf der Figur sitzen.
import { BOARD, clamp } from './geometry.js';

/** @typedef {import('./kibbe.js').Measures} Measures */
/**
 * @typedef {Object} Body
 * @property {number} cx     Mitte (x)
 * @property {number} k      Pixel je Zentimeter
 * @property {number} H      Höhe der Figur in Pixeln
 * @property {Record<'top' | 'chin' | 'neck' | 'shoulder' | 'bust' | 'waist' | 'hip' | 'crotch' | 'knee' | 'ankle' | 'sole', number>} y  Höhen
 * @property {Record<'head' | 'neck' | 'shoulder' | 'bust' | 'waist' | 'hip' | 'crotch' | 'knee' | 'kneeIn' | 'ankle' | 'ankleIn' | 'foot', number>} half  halbe Breiten (außen; „In“ = halber Abstand zwischen den Beinen)
 */
/**
 * @typedef {Object} Garment  gemessene Form eines freigestellten Bildes
 * @property {number} w      Breite in Bildpunkten
 * @property {number} h      Höhe in Bildpunkten
 * @property {number[]} ext  belegte Breite je Zeile (0 = leer)
 * @property {number} cx     Mitte der Form (x) in Bildpunkten
 */
/**
 * @typedef {Object} Plan  wie das Bild auf die Figur kommt
 * @property {number} top    obere Kante auf dem Board
 * @property {number} bottom untere Kante auf dem Board
 * @property {number} cx     Mitte auf dem Board
 * @property {number[]} k    waagerechter Maßstab je Bildzeile (Board-Pixel je Bildpunkt)
 * @property {number} width  Breite des fertigen Bildes auf dem Board
 */

export const MARGIN = 16;
/** Zugabe in der Breite: so viel weiter als der Körper sitzt das Teil. */
export const EASE = Object.freeze({ Oberteil: 1.07, Jacke: 1.16, 'Hose/Rock': 1.06, Schuhe: 1.04 });
/** So weit darf eine Zeile vom Grundmaßstab abweichen (stärker verziehen sieht unnatürlich aus) und so stark folgt sie dem Körper. */
export const WARP = Object.freeze({ min: 0.8, max: 1.25, follow: 0.75 });

/**
 * Körpermodell. Höhen folgen üblichen Proportionen, der Schritt folgt der Innenbeinlänge, Breiten folgen den Maßen.
 * Umfänge werden in eine Vorderansicht umgerechnet (Breite ≈ Umfang ÷ 2,75, an der Hüfte ÷ 2,65).
 * @param {Measures} m
 * @param {{ w: number, h: number }} [board]
 * @returns {Body}
 */
export function bodyModel(m, board = BOARD) {
  const H = board.h - 2 * MARGIN, k = H / m.height, top = MARGIN, cx = board.w / 2;
  const crotchF = clamp(1 - m.inseam / m.height, 0.44, 0.6);
  const f = { chin: 0.125, neck: 0.145, shoulder: 0.18, bust: 0.265 };
  const y = (/** @type {number} */ v) => Math.round((top + v * H) * 10) / 10;
  const span = crotchF - f.shoulder;
  const hipHalf = (m.hip / 2.65 / 2) * k;
  return {
    cx, k, H,
    y: { top: y(0), chin: y(f.chin), neck: y(f.neck), shoulder: y(f.shoulder), bust: y(f.bust), waist: y(f.shoulder + span * 0.6), hip: y(f.shoulder + span * 0.86), crotch: y(crotchF), knee: y(crotchF + (1 - crotchF) * 0.46), ankle: y(0.955), sole: y(1) },
    half: {
      head: 7.8 * k, neck: 5.6 * k, shoulder: ((m.shoulder + 3) / 2) * k, bust: (m.bust / 2.75 / 2) * k, waist: (m.waist / 2.75 / 2) * k, hip: hipHalf,
      crotch: hipHalf * 0.95, knee: hipHalf * 0.62, kneeIn: hipHalf * 0.07, ankle: hipHalf * 0.42, ankleIn: hipHalf * 0.13, foot: hipHalf * 0.7,
    },
  };
}

/** Halbe Breite der Figur (außen) auf Höhe y. @param {Body} b @param {number} y */
export function outerHalf(b, y) {
  const pts = [[b.y.neck, b.half.neck], [b.y.shoulder, b.half.shoulder], [b.y.bust, Math.max(b.half.bust, b.half.shoulder * 0.88)], [b.y.waist, b.half.waist], [b.y.hip, b.half.hip], [b.y.crotch, b.half.crotch], [b.y.knee, b.half.knee], [b.y.ankle, b.half.ankle], [b.y.sole, b.half.foot]];
  if (y <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) { const [y0, w0] = pts[i - 1], [y1, w1] = pts[i]; return w0 + (w1 - w0) * ((y - y0) / (y1 - y0 || 1)); }
  return pts[pts.length - 1][1];
}

/** Glatte Kurve durch Punkte (Catmull-Rom als kubische Bézier-Stücke). @param {number[][]} p */
function smooth(p) {
  const r = (/** @type {number} */ v) => Math.round(v * 10) / 10;
  let d = `M${r(p[0][0])} ${r(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)];
    d += ` C${r(b[0] + (c[0] - a[0]) / 6)} ${r(b[1] + (c[1] - a[1]) / 6)} ${r(c[0] - (e[0] - b[0]) / 6)} ${r(c[1] - (e[1] - b[1]) / 6)} ${r(c[0])} ${r(c[1])}`;
  }
  return d;
}

/**
 * Umriss der Figur als SVG-Pfade: Kopf und Körper (ohne Arme, wie eine Schneiderpuppe).
 * @param {Body} b
 * @returns {{ head: string, body: string }}
 */
export function silhouette(b) {
  const { cx, y, half: h } = b;
  const headRy = (y.chin - y.top) / 2, r = (/** @type {number} */ v) => Math.round(v * 10) / 10;
  const head = `M${r(cx - h.head)} ${r(y.top + headRy)} a${r(h.head)} ${r(headRy)} 0 1 0 ${r(2 * h.head)} 0 a${r(h.head)} ${r(headRy)} 0 1 0 ${r(-2 * h.head)} 0Z`;
  // rechte Seite von oben nach unten, dann innen am Bein hoch zum Schritt
  const side = [
    [h.neck, y.chin - 2], [h.neck, y.neck], [h.shoulder * 0.8, y.shoulder - (y.shoulder - y.neck) * 0.25], [h.shoulder, y.shoulder + (y.bust - y.shoulder) * 0.25],
    [Math.max(h.bust, h.shoulder * 0.88), y.bust], [h.waist, y.waist], [h.hip, y.hip], [h.crotch, y.crotch], [h.knee, y.knee], [h.ankle, y.ankle],
    [h.foot, y.sole - 3], [h.foot * 0.85, y.sole], [h.ankleIn * 0.9, y.sole], [h.ankleIn, y.ankle], [h.kneeIn, y.knee], [h.kneeIn * 0.4, y.crotch + 6], [0, y.crotch + 2],
  ];
  const right = side.map(([dx, yy]) => [cx + dx, yy]);
  const left = side.slice(0, -1).reverse().map(([dx, yy]) => [cx - dx, yy]);
  // Der Weg läuft rechts hinunter, innen am rechten Bein hoch, innen am linken hinunter und außen links hinauf
  const pts = [...right, ...left];
  return { head, body: smooth(pts) + 'Z' };
}

/**
 * Plan für ein Teil: Wo sitzt es, und wie stark wird jede Bildzeile gestaucht oder gedehnt?
 * Ohne freigestelltes Bild (warp = false) wird nur gleichmäßig skaliert und platziert.
 * @param {string} cat Kategorie
 * @param {Garment} g gemessene Form
 * @param {Body} b Figur
 * @param {boolean} [warp]
 * @returns {Plan | null} null für Accessoires (sie stehen neben der Figur) und unbrauchbare Formen
 */
export function fitPlan(cat, g, b, warp = true) {
  if (!g || !(g.w > 0) || !(g.h > 0) || !Array.isArray(g.ext) || g.ext.length !== g.h) return null;
  let first = g.ext.findIndex(e => e > 0), last = g.h - 1;
  if (first < 0) { first = 0; warp = false; } else while (last > first && !(g.ext[last] > 0)) last--;
  const n = last - first + 1, H = b.H;
  const band = (/** @type {number} */ a, /** @type {number} */ z) => {
    const from = first + Math.floor(n * a), to = Math.max(from + 1, first + Math.ceil(n * z));
    let s = 0, c = 0;
    for (let i = from; i < to && i <= last; i++) if (g.ext[i] > 0) { s += g.ext[i]; c++; }
    return c ? s / c : Math.max(...g.ext, 1);
  };
  const maxExt = Math.max(...g.ext.slice(first, last + 1), 1);
  /** @type {number} */ let k0, top, bottom, ease;
  // Länge aus dem Seitenverhältnis des Teils (Länge durch Saumbreite bzw. Bundbreite): Flach fotografierte Kleidung ist breiter als der Körper
  // von vorn, deshalb gibt die Breite allein keine verlässliche Länge. Typisch sind etwa 1,45 (Shirt bis zur Hüfte), 1,6 (Jacke) und 2,7 (lange Hose).
  if (cat === 'Oberteil' || cat === 'Jacke') {
    ease = EASE[cat];
    top = b.y.neck + (b.y.shoulder - b.y.neck) * (cat === 'Jacke' ? 0.1 : 0.3);
    const hem = warp ? band(0.88, 0.97) : maxExt * 0.9, typical = cat === 'Jacke' ? 1.6 : 1.45;
    const reach = (cat === 'Jacke' ? b.y.hip + 0.05 * H : b.y.crotch + 0.01 * H) - top;
    const lo = cat === 'Jacke' ? b.y.waist + 0.04 * H : b.y.waist + 0.02 * H, hi = cat === 'Jacke' ? b.y.knee + 0.04 * H : b.y.crotch + 0.1 * H;
    bottom = clamp(top + reach * (n / hem / typical), lo, hi);
    // Breite: der Saum sitzt locker auf Höhe seiner Lage am Körper
    k0 = (2 * outerHalf(b, Math.min(bottom, b.y.crotch)) * ease) / hem;
  } else if (cat === 'Hose/Rock') {
    ease = EASE[cat];
    const waistband = warp ? band(0, 0.06) : maxExt * 0.85;
    k0 = (2 * b.half.waist * ease) / waistband;
    top = b.y.waist - 0.008 * H;
    const ratio = n / waistband, full = b.y.ankle + (b.y.sole - b.y.ankle) * 0.35;
    // Lange Hosen reichen bis knapp über den Fuß, Röcke und Shorts anteilig (Minirock bis Wade)
    bottom = ratio >= 1.9 ? full : top + (full - top) * clamp(ratio / 2.7, 0.18, 0.85);
  } else if (cat === 'Schuhe') {
    ease = EASE.Schuhe;
    k0 = (2 * b.half.foot * ease) / maxExt;
    bottom = b.y.sole + 0.004 * H;
    top = bottom - n * k0;
  } else return null;
  if (!Number.isFinite(k0) || k0 <= 0) return null;
  /** @type {number[]} */
  const raw = [];
  for (let i = 0; i < g.h; i++) {
    if (!warp || cat === 'Schuhe' || i < first || i > last || !(g.ext[i] > 0)) { raw.push(k0); continue; }
    const yy = top + ((i - first + 0.5) / n) * (bottom - top);
    const want = (2 * outerHalf(b, yy) * ease) / g.ext[i];
    const ratio = clamp(want / k0, WARP.min, WARP.max);
    raw.push(k0 * (1 + (ratio - 1) * WARP.follow));
  }
  // Glätten (gleitender Mittelwert über etwa 6 % der Höhe), damit an Ärmeln und Saum keine Stufen entstehen
  const win = Math.max(1, Math.round(g.h * 0.03)), k = !warp || cat === 'Schuhe' ? raw : raw.map((_, i) => {
    let s = 0, c = 0;
    for (let j = Math.max(0, i - win); j <= Math.min(raw.length - 1, i + win); j++) { s += raw[j]; c++; }
    return s / c;
  });
  // Bildzeilen außerhalb der Form ragen mit: oben und unten wird die Höhe anteilig verlängert
  const per = (bottom - top) / n;
  const r = (/** @type {number} */ v) => Math.round(v * 10) / 10;
  const reach = 2 * Math.max(g.cx ?? g.w / 2, g.w - (g.cx ?? g.w / 2));   // Breite um die Mitte der Form, damit nichts abgeschnitten wird
  return { top: r(top - first * per), bottom: r(bottom + (g.h - 1 - last) * per), cx: b.cx, k, width: r(Math.max(...k) * reach) };
}

/**
 * Plätze für Accessoires: rechts neben der Figur übereinander, auf Brusthöhe beginnend.
 * @param {number[]} aspects Höhe durch Breite je Accessoire
 * @param {Body} b
 * @param {{ w: number, h: number }} [board]
 * @returns {{ x: number, y: number, w: number }[]}
 */
export function accessorySlots(aspects, b, board = BOARD) {
  const w = clamp(b.half.shoulder * 0.9, 50, 90), x = clamp(b.cx + b.half.hip + 18, 0, board.w - w);
  let y = b.y.bust;
  return aspects.map(a => { const s = { x: Math.round(x), y: Math.round(clamp(y, 0, board.h - w * a)), w: Math.round(w) }; y += w * (a > 0 ? a : 1) + 12; return s; });
}

/** Schlüssel, an dem man erkennt, ob ein verzogenes Bild noch zur Figur passt. @param {Measures} m */
export const bodyKey = m => [m.height, m.shoulder, m.bust, m.waist, m.hip, m.inseam].join('/');
