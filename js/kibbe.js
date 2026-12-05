// @ts-check
// Körperanalyse nach dem Kibbe-System: Fragebogen, Auswertung zu einem der 13 Typen, Stilregeln und Passung einzelner Teile.
// Reine Logik ohne Oberfläche. Die Fragen sind eigene Formulierungen in Anlehnung an Kibbes Einteilung (Knochenbau, Körper, Gesicht, Gesamteindruck).
//
// Antworten: A = lang und scharf (Yang, schmal), B = breit und kräftig (Yang, stumpf), C = ausgewogen, D = zierlich mit Kanten (Yin und Yang gemischt),
// E = weich und rund (Yin).

/** @typedef {'A' | 'B' | 'C' | 'D' | 'E'} Letter */
/** @typedef {'D' | 'SD' | 'FN' | 'N' | 'SN' | 'DC' | 'C' | 'SC' | 'FG' | 'G' | 'SG' | 'TR' | 'R'} TypeId */
/** @typedef {'scharf' | 'locker' | 'klar' | 'weich' | 'figurnah' | 'verspielt'} Line */
/** @typedef {{ height: number, shoulder: number, bust: number, waist: number, hip: number, inseam: number }} Measures  Zentimeter; Umfänge bei Brust, Taille, Hüfte */

/** @type {readonly Letter[]} */
export const LETTERS = Object.freeze(['A', 'B', 'C', 'D', 'E']);

/** @type {readonly { area: string, q: string, a: [string, string, string, string, string] }[]} Die Antworten stehen immer in der Reihenfolge A bis E. */
export const QUESTIONS = Object.freeze([
  { area: 'Gesamteindruck', q: 'Wie groß bist du, und wie wirkst du?', a: ['Groß, und ich wirke auch lang', 'Mittel bis groß, eher kräftig gebaut', 'Mittelgroß, alles im Gleichgewicht', 'Eher klein und kompakt', 'Klein bis mittel, eher zart und weich'] },
  { area: 'Knochenbau', q: 'Wie sind deine Schultern?', a: ['Schmal und kantig', 'Breit, gerade und kräftig', 'Gleichmäßig, weder schmal noch breit', 'Schmal, aber mit Ecken', 'Rund und weich, eher abfallend'] },
  { area: 'Knochenbau', q: 'Wie lang wirken Arme und Beine im Verhältnis zum Körper?', a: ['Lang und schlank', 'Lang und kräftig', 'Passend zum Körper', 'Eher kurz', 'Eher kurz und weich'] },
  { area: 'Knochenbau', q: 'Wie sind deine Hände und Füße?', a: ['Lang und schmal', 'Groß und breit', 'Mittel', 'Klein und schmal', 'Klein und eher weich'] },
  { area: 'Knochenbau', q: 'Wie wirken Handgelenke und Knöchel?', a: ['Schmal und lang', 'Breit und robust', 'Mittel', 'Fein und zierlich', 'Fein und weich gepolstert'] },
  { area: 'Körper', q: 'Wie ist deine Brust bzw. dein Oberkörper?', a: ['Flach und lang', 'Gerade, eher flach und breit', 'Mittel, passend zum Rest', 'Klein', 'Voll und rund'] },
  { area: 'Körper', q: 'Wie ist deine Taille?', a: ['Lang, kaum Einbuchtung', 'Breit, wenig Kurve', 'Erkennbar, aber nicht stark', 'Kurz und kompakt', 'Schmal mit deutlichem Übergang zur Hüfte'] },
  { area: 'Körper', q: 'Wie sind Hüfte und Po?', a: ['Schmal und flach', 'Gerade und eher breit', 'Mittel, im Gleichgewicht mit den Schultern', 'Schmal bis mittel, kompakt', 'Rund und voll'] },
  { area: 'Körper', q: 'Wo setzt du zuerst etwas an, wenn du zunimmst?', a: ['Gleichmäßig, ich wirke weiter schlank', 'An der Körpermitte, eher eckig', 'Gleichmäßig verteilt', 'An Hüfte und Oberschenkeln, bleibe aber kompakt', 'An Hüfte, Po und Oberschenkeln, eher rund'] },
  { area: 'Gesicht', q: 'Wie sind Kinn, Kiefer und Wangenknochen?', a: ['Scharf und markant', 'Breit und kräftig', 'Ebenmäßig und symmetrisch', 'Klein mit kecken Kanten', 'Rund und weich'] },
  { area: 'Gesicht', q: 'Wie ist deine Nase?', a: ['Lang, schmal oder markant', 'Breit', 'Gerade, mittel', 'Klein und schmal', 'Klein und weich'] },
  { area: 'Gesicht', q: 'Wie sind deine Augen?', a: ['Schmal oder mandelförmig, intensiv', 'Breit stehend, natürlich', 'Mittel, ebenmäßig', 'Lebhaft, oft schräg', 'Groß, rund und weich'] },
  { area: 'Gesicht', q: 'Wie sind deine Lippen?', a: ['Schmal und gerade', 'Breit und eher flach', 'Mittel und ebenmäßig', 'Klein oder schmal', 'Voll und rund'] },
  { area: 'Gesicht', q: 'Wie sind deine Wangen?', a: ['Flach, eher hohl', 'Breit und flach', 'Ebenmäßig', 'Klein mit hohen Wangenknochen', 'Voll und rund'] },
  { area: 'Gesamteindruck', q: 'Wie beschreiben dich andere, wenn du einen Raum betrittst?', a: ['Auffallend, elegant, streng', 'Locker, sportlich, unkompliziert', 'Gepflegt, harmonisch, gediegen', 'Lebhaft, frech, jugendlich', 'Sanft, warm, sinnlich'] },
]);

