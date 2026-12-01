import { addItem, checker, launch, startServer } from './helpers.mjs';
import { fakeSupabase } from './fakesupabase.mjs';

// Gruppen: anlegen, Outfit teilen (Bild und Teileliste), mit Code beitreten, bewerten, kommentieren, Mitglieder, verlassen und löschen.
const PORT = 8771, ORIGIN = `http://localhost:${PORT}`, SB = 'https://testprojekt.supabase.co';
const { ok, state: result } = checker();
const server = await startServer(PORT);
const browser = await launch();
const wait = async (cond, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await cond()) return true; await new Promise(r => setTimeout(r, 100)); } return false; };
const { fake, setup } = fakeSupabase({ ORIGIN, SB, ok });
fake.addUser('erika@example.org', 'geheim-123', 'Erika');
fake.addUser('max@example.org', 'geheim-456', 'Max');
const ready = p => p.waitForSelector('html[data-ready]', { state: 'attached' });
const toast = (p, text) => wait(() => p.locator('.toast', { hasText: text }).count().then(n => n > 0), 8000);
const ask = async (p, value) => { await p.waitForFunction(() => document.getElementById('uiDlg').open); await p.fill('#uiInput', value); await p.click('#uiOk'); await p.waitForFunction(() => !document.getElementById('uiDlg').open); };   // erst weiter, wenn der Dialog ganz zu ist (solange er offen ist, nimmt die Seite keine Klicks an)
async function login(p, mail, pass) {
  await p.waitForFunction(() => document.getElementById('authDlg').open);
  await p.fill('#authMail', mail); await p.fill('#authPass', pass); await p.click('#authOk');
  await wait(() => p.evaluate(() => !!localStorage.getItem('anprobe-account')));
}

