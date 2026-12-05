import test from 'node:test';
import assert from 'node:assert/strict';
import { LETTERS, QUESTIONS, TYPES, TYPE_IDS, kibbeFit, linesOf, measures, readProfile, score } from '../../js/kibbe.js';
import { suggest } from '../../js/stylist.js';
import { accessorySlots, bodyKey, bodyModel, fitPlan, outerHalf, silhouette } from '../../js/body.js';

const all = (letter, n = QUESTIONS.length) => Array.from({ length: n }, () => letter);
const mix = (main, second, nSecond) => all(main).map((l, i) => (i < nSecond ? second : l));

test('Fragebogen: 15 Fragen mit je fünf Antworten, 13 Typen', () => {
  assert.equal(QUESTIONS.length, 15);
  for (const q of QUESTIONS) { assert.equal(q.a.length, 5); assert.ok(q.q.endsWith('?')); }
  assert.equal(TYPE_IDS.length, 13);
  for (const id of TYPE_IDS) { const t = TYPES[id]; assert.equal(t.id, id); assert.ok(t.tips.length >= 3 && t.avoid.length >= 2 && t.text.length > 20); }
});

test('Auswertung: klare Richtungen ergeben die Grundtypen', () => {
  assert.equal(score(all('A')).type, 'D');
  assert.equal(score(all('B')).type, 'N');
  assert.equal(score(all('C')).type, 'C');
  assert.equal(score(all('D')).type, 'G');
  assert.equal(score(all('E')).type, 'R');
});

test('Auswertung: Mischungen ergeben die Untertypen', () => {
  const cases = [['A', 'E', 'SD'], ['A', 'B', 'FN'], ['B', 'A', 'FN'], ['B', 'E', 'SN'], ['C', 'A', 'DC'], ['C', 'E', 'SC'], ['D', 'A', 'FG'], ['D', 'B', 'FG'], ['D', 'E', 'SG'], ['E', 'A', 'TR'], ['A', 'C', 'DC']];
  for (const [main, second, type] of cases) assert.equal(score(mix(main, second, 5)).type, type, main + '+' + second);
  assert.equal(score(mix('E', 'A', 2)).type, 'R', 'zwei Antworten reichen nicht für eine Nebenrichtung');
});

test('Auswertung: zu wenige Antworten oder Unsinn', () => {
  assert.equal(score(all('A', 9)), null);
  assert.equal(score([]), null);
  assert.equal(score('AAAA'), null);
  const r = score([...all('C', 10), 'X', null, 5, '<b>', 'E']);
  assert.equal(r.answered, 11); assert.equal(r.type, 'C');
  // Gleichstand: die erste Frage entscheidet
  const tie = [...all('A', 7), ...all('E', 7), 'C']; tie[0] = 'E';
  assert.equal(score(tie).main, 'E');
});

test('Linien eines Teils: aus Tags und Namen, Umlaute und Wortanfänge zählen', () => {
  assert.deepEqual(linesOf({ name: 'Seidenbluse', tags: ['Büro', 'tailliert'] }).map(h => h.line).sort(), ['figurnah', 'klar', 'weich']);
  assert.deepEqual(linesOf({ name: 'Oversized Hoodie' }).map(h => h.line), ['locker']);
  assert.deepEqual(linesOf({ name: 'Fließendes Kleid' }).map(h => h.line), ['weich']);
  assert.deepEqual(linesOf({ name: 'Minimal Shirt' }).map(h => h.line), ['scharf'], '„minimal“ ist nicht „Minirock“');
  assert.deepEqual(linesOf({ name: 'Spitzenbluse' }).map(h => h.line).sort(), ['klar', 'weich'], 'Spitze ist weich, nicht spitz');
  assert.deepEqual(linesOf({ name: 'Hose', tags: null }), []);
  assert.deepEqual(linesOf({}), []);
});

test('Passung zum Typ: passend plus, unpassend minus, unbekannt neutral', () => {
  const flow = { name: 'Wickelkleid', tags: ['fließend'] }, boxy = { name: 'Boyfriend Blazer', tags: ['oversized'] };
  assert.ok(kibbeFit(flow, 'R').score > 0 && kibbeFit(flow, 'R').good.line === 'weich');
  assert.ok(kibbeFit(boxy, 'R').score < 0 && kibbeFit(boxy, 'R').bad);
  assert.ok(kibbeFit(boxy, 'FN').score > 0);
  assert.deepEqual(kibbeFit(flow, 'XX'), { score: 0, good: null, bad: null });
  assert.equal(kibbeFit({ name: 'Hose' }, 'D').score, 0);
  for (const id of TYPE_IDS) assert.ok(Math.abs(kibbeFit({ name: 'x', tags: ['oversized', 'fließend', 'tailliert', 'Blazer', 'kariert', 'klassisch'] }, id).score) <= 3);
});