/** Linien eines Teils, erkannt an Wörtern in Tags und Namen (klein geschrieben, ohne Umlaute). Ein Wort passt, wenn es so beginnt;
 *  Stichwörter ab fünf Buchstaben passen auch mitten im Wort (Leinenhose, Seidenbluse). */
/** @type {Readonly<Record<Line, readonly string[]>>} */
export const LINE_WORDS = Object.freeze({
  scharf: ['blazer', 'kantig', 'spitzschuh', 'pointed', 'geometrisch', 'grafisch', 'streng', 'minimal', 'schmal', 'maxi', 'v-ausschnitt', 'bleistift', 'asymmetrisch', 'leder', 'monochrom', 'schulterpolster'],
  locker: ['oversize', 'locker', 'weit', 'lassig', 'relaxed', 'boyfriend', 'leinen', 'strick', 'grob', 'cord', 'denim', 'jeans', 'wide', 'utility', 'cargo', 'parka'],
  klar: ['klassisch', 'gerade', 'zeitlos', 'etui', 'chino', 'hemd', 'bluse', 'stoffhose', 'bugelfalte', 'trench', 'elegant', 'kostum', 'tweed', 'loafer', 'pumps'],
  weich: ['fliessend', 'seide', 'satin', 'chiffon', 'wickel', 'drapiert', 'ruschen', 'volant', 'spitze', 'samt', 'weich', 'plissee', 'floral', 'blumen', 'cashmere', 'kaschmir'],
  figurnah: ['tailliert', 'figurnah', 'bodycon', 'eng', 'slim', 'skinny', 'taille', 'gurtel', 'korsage', 'peplum', 'enganliegend', 'stretch'],
  verspielt: ['kurz', 'cropped', 'minirock', 'minikleid', 'karo', 'kariert', 'streifen', 'gestreift', 'punkte', 'gepunktet', 'kontrast', 'verspielt', 'retro', 'kragen', 'ballerina', 'latz'],
});
/** @type {readonly Line[]} */
export const LINES = Object.freeze(/** @type {Line[]} */ (Object.keys(LINE_WORDS)));
export const LINE_LABEL = Object.freeze({ scharf: 'klare, scharfe Linien', locker: 'lockere, lässige Schnitte', klar: 'klassische, gerade Schnitte', weich: 'weiche, fließende Stoffe', figurnah: 'betonte Taille, figurnah', verspielt: 'kurze Teile, Muster, Kontraste' });

