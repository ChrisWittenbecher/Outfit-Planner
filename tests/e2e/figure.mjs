import { checker, launch, persisted, reload, startServer } from './helpers.mjs';

// Körperanalyse nach Kibbe und Figur auf dem Board: Fragebogen, Ergebnis, Vorschläge nach Typ, Maße, Teile anziehen (verzogen), Bild zum Teilen,
// Figur wieder aus, alles nach dem Neuladen noch da.
const PORT = 8772, BASE = `http://localhost:${PORT}/index.html`;
const { ok, state: result } = checker();
const server = await startServer(PORT);
const browser = await launch();
const wait = async (cond, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await cond()) return true; await new Promise(r => setTimeout(r, 100)); } return false; };
const ready = p => p.waitForSelector('html[data-ready]', { state: 'attached' });

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  await p.route('**/js/config.js', r => r.fulfill({ contentType: 'text/javascript', body: "export const WORKER_URL = ''; export const SUPABASE_URL = ''; export const SUPABASE_ANON_KEY = '';" }));
  await p.goto(BASE); await ready(p);

  // Kleidung mit freigestelltem Hintergrund zeichnen: Shirt, lange Hose, Schuhe, Tasche
  const png = await p.evaluate(() => {
    const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c.toDataURL('image/png').split(',')[1]; };
    const poly = (x, color, pts) => { x.fillStyle = color; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); };
    return {
      shirt: mk(300, 320, x => poly(x, '#c0392b', [[110, 10], [190, 10], [290, 60], [260, 130], [225, 110], [225, 310], [75, 310], [75, 110], [40, 130], [10, 60]])),
      pants: mk(220, 560, x => poly(x, '#2c3e50', [[20, 10], [200, 10], [210, 550], [125, 550], [110, 150], [95, 550], [10, 550]])),
      shoes: mk(300, 90, x => { x.fillStyle = '#111'; for (const o of [10, 160]) { x.beginPath(); x.ellipse(o + 65, 55, 62, 28, 0, 0, 7); x.fill(); } }),
      bag: mk(120, 120, x => { x.fillStyle = '#8e44ad'; x.fillRect(10, 30, 100, 80); }),
    };
  });
  const add = async (name, cat, b64, tags = '') => {
    const n = await p.locator('#grid .card').count();
    await p.click('#addBtn'); await p.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
    await p.waitForSelector('#res img', { timeout: 15000 });
    await p.fill('#name', name); await p.selectOption('#cat', cat); if (tags) await p.fill('#tags', tags); await p.click('#ok');
    await p.waitForFunction(k => document.querySelectorAll('#grid .card').length === k, n + 1);
  };
  await add('Rotes Shirt', 'Oberteil', png.shirt, 'fließend');
  await add('Weite Hose', 'Hose/Rock', png.pants, 'oversized');
  await add('Sneaker', 'Schuhe', png.shoes);
  await add('Tasche', 'Accessoire', png.bag);
  await add('Seidenbluse', 'Oberteil', png.shirt, 'tailliert');
  await add('Bleistiftrock', 'Hose/Rock', png.pants, 'figurnah');

  console.log('--- Körperanalyse');
  await p.click('#tab-vorschlaege');
  ok(/Noch nicht bestimmt/.test(await p.textContent('#styleNow')) && await p.locator('#styleUse').isDisabled(), 'ohne Analyse: kein Typ, Schalter gesperrt');
  await p.click('#styleOpen'); await p.waitForFunction(() => document.getElementById('kibbeDlg').open);
  ok(await p.locator('#kbIntro').isVisible() && (await p.locator('#kbIntroPick option').count()) === 14, 'Einstieg: Analyse starten oder einen der 13 Typen wählen');
  await p.click('#kbStart');
  ok(await p.isDisabled('#kbNext') && /Frage 1 von 15/.test(await p.textContent('#kbStep')), 'Frage 1 von 15, „Weiter“ erst nach einer Antwort');
  ok(await p.evaluate(() => document.activeElement.id) === 'kbQ', 'der Fokus steht auf der Frage');
  for (let i = 0; i < 15; i++) {
    await p.locator('.kb-opt').nth(i < 5 ? 0 : 4).click();   // 5 × A, 10 × E → Theatrical Romantic
    if (i === 2) { await p.click('#kbBack'); ok(await p.locator('.kb-opt input').nth(0).isChecked(), 'Zurück behält die Antwort'); await p.click('#kbNext'); }
    await p.click('#kbNext');
  }
  ok(await wait(() => p.locator('#kbResult').isVisible()) && (await p.textContent('#kbName')) === 'Theatrical Romantic', 'Ergebnis: Theatrical Romantic (' + await p.textContent('#kbName') + ')');
  ok((await p.locator('#kbTips li').count()) >= 3 && /A 5 · B 0 · C 0 · D 0 · E 10/.test(await p.textContent('#kbCounts')), 'Ergebnis nennt Tipps und die Verteilung der Antworten');
  await p.click('#kbClose'); await p.waitForFunction(() => !document.getElementById('kibbeDlg').open);
  ok(/Theatrical Romantic/.test(await p.textContent('#styleNow')) && await p.locator('#styleUse').isChecked(), 'Seite „Vorschläge“ zeigt den Typ, Planen ist an');
  ok(await wait(() => p.textContent('#sugCards').then(t => /Passt zu Theatrical Romantic/.test(t))), 'Vorschläge sagen, was zum Typ passt');
  const picked = await p.textContent('#sugCards .sug');
  ok(/Seidenbluse|Bleistiftrock/.test(await p.locator('#sugCards .sug .sug-why').first().textContent()), 'der erste Vorschlag nimmt Figurnahes: ' + picked.slice(0, 80).replace(/\s+/g, ' '));
  await p.click('#styleUse');
  ok(await wait(() => p.textContent('#sugCards').then(t => !/Passt zu/.test(t))), 'ausgeschaltet: Vorschläge ohne Typ');
  await p.click('#styleUse');
  await p.click('#styleOpen'); await p.selectOption('#kbPick', 'N');
  ok((await p.textContent('#kbName')) === 'Natural' && /von Hand/.test(await p.textContent('#kbDe')), 'Typ lässt sich von Hand wählen');
  await p.click('#kbClose'); await p.waitForFunction(() => !document.getElementById('kibbeDlg').open);

  console.log('--- Figur');
  await p.click('#tab-schrank');
  for (const n of ['Rotes Shirt', 'Weite Hose', 'Sneaker', 'Tasche']) await p.locator('#grid .card', { hasText: n }).click();
  await p.waitForTimeout(600);
  ok(await p.locator('#dummy').count() === 0 && (await p.textContent('#dummyBtn')) === 'Figur: Aus' && await p.locator('#bodyBtn').isHidden(), 'Figur ist zuerst aus');
  await p.click('#dummyBtn');
  ok(await wait(() => p.evaluate(() => [...document.querySelectorAll('#board .p')].filter(i => i.src.startsWith('blob:')).length === 3)), 'drei Teile tragen ihr Bild auf der Figur, die Tasche bleibt wie sie ist');
  const geo = async () => p.evaluate(() => {
    const svg = document.getElementById('dummy').getBoundingClientRect(), k = 600 / svg.height;
    const els = [...document.querySelectorAll('#board .p')];   // Ebenen von hinten nach vorn: Schuhe, Hose, Shirt, Tasche
    const box = n => { const im = els[['Sneaker', 'Weite Hose', 'Rotes Shirt', 'Tasche'].indexOf(n)]; const r = im.getBoundingClientRect(); return { top: (r.top - svg.top) * k, bottom: (r.bottom - svg.top) * k, left: (r.left - svg.left) * k, right: (r.right - svg.left) * k, cx: ((r.left + r.right) / 2 - svg.left) * k }; };
    return { shirt: box('Rotes Shirt'), pants: box('Weite Hose'), shoes: box('Sneaker'), bag: box('Tasche') };
  });
  const g = await geo();
  ok(g.shirt.top > 80 && g.shirt.top < 130, 'Shirt sitzt an den Schultern (' + Math.round(g.shirt.top) + ')');
  ok(g.pants.top > g.shirt.top + 100 && g.pants.top < g.shirt.bottom, 'Hose beginnt an der Taille, unter dem Shirt (' + Math.round(g.pants.top) + ')');
  ok(g.pants.bottom > 540 && g.pants.bottom < 590, 'lange Hose reicht bis zum Knöchel (' + Math.round(g.pants.bottom) + ')');
  ok(g.shoes.bottom > 575 && g.shoes.bottom <= 602, 'Schuhe stehen am Boden (' + Math.round(g.shoes.bottom) + ')');
  ok([g.shirt, g.pants, g.shoes].every(b => Math.abs(b.cx - 200) < 3), 'alles mittig auf der Figur');
  ok(g.bag.cx > 270 && g.bag.right <= 400, 'Tasche steht rechts neben der Figur (Mitte ' + Math.round(g.bag.cx) + ')');

  console.log('--- Maße');
  await p.click('#bodyBtn'); await p.waitForFunction(() => document.getElementById('kibbeDlg').open);
  ok(await p.locator('#kbBody').isVisible() && (await p.getAttribute('#kbM_hip', 'placeholder')) === '94', 'Maße: Felder mit typischen Werten von Natural als Vorgabe');
  await p.fill('#kbM_height', '500'); await p.click('#kbBodySave');
  ok(/Körpergröße \(130–210 cm\)/.test(await p.textContent('#kbBodyErr')) && await p.getAttribute('#kbM_height', 'aria-invalid') === 'true', 'unmögliche Werte werden erklärt');
  const before = (await geo()).pants;
  await p.fill('#kbM_height', '158'); await p.fill('#kbM_hip', '118'); await p.fill('#kbM_waist', '96'); await p.click('#kbBodySave');
  ok(await wait(async () => { const now = (await geo()).pants; return now.right - now.left > (before.right - before.left) * 1.12; }), 'weitere Taille und Hüfte: die Hose wird weiter');

  console.log('--- Bild zum Teilen und Neuladen');
  const dl = p.waitForEvent('download'); await p.click('#png');
  const file = await (await dl).path();
  ok(!!file, 'Als Bild laden klappt mit Figur');
  await p.click('#save'); await p.waitForFunction(() => document.getElementById('uiDlg').open); await p.click('#uiOk');
  await persisted(p, 6);
  await reload(p); await ready(p);
  ok((await p.textContent('#dummyBtn')) === 'Figur: An' && await wait(() => p.evaluate(() => [...document.querySelectorAll('#board .p')].filter(i => i.src.startsWith('blob:')).length === 3)), 'nach dem Neuladen: Figur an, Teile angezogen');
  await p.click('#tab-vorschlaege');
  ok(/Natural/.test(await p.textContent('#styleNow')), 'Stiltyp ist gespeichert');
  await p.click('#tab-schrank');
  await p.click('#dummyBtn');
  ok(await wait(() => p.evaluate(() => !document.getElementById('dummy') && [...document.querySelectorAll('#board .p')].every(i => i.src.startsWith('data:')))), 'Figur aus: Originalbilder, kein Umriss');

  ok(errors.length === 0, 'keine Skriptfehler ' + errors.join(' | '));
  ok((await p.evaluate(() => window.__csp)).length === 0, 'keine CSP-Verstöße');
} finally {
  await browser.close();
  server.close();
}
console.log(result.fails ? result.fails + ' FEHLER' : 'ALLES OK');
process.exit(result.fails ? 1 : 0);