test('Vorschläge bevorzugen Teile, die zum Typ passen, und sagen warum', () => {
  const items = [
    { id: 'o1', name: 'Seidenbluse', cat: 'Oberteil', tags: ['fließend'] }, { id: 'o2', name: 'Oversized Hoodie', cat: 'Oberteil', tags: ['oversized'] },
    { id: 'h1', name: 'Bleistiftrock', cat: 'Hose/Rock', tags: ['tailliert'] }, { id: 'h2', name: 'Cargohose', cat: 'Hose/Rock', tags: ['weit'] },
    { id: 's1', name: 'Pumps', cat: 'Schuhe' },
  ];
  const base = { weather: 'mild', today: '2026-12-05', count: 1, preferRare: false };
  for (let seed = 1; seed <= 6; seed++) {
    const r = suggest(items, [], { ...base, seed, kibbe: 'R' });
    assert.deepEqual(r.suggestions[0].ids.filter(id => id !== 's1').sort(), ['h1', 'o1'], 'Seed ' + seed);
    assert.match(r.suggestions[0].reasons[0], /^Passt zu Romantic: „/);
    const n = suggest(items, [], { ...base, seed, kibbe: 'N' });
    assert.ok(n.suggestions[0].ids.includes('o2') || n.suggestions[0].ids.includes('h2'), 'Natural nimmt Lässiges');
  }
  assert.ok(!suggest(items, [], { ...base, seed: 1 }).suggestions[0].reasons.some(r => r.startsWith('Passt zu')), 'ohne Typ kein Hinweis');
});

test('Maße: eigene Werte geprüft, Lücken aus dem Typ', () => {
  const m = measures({ height: 158, waist: '66,5', hip: 5000, bust: 'x' }, 'R');
  assert.equal(m.height, 158); assert.equal(m.waist, 66.5); assert.equal(m.hip, TYPES.R.body.hip); assert.equal(m.bust, TYPES.R.body.bust);
  assert.deepEqual(m.own.sort(), ['height', 'waist']);
  assert.equal(m.inseam, Math.round(158 * TYPES.R.body.inseam / TYPES.R.body.height), 'Innenbein wächst mit der Größe');
  assert.deepEqual(measures(null, 'nix').height, TYPES.C.body.height);
  assert.ok(measures({ height: 140, inseam: 99 }, 'D').inseam <= 140 * 0.56);
});

test('Gespeichertes Profil wird geprüft', () => {
  const p = readProfile({ type: 'SN', answers: ['A', 'Z', 3, 'E'], body: { height: 170, hip: -1, __proto__: { x: 1 } }, use: false, manual: true, extra: '<script>' });
  assert.equal(p.type, 'SN'); assert.equal(p.answers.length, 15); assert.deepEqual(p.answers.slice(0, 4), ['A', null, null, 'E']);
  assert.deepEqual(p.body, { height: 170 }); assert.equal(p.use, false); assert.equal(p.manual, true); assert.equal('extra' in p, false);
  assert.deepEqual(readProfile('kaputt'), { type: '', answers: Array(15).fill(null), manual: false, body: {}, use: true });
  assert.equal(readProfile({ type: 'toString' }).type, '');
});

test('Figur: Höhen in der richtigen Reihenfolge, Breiten folgen den Maßen, alles auf dem Board', () => {
  for (const id of TYPE_IDS) {
    const b = bodyModel(TYPES[id].body), y = b.y;
    const order = [y.top, y.chin, y.neck, y.shoulder, y.bust, y.waist, y.hip, y.crotch, y.knee, y.ankle, y.sole];
    assert.deepEqual([...order].sort((p, q) => p - q), order, id);
    assert.ok(y.top >= 0 && y.sole <= 600 && b.cx === 200, id);
    assert.ok(b.half.waist < b.half.hip && b.half.knee > b.half.kneeIn, id);
  }
  const slim = bodyModel(measures({ hip: 86 }, 'C')), curvy = bodyModel(measures({ hip: 120 }, 'C'));
  assert.ok(curvy.half.hip > slim.half.hip * 1.3);
  const short = bodyModel(measures({ inseam: 70 }, 'C')), long = bodyModel(measures({ inseam: 85 }, 'C'));
  assert.ok(long.y.crotch < short.y.crotch, 'längere Beine, höherer Schritt');
  assert.equal(outerHalf(slim, slim.y.waist), slim.half.waist);
  assert.ok(outerHalf(slim, (slim.y.waist + slim.y.hip) / 2) > slim.half.waist && outerHalf(slim, 0) === slim.half.neck);
  const s = silhouette(slim);
  assert.match(s.body, /^M[\d. C-]+Z$/); assert.match(s.head, /^M[\d. a-]+Z$/);
  assert.notEqual(bodyKey(measures({}, 'C')), bodyKey(measures({ hip: 120 }, 'C')));
});