try {
  console.log('--- abgemeldet');
  const ctxA = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const A = await setup(ctxA); const a = A.p;
  await a.goto(`${ORIGIN}/index.html`); await ready(a);
  await addItem(a, { trigger: '#addBtn', name: 'Leinenhemd', cat: 'Oberteil', price: '39,90' });
  await addItem(a, { trigger: '#addBtn', name: 'Chino', cat: 'Hose/Rock' });
  await a.click('#tab-gruppen');
  ok(await a.evaluate(() => location.hash === '#gruppen' && document.title === 'Gruppen – Outfit-Planner'), 'Reiter „Gruppen“ hat eine eigene Adresse');
  ok(await a.locator('#grpOut').isVisible() && await a.locator('#grpIn').isHidden(), 'abgemeldet: Erklärung und Knöpfe zum Anmelden');
  await a.click('#grpLogin'); await login(a, 'erika@example.org', 'geheim-123');
  ok(await wait(() => a.locator('#grpEmpty').isVisible()), 'angemeldet ohne Gruppe: Angebot, eine anzulegen oder beizutreten');

  console.log('--- Gruppe anlegen');
  await a.click('#grpNew2'); await ask(a, 'Freundinnen <3');
  ok(await toast(a, 'angelegt'), 'Gruppe ist angelegt');
  ok(await wait(() => a.textContent('#grpName').then(t => t === 'Freundinnen 3')), 'Name erscheint (ohne spitze Klammern)');
  const code = fake.groups[0].code;
  ok((await a.textContent('#grpCode')) === code.slice(0, 4) + '-' + code.slice(4), 'Einladungscode steht lesbar in der Seitenleiste');
  ok((await a.textContent('#grpCount')) === '1 Mitglied' && /Erika \(Admin\)/.test(await a.textContent('#grpMembers')), 'Mitgliederliste nennt Erika als Admin');
  ok(/Noch keine Outfits/.test(await a.textContent('#grpFeed')), 'leere Gruppe lädt zum ersten Beitrag ein');

  console.log('--- Outfit teilen');
  await a.click('#tab-schrank');
  for (const n of ['Leinenhemd', 'Chino']) await a.locator('#grid .card', { hasText: n }).click();
  await a.click('#save'); await ask(a, 'Sommerlook');
  await a.click('#tab-gruppen'); await a.click('#grpShare');
  await a.waitForFunction(() => document.getElementById('postDlg').open);
  const opts = await a.$$eval('#postPick option', o => o.map(x => x.textContent));
  ok(opts.join('|') === 'Aktuelles Board|Sommerlook', 'zur Wahl stehen Board und gespeicherte Outfits: ' + opts.join(', '));
  await a.selectOption('#postPick', { label: 'Sommerlook' });
  ok(await a.inputValue('#postTitle') === 'Sommerlook', 'Titel übernimmt den Namen des Outfits');
  ok(await wait(() => a.evaluate(() => { const i = document.querySelector('#postPrev img'); return !!i && i.complete && i.naturalWidth === 800; })), 'Vorschau zeigt das Bild (800 px breit)');
  await a.fill('#postNote', 'Für Samstag – was meint ihr?');
  await a.click('#postSend');
  ok(await toast(a, 'ist in der Gruppe'), 'Beitrag ist geteilt');
  ok(await wait(() => a.locator('#grpFeed .post').count().then(n => n === 1)), 'Beitrag erscheint im Verlauf');
  const post = fake.posts[0], file = fake.files.get('posts/' + post.image);
  ok(post.image === fake.groups[0].id + '/' + post.id + '.jpg' && file && file.type === 'image/jpeg' && file.body[0] === 0xff && file.body[1] === 0xd8, 'Bild liegt als JPEG im Ordner der Gruppe');
  const byName = [...post.items].sort((x, y) => x.name.localeCompare(y.name));
  ok(JSON.stringify(byName) === JSON.stringify([{ name: 'Chino', cat: 'Hose/Rock', color: 'Blau' }, { name: 'Leinenhemd', cat: 'Oberteil', color: 'Blau', price: 39.9, cur: 'EUR' }]) && !JSON.stringify(post.items).includes('data:'), 'Teileliste ohne Bilder: ' + JSON.stringify(post.items));
  ok(await wait(() => a.evaluate(() => { const i = document.querySelector('#grpFeed .post-img img'); return !!i && i.complete && i.naturalWidth > 0; })), 'Bild im Verlauf ist geladen (signierte Adresse)');
  ok((await a.textContent('#grpFeed .post-note')) === 'Für Samstag – was meint ihr?' && /Erika · heute/.test(await a.textContent('#grpFeed .post-by')), 'Beschreibung, Name und Zeit stehen am Beitrag');

  console.log('--- Max tritt bei (Smartphone)');
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const B = await setup(ctxB); const b = B.p;
  await b.goto(`${ORIGIN}/index.html#gruppen`); await ready(b);
  await b.click('#grpSignup'); await b.click('#authToIn'); await login(b, 'max@example.org', 'geheim-456');
  await wait(() => b.locator('#grpEmpty').isVisible());
  await b.click('#grpJoin'); await ask(b, 'ABCD-1234');
  ok(await toast(b, 'gibt es nicht'), 'falscher Code wird verständlich gemeldet');
  await b.waitForTimeout(300);
  await b.click('#grpJoin'); await ask(b, code.toLowerCase().slice(0, 4) + '-' + code.toLowerCase().slice(4));
  ok(await toast(b, 'Willkommen'), 'mit dem Code (klein geschrieben, mit Bindestrich) beigetreten');
  ok(await wait(() => b.locator('#grpFeed .post').count().then(n => n === 1)), 'Max sieht Erikas Outfit');
  ok(await b.locator('#grpFeed .post-del').count() === 0, 'fremde Beiträge kann Max nicht löschen');
  ok(await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'am Smartphone ragt nichts seitlich hinaus');

  console.log('--- bewerten und kommentieren');
  await b.click('#grpFeed .star >> nth=3');
  ok(await wait(() => b.textContent('#grpFeed .star-sum').then(t => t === '4 von 5 (1 Bewertung)')), 'vier Sterne vergeben, Durchschnitt erscheint');
  ok(await b.locator('#grpFeed .star[aria-pressed="true"]').count() === 4 && await b.getAttribute('#grpFeed .star >> nth=3', 'aria-label') === 'Bewertung entfernen', 'eigene Bewertung ist markiert, erneut tippen entfernt sie');
  ok(await b.evaluate(() => document.activeElement?.classList.contains('star')), 'der Fokus bleibt bei den Sternen');
  await b.click('#grpFeed .post-comments summary');
  await b.fill('#grpFeed .c-form textarea', 'Super! <b>Farben</b>'); await b.click('#grpFeed .c-form button');
  ok(await wait(() => b.locator('#grpFeed .c-list li').count().then(n => n === 1)), 'Kommentar erscheint');
  ok(/Max/.test(await b.textContent('#grpFeed .c-list li')) && (await b.textContent('#grpFeed .c-list p')) === 'Super! b Farben /b', 'mit Namen, ohne HTML');
  ok((await b.textContent('#grpFeed .post-comments summary')) === '1 Kommentar', 'Zähler stimmt');

  console.log('--- Erika sieht alles, verwaltet die Gruppe');
  await a.click('#grpReload');
  ok(await wait(() => a.textContent('#grpFeed .star-sum').then(t => t === '4 von 5 (1 Bewertung)')), 'Erika sieht die Bewertung');
  ok((await a.textContent('#grpCount')) === '2 Mitglieder' && await a.locator('#grpMembers button', { hasText: 'Entfernen' }).count() === 1, 'zwei Mitglieder, Max lässt sich entfernen');
  await a.click('#grpFeed .post-comments summary');
  ok(await wait(() => a.locator('#grpFeed .c-list .c-del').count().then(n => n === 1)), 'als Gründerin kann Erika Kommentare löschen');
  await a.click('#grpNewCode'); await a.waitForFunction(() => document.getElementById('uiDlg').open); await a.click('#uiOk');
  ok(await wait(() => a.textContent('#grpCode').then(t => t.replace('-', '') === fake.groups[0].code && fake.groups[0].code !== code)), 'neuer Einladungscode ersetzt den alten');

  console.log('--- Max verlässt die Gruppe');
  await b.evaluate(() => document.getElementById('grpLeave').scrollIntoView());
  ok((await b.textContent('#grpLeave')) === 'Gruppe verlassen', 'Mitglieder verlassen, Gründer löschen');
  await b.click('#grpLeave'); await b.waitForFunction(() => document.getElementById('uiDlg').open); await b.click('#uiOk');
  ok(await wait(() => b.locator('#grpEmpty').isVisible()), 'danach ist Max in keiner Gruppe mehr');

  console.log('--- Beitrag und Gruppe löschen');
  await a.click('#grpFeed .post-del'); await a.waitForFunction(() => document.getElementById('uiDlg').open); await a.click('#uiOk');
  ok(await wait(() => a.locator('#grpFeed .post').count().then(n => n === 0)) && fake.posts.length === 0, 'Beitrag ist gelöscht');
  ok(![...fake.files.keys()].some(k => k.startsWith('posts/')), 'und sein Bild auch');
  ok((await a.textContent('#grpLeave')) === 'Gruppe löschen', 'Gründerin sieht „Gruppe löschen“');
  await a.click('#grpLeave'); await a.waitForFunction(() => document.getElementById('uiDlg').open); await a.click('#uiOk');
  ok(await wait(() => a.locator('#grpEmpty').isVisible()) && fake.groups.length === 0, 'Gruppe ist gelöscht');

  for (const [n, pg, errs] of [['A', a, A.errors], ['B', b, B.errors]]) {
    ok(errs.length === 0, 'keine Skriptfehler auf ' + n + ' ' + errs.join(' | '));
    ok((await pg.evaluate(() => window.__csp)).length === 0, 'keine CSP-Verstöße auf ' + n + ' ' + JSON.stringify(await pg.evaluate(() => window.__csp)));
  }
} finally {
  await browser.close();
  server.close();
}
console.log(result.fails ? result.fails + ' FEHLER' : 'ALLES OK');
process.exit(result.fails ? 1 : 0);