/**
 * @typedef {Object} KibbeType
 * @property {TypeId} id
 * @property {string} name    Name nach Kibbe
 * @property {string} de      deutsche Kurzbeschreibung
 * @property {string} text    was den Typ ausmacht
 * @property {string[]} tips  was dir steht
 * @property {string[]} avoid was eher nicht
 * @property {Record<Line, number>} lines  -2 (meiden) bis 2 (ideal)
 * @property {Measures} body  typische Maße (Zentimeter), wenn keine eigenen eingetragen sind
 */
/** @param {TypeId} id @param {string} name @param {string} de @param {string} text @param {string[]} tips @param {string[]} avoid @param {[number, number, number, number, number, number]} w scharf, locker, klar, weich, figurnah, verspielt @param {[number, number, number, number, number, number]} b Größe, Schulter, Brust, Taille, Hüfte, Innenbein @returns {KibbeType} */
const T = (id, name, de, text, tips, avoid, w, b) => ({ id, name, de, text, tips, avoid,
  lines: { scharf: w[0], locker: w[1], klar: w[2], weich: w[3], figurnah: w[4], verspielt: w[5] },
  body: { height: b[0], shoulder: b[1], bust: b[2], waist: b[3], hip: b[4], inseam: b[5] } });

/** @type {Readonly<Record<TypeId, KibbeType>>} */
export const TYPES = Object.freeze({
  D: T('D', 'Dramatic', 'Dramatisch', 'Lang, schmal und markant. Deine Linie ist die durchgehende Senkrechte, scharf und klar.',
    ['Lange, ununterbrochene Linien: Säule, Maxi, lange Mäntel', 'Klare, kantige Schnitte und feste Stoffe', 'Ton in Ton und starke Kontraste', 'Große, grafische Accessoires'],
    ['Rüschen, Schleifen und kleine verspielte Muster', 'Weite, formlose Teile ohne Linie'], [2, -1, 1, -2, 0, -2], [176, 40, 86, 68, 90, 83]),
  SD: T('SD', 'Soft Dramatic', 'Weich-dramatisch', 'Groß und markant, dazu weiche Rundungen. Lange Linien mit Fluss und betonter Kurve.',
    ['Lange, fließende Linien mit Taillenbetonung', 'Drapierte, weich fallende Stoffe', 'Große, auffällige Details', 'Wickelkleider und Maxiröcke'],
    ['Steife, kastige Schnitte', 'Kleine, zierliche Muster und Details'], [1, -1, 0, 2, 1, -2], [174, 39, 94, 70, 98, 81]),
  FN: T('FN', 'Flamboyant Natural', 'Lässig-markant', 'Groß, breite Schultern, langer Knochenbau. Deine Linie ist lässig, weit und lang.',
    ['Weite, lange Schnitte mit Volumen', 'Lässige Lagen, Oversize mit Linie', 'Grobe, natürliche Stoffe (Leinen, Strick, Wolle)', 'Große, schlichte Accessoires'],
    ['Enge, figurbetonte Teile', 'Steife, sehr exakte Schneiderei'], [1, 2, 0, -1, -2, -1], [174, 43, 90, 73, 94, 82]),
  N: T('N', 'Natural', 'Natürlich', 'Kräftig und gerade, mit breiteren Schultern und unkomplizierter Wirkung. Locker und lässig steht dir.',
    ['Locker sitzende, gerade Schnitte', 'Natürliche Stoffe mit Struktur', 'Entspannte Lagen und Jeans', 'Schlichte, natürliche Accessoires'],
    ['Sehr enge oder steife Teile', 'Viel Glanz und verspielte Details'], [-1, 2, 1, 0, -2, -1], [168, 42, 90, 74, 94, 78]),
  SN: T('SN', 'Soft Natural', 'Weich-natürlich', 'Gerade, breitere Grundform mit weichen Rundungen. Locker, aber mit Fluss und etwas Taille.',
    ['Weiche, fließende Stoffe, locker geschnitten', 'Taille leicht betonen (Gürtel, Wickel)', 'Lässige Strickteile', 'Runde, weiche Details'],
    ['Harte, kantige Schnitte', 'Steife, sehr enge Kleidung'], [-2, 1, 0, 2, 1, -1], [166, 41, 94, 74, 100, 76]),
  DC: T('DC', 'Dramatic Classic', 'Klassisch-markant', 'Ausgewogen mit leicht kantigen Zügen. Klassisch, klar und etwas streng.',
    ['Klare, schmal geschnittene Klassiker', 'Blazer, Etuikleid, gerade Hose', 'Feste, glatte Stoffe', 'Schlichte, geometrische Accessoires'],
    ['Weite, lässige Oversize-Teile', 'Rüschen und verspielte Muster'], [2, -2, 2, -1, 0, -2], [170, 39, 88, 68, 94, 79]),
  C: T('C', 'Classic', 'Klassisch', 'Alles im Gleichgewicht, nichts sticht heraus. Gepflegte, zeitlose Schnitte stehen dir.',
    ['Zeitlose Schnitte in mittlerer Länge', 'Tailliert, aber nicht eng', 'Ton in Ton, gedeckte Farben', 'Mittelgroße, schlichte Accessoires'],
    ['Extreme in jede Richtung: sehr weit, sehr eng, sehr auffällig', 'Grobe, lässige Teile'], [0, -2, 2, 0, 0, -1], [167, 38, 90, 70, 96, 77]),
  SC: T('SC', 'Soft Classic', 'Weich-klassisch', 'Ausgewogen mit leichter Rundung. Klassisch, aber weich und fließend.',
    ['Klassische Schnitte in weichen Stoffen', 'Leicht taillierte Formen', 'Sanfte Farbverläufe', 'Feine, runde Details'],
    ['Harte, kantige Schnitte', 'Weite, formlose Teile'], [-1, -2, 2, 1, 1, -1], [165, 37, 94, 70, 99, 75]),
  FG: T('FG', 'Flamboyant Gamine', 'Lebhaft-kantig', 'Eher klein, mit Ecken und Energie. Kontraste, kurze Teile und klare Linien stehen dir.',
    ['Kurze, gerade Teile und klare Kanten', 'Kontraste und grafische Muster', 'Kombinationen mit Brüchen', 'Freche Details'],
    ['Lange, fließende Teile ohne Linie', 'Sehr weiche, verschwommene Stoffe'], [1, 1, -1, -2, 0, 2], [163, 39, 86, 68, 92, 76]),
  G: T('G', 'Gamine', 'Gamine', 'Klein und kompakt, Mischung aus Kanten und Rundungen. Kurz, frech und gegliedert.',
    ['Kurze, schmal sitzende Teile', 'Kontraste, Streifen, Karos', 'Klare Gliederung in Ober- und Unterteil', 'Kleine, freche Accessoires'],
    ['Lange, weite Teile, die dich verschlucken', 'Sehr fließende, schwere Stoffe'], [1, -1, -1, -1, 1, 2], [160, 37, 86, 66, 92, 74]),
  SG: T('SG', 'Soft Gamine', 'Weich-gamine', 'Klein mit weichen Rundungen und Lebhaftigkeit. Verspielt, figurnah und kurz.',
    ['Kurze, taillierte Teile', 'Verspielte Muster, runde Details', 'Weiche, aber nicht schwere Stoffe', 'Kontraste in kleinen Portionen'],
    ['Weite, formlose Oversize-Teile', 'Strenge, kantige Schnitte'], [-1, -2, -1, 1, 2, 2], [157, 36, 90, 66, 96, 72]),
  TR: T('TR', 'Theatrical Romantic', 'Romantisch-markant', 'Zierlich und rund mit einem Hauch Schärfe. Figurnah, weich und raffiniert.',
    ['Figurnahe Schnitte mit Taille', 'Weiche Stoffe mit feinen, spitzen Details', 'Drapierungen und Wickel', 'Glänzende, filigrane Accessoires'],
    ['Weite, lässige Teile', 'Grobe, schwere Stoffe'], [1, -2, -1, 2, 2, -1], [162, 36, 92, 64, 96, 73]),
  R: T('R', 'Romantic', 'Romantisch', 'Weich, rund und kurvig. Fließende Stoffe und eine betonte Taille stehen dir.',
    ['Figurnah mit betonter Taille', 'Fließende, weiche Stoffe', 'Runde Details, Rüschen, Spitze', 'Weiche, glänzende Accessoires'],
    ['Kastige, gerade Schnitte', 'Grobe Stoffe und harte Kanten'], [-2, -2, -1, 2, 2, 0], [162, 37, 98, 68, 102, 73]),
});
/** @type {readonly TypeId[]} */
export const TYPE_IDS = Object.freeze(/** @type {TypeId[]} */ (Object.keys(TYPES)));
export const isType = (/** @type {unknown} */ v) => typeof v === 'string' && Object.prototype.hasOwnProperty.call(TYPES, v);