/** Gezeichnete Form: Breite je Zeile nach Funktion t (0 oben … 1 unten). */
const shape = (w, h, fn) => { const ext = Array.from({ length: h }, (_, i) => Math.round(fn(i / (h - 1)))); return { w, h, ext, cx: w / 2 }; };

test('Anziehen: Oberteil an den Schultern, Hose an der Taille bis zum Knöchel, Schuhe am Boden', () => {
  const b = bodyModel(measures({}, 'C'));
  const shirt = fitPlan('Oberteil', shape(300, 320, t => (t < 0.35 ? 280 : 150)), b);
  assert.ok(shirt.top < b.y.shoulder && shirt.top > b.y.neck - 1, 'Shirt beginnt am Hals');
  assert.ok(shirt.bottom > b.y.waist && shirt.bottom <= b.y.crotch + 0.1 * b.H + 1, 'Shirt endet zwischen Taille und Oberschenkel');
  const pants = fitPlan('Hose/Rock', shape(220, 560, () => 200), b);
  assert.ok(Math.abs(pants.top - b.y.waist) < 6, 'Hose sitzt an der Taille');
  assert.ok(pants.bottom > b.y.ankle && pants.bottom <= b.y.sole, 'lange Hose reicht bis zum Knöchel');
  const skirt = fitPlan('Hose/Rock', shape(220, 220, t => 180 + t * 40), b);
  assert.ok(skirt.bottom < b.y.knee + 0.08 * b.H && skirt.bottom > b.y.crotch, 'Rock behält seine Länge');
  const shoes = fitPlan('Schuhe', shape(300, 90, () => 280), b);
  assert.ok(Math.abs(shoes.bottom - b.y.sole) < 4 && new Set(shoes.k).size === 1, 'Schuhe stehen am Boden, unverzogen');
  assert.equal(fitPlan('Accessoire', shape(10, 10, () => 10), b), null);
  assert.equal(fitPlan('Oberteil', { w: 0, h: 0, ext: [] }, b), null);
});

test('Verziehen: dem Körper folgen, aber nie zu stark, und glatt', () => {
  const curvy = bodyModel(measures({ bust: 100, waist: 64, hip: 112 }, 'R'));
  const dress = fitPlan('Oberteil', shape(200, 400, () => 180), curvy);
  const k0 = dress.k[0], kMin = Math.min(...dress.k), kMax = Math.max(...dress.k);
  assert.ok(kMax / kMin > 1.08, 'Taille enger, Hüfte weiter');
  assert.ok(kMin >= k0 * 0.8 - 1e-9 && kMax <= k0 * 1.25 + 1e-9, 'innerhalb der Grenzen');
  for (let i = 1; i < dress.k.length; i++) assert.ok(Math.abs(dress.k[i] - dress.k[i - 1]) / k0 < 0.05, 'keine Stufe in Zeile ' + i);
  const flat = fitPlan('Oberteil', shape(200, 400, () => 180), curvy, false);
  assert.equal(new Set(flat.k).size, 1, 'ohne Freistellung nur gleichmäßig skaliert');
  assert.ok(dress.width >= Math.max(...dress.k) * 200 - 0.1, 'Bildbreite reicht für die breiteste Zeile');
});

test('Accessoires neben der Figur, auf dem Board', () => {
  const b = bodyModel(measures({}, 'G'));
  const s = accessorySlots([1, 2, 0.5, 9], b);
  assert.equal(s.length, 4);
  for (const x of s) assert.ok(x.x >= b.cx + b.half.hip && x.x + x.w <= 400 && x.y >= 0 && x.y <= 600);
  assert.ok(s[1].y > s[0].y);
});

test('Alle Buchstaben sind belegt', () => { assert.deepEqual([...LETTERS], ['A', 'B', 'C', 'D', 'E']); });