/** Welcher Typ entsteht aus der Hauptrichtung und einer Nebenrichtung (oder keiner)? */
/** @type {Record<Letter, Partial<Record<Letter | '-', TypeId>>>} */
const MAP = {
  A: { '-': 'D', E: 'SD', D: 'SD', B: 'FN', C: 'DC' },
  B: { '-': 'N', A: 'FN', E: 'SN', D: 'FG', C: 'N' },
  C: { '-': 'C', A: 'DC', B: 'N', E: 'SC', D: 'SC' },
  D: { '-': 'G', A: 'FG', B: 'FG', E: 'SG', C: 'G' },
  E: { '-': 'R', A: 'TR', D: 'TR', B: 'SN', C: 'SC' },
};
/** Ab so vielen Antworten zählt eine zweite Richtung mit. */
export const SECOND = 3;

/**
 * Wertet die Antworten aus. Unbeantwortete Fragen zählen nicht.
 * @param {readonly (Letter | null | undefined)[]} answers in der Reihenfolge der Fragen
 * @returns {{ type: TypeId, counts: Record<Letter, number>, main: Letter, second: Letter | null, answered: number } | null} null, solange weniger als zehn Fragen beantwortet sind
 */
export function score(answers) {
  /** @type {Record<Letter, number>} */
  const counts = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  let answered = 0;
  for (const a of /** @type {unknown[]} */ (Array.isArray(answers) ? answers.slice(0, QUESTIONS.length) : [])) if (typeof a === 'string' && LETTERS.includes(/** @type {Letter} */ (a))) { counts[/** @type {Letter} */ (a)]++; answered++; }
  if (answered < 10) return null;
  const first = answers[0];
  // Bei Gleichstand gewinnt, was die erste Frage (Größe und Gesamteindruck) sagt, danach die Reihenfolge A bis E
  const rank = /** @type {Letter[]} */ ([...LETTERS]).sort((x, y) => counts[y] - counts[x] || (x === first ? -1 : y === first ? 1 : 0));
  const main = rank[0], next = rank[1];
  const second = counts[next] >= SECOND ? next : null;
  const type = MAP[main][second || '-'] || MAP[main]['-'] || 'C';
  return { type, counts, main, second, answered };
}

const fold = (/** @type {string} */ s) => s.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').normalize('NFKD').replace(/[̀-ͯ]/g, '');

/**
 * Welche Linien hat ein Teil? Gesucht wird in Tags und Namen.
 * @param {{ name?: unknown, tags?: unknown }} it
 * @returns {{ line: Line, word: string }[]} je Linie höchstens ein Treffer
 */
export function linesOf(it) {
  const tags = Array.isArray(it.tags) ? it.tags.filter(t => typeof t === 'string') : [];
  const words = (/** @type {string} */ s) => fold(s).split(/[^a-z0-9-]+/).filter(Boolean);
  const texts = [...tags.flatMap(t => words(t).map(w => ({ t: w, shown: t }))), ...(typeof it.name === 'string' ? words(it.name).map(w => ({ t: w, shown: w })) : [])];
  const match = (/** @type {string} */ w, /** @type {string} */ kw) => w.startsWith(kw) || (kw.length >= 5 && w.includes(kw));
  /** @type {{ line: Line, word: string }[]} */
  const out = [];
  for (const line of LINES) {
    const hit = texts.find(x => LINE_WORDS[line].some(kw => match(x.t, kw)));
    if (hit) out.push({ line, word: hit.shown });
  }
  return out;
}

/**
 * Wie gut passt ein Teil zum Typ? Ohne erkannte Linie zählt es neutral.
 * @param {{ name?: unknown, tags?: unknown }} it
 * @param {unknown} type
 * @returns {{ score: number, good: { line: Line, word: string } | null, bad: { line: Line, word: string } | null }}
 */
export function kibbeFit(it, type) {
  if (!isType(type)) return { score: 0, good: null, bad: null };
  const t = TYPES[/** @type {TypeId} */ (type)], hits = linesOf(it);
  let sum = 0;
  for (const h of hits) sum += t.lines[h.line];
  const good = hits.filter(h => t.lines[h.line] > 0).sort((a, b) => t.lines[b.line] - t.lines[a.line])[0] || null;
  const bad = hits.filter(h => t.lines[h.line] < 0).sort((a, b) => t.lines[a.line] - t.lines[b.line])[0] || null;
  return { score: Math.max(-3, Math.min(3, sum)), good, bad };
}

/** Grenzen der Maße in Zentimetern. */
export const MEASURE_LIMITS = Object.freeze({ height: [130, 210], shoulder: [30, 60], bust: [60, 160], waist: [45, 150], hip: [60, 170], inseam: [55, 100] });
export const MEASURE_LABEL = Object.freeze({ height: 'Körpergröße', shoulder: 'Schulterbreite', bust: 'Brustumfang', waist: 'Taillenumfang', hip: 'Hüftumfang', inseam: 'Innenbeinlänge' });

/**
 * Eigene Maße prüfen und Lücken mit den typischen Maßen des Typs füllen (ohne Typ: Classic).
 * @param {unknown} raw
 * @param {unknown} type
 * @returns {Measures & { own: (keyof Measures)[] }} own: welche Werte selbst eingetragen sind
 */
export function measures(raw, type) {
  const base = TYPES[isType(type) ? /** @type {TypeId} */ (type) : 'C'].body;
  const r = raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : {};
  /** @type {any} */
  const out = { ...base, own: [] };
  for (const k of /** @type {(keyof Measures)[]} */ (Object.keys(MEASURE_LIMITS))) {
    const v = typeof r[k] === 'string' ? Number(String(r[k]).replace(',', '.')) : r[k];
    const [lo, hi] = MEASURE_LIMITS[k];
    if (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi) { out[k] = Math.round(v * 10) / 10; out.own.push(k); }
  }
  // Ohne eigene Größe die Innenbeinlänge im Verhältnis zur Größe halten
  if (out.own.includes('height') && !out.own.includes('inseam')) out.inseam = Math.round(out.height * (base.inseam / base.height));
  if (out.inseam > out.height * 0.56) out.inseam = Math.round(out.height * 0.56);
  return out;
}

/**
 * Gespeichertes Profil prüfen (es liegt im Browserspeicher und gilt als fremde Eingabe).
 * @param {unknown} raw
 * @returns {{ type: TypeId | '', answers: (Letter | null)[], manual: boolean, body: Partial<Measures>, use: boolean }}
 */
export function readProfile(raw) {
  const r = raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : {};
  const answers = Array.isArray(r.answers) ? r.answers.slice(0, QUESTIONS.length).map(a => (typeof a === 'string' && LETTERS.includes(/** @type {Letter} */ (a)) ? /** @type {Letter} */ (a) : null)) : [];
  while (answers.length < QUESTIONS.length) answers.push(null);
  const m = measures(r.body, 'C');
  /** @type {Partial<Measures>} */
  const body = {};
  for (const k of m.own) body[k] = m[k];
  return { type: isType(r.type) ? /** @type {TypeId} */ (r.type) : '', answers, manual: r.manual === true, body, use: r.use !== false };
}
