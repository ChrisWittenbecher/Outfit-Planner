import { addItem, checker, engine, launch, startServer } from './helpers.mjs';
import { fakeSupabase } from './fakesupabase.mjs';

// Konto (Supabase): ohne Einrichtung, Registrieren mit Bestätigungsmail, Abgleich zwischen zwei Geräten, Konflikt, Passwort vergessen,
// Abmelden, Konto löschen und der Abschied von der früheren Google-Sicherung.
const PORT = 8749, ORIGIN = `http://localhost:${PORT}`, SB = 'https://testprojekt.supabase.co';
const { ok, state: result } = checker();
const server = await startServer(PORT);
const browser = await launch();
const wait = async (cond, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await cond()) return true; await new Promise(r => setTimeout(r, 100)); } return false; };

const { fake, setup } = fakeSupabase({ ORIGIN, SB, ok });
const backup = email => { const u = fake.users.get(email); const f = u && fake.files.get('backups/' + u.id + '/data.json'); return f ? JSON.parse(f.body.toString()) : null; };
const remoteNames = email => backup(email)?.items.map(i => i.name).sort().join() ?? null;
const cards = p => p.locator('#grid .card').count();
const menuOpen = p => p.waitForFunction(() => document.getElementById('acctMenu').matches(':popover-open'));
const ready = p => p.waitForSelector('html[data-ready]', { state: 'attached' });
const openLogin = async p => { await p.click('#cloudBtn'); await menuOpen(p); await p.click('#cloudIn'); await p.waitForFunction(() => document.getElementById('authDlg').open); };
const toast = (p, text) => wait(() => p.locator('.toast', { hasText: text }).count().then(n => n > 0), 8000);
async function signIn(p, mail, pass) {
  await openLogin(p);
  await p.fill('#authMail', mail); await p.fill('#authPass', pass); await p.click('#authOk');
}

try {
  console.log('--- ohne Einrichtung');
  let ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  let { p } = await setup(ctx, { configured: false });
  await p.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('anprobe-cloud', JSON.stringify({ rt: '1//alter-google-schluessel', name: 'Erika' })); } });
  await p.goto(`${ORIGIN}/index.html`); await ready(p);
  ok((await p.textContent('#cloudBtn')).trim() === 'Backup', 'ohne Supabase heißt der Knopf „Backup“');
  ok(await p.locator('#tab-gruppen').isHidden(), 'ohne Supabase kein Reiter „Gruppen“');
  await p.click('#cloudBtn'); await menuOpen(p);
  ok(await p.locator('#exp').isVisible() && await p.locator('#imp').isVisible() && await p.locator('#cloudIn').isHidden(), 'Menü bietet nur Backup und Wiederherstellen');
  ok(await toast(p, 'Google-Sicherung gibt es nicht mehr'), 'frühere Google-Nutzer bekommen einmal einen Hinweis');
  ok(await p.evaluate(() => localStorage.getItem('anprobe-cloud')) === null, 'und der alte Google-Schlüssel ist gelöscht');
  await p.goto(`${ORIGIN}/index.html#gruppen`); await ready(p);
  ok(await p.evaluate(() => document.documentElement.dataset.view) === 'schrank', '#gruppen führt ohne Einrichtung zum Schrank');
  await ctx.close();

  console.log('--- Gerät A: Konto anlegen mit Bestätigungsmail');
  const ctxA = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const A = await setup(ctxA); const a = A.p;
  await a.goto(`${ORIGIN}/index.html`); await ready(a);
  ok(await a.locator('#tab-gruppen').isVisible(), 'mit Supabase gibt es den Reiter „Gruppen“');
  await addItem(a, { trigger: '#addBtn', name: 'Shirt', cat: 'Oberteil', price: '20' });
  await addItem(a, { trigger: '#addBtn', name: 'Hose', cat: 'Hose/Rock' });
  ok((await a.textContent('#cloudBtn')).trim() === 'Anmelden', 'Knopf oben rechts heißt „Anmelden“');
  await openLogin(a);
  ok(await a.locator('#authMail').isVisible() && await a.locator('#authPass').isVisible() && await a.locator('#authName').isHidden(), 'Anmelden fragt nach E-Mail und Passwort');
  ok(await a.evaluate(() => document.activeElement.id) === 'authMail', 'der Fokus steht im E-Mail-Feld');
  await a.click('#authToUp');
  ok(await a.locator('#authName').isVisible() && (await a.textContent('#authOk')) === 'Konto anlegen', 'Umschalten auf „Konto anlegen“ zeigt das Namensfeld');
  await a.fill('#authName', 'Erika'); await a.fill('#authMail', 'kein-mail'); await a.fill('#authPass', 'geheim-123'); await a.click('#authOk');
  ok(/gültige E-Mail/.test(await a.textContent('#authMsg')), 'ungültige Adresse wird vor dem Senden bemerkt');
  await a.fill('#authMail', 'erika@example.org'); await a.fill('#authPass', 'kurz'); await a.click('#authOk');
  ok(/mindestens 8/.test(await a.textContent('#authMsg')), 'zu kurzes Passwort wird erklärt');
  ok(!fake.calls.some(c => c.includes('/signup')), 'bis hierhin ging nichts an Supabase');
  await a.fill('#authPass', 'geheim-123'); await a.click('#authOk');
  ok(await wait(() => a.textContent('#authMsg').then(t => /Mail an erika@example.org/.test(t))), 'nach dem Registrieren: Hinweis auf die Bestätigungsmail');
  ok(fake.mails.at(-1)?.redirect === `${ORIGIN}/index.html`, 'die Mail führt zurück in die App (' + fake.mails.at(-1)?.redirect + ')');
  await a.click('#authClose');
  ok(!(await a.evaluate(() => localStorage.getItem('anprobe-account'))), 'vor der Bestätigung ist niemand angemeldet');

  await a.goto('about:blank'); await a.goto(`${ORIGIN}/index.html` + fake.link('erika@example.org', 'signup')); await ready(a);   // die Mail öffnet die App neu
  ok(await toast(a, 'E-Mail bestätigt'), 'Link aus der Mail meldet an');
  ok(!/access_token/.test(a.url()), 'die Schlüssel sind sofort aus der Adresszeile verschwunden');
  ok(await wait(() => remoteNames('erika@example.org') === 'Hose,Shirt'), 'der Schrank liegt danach im Konto: ' + remoteNames('erika@example.org'));
  const stored = await a.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  ok((await a.evaluate(() => JSON.parse(localStorage.getItem('anprobe-account')).rt)).startsWith('rt') && !/eyJhbGci/.test(stored), 'gespeichert ist nur der Auffrisch-Schlüssel, kein Zugriffstoken');
  ok(await a.evaluate(() => document.getElementById('cloudBtn').hasAttribute('data-on')) && (await a.textContent('#cloudInit')) === 'E', 'Knopf zeigt den Anfangsbuchstaben');
  await a.click('#cloudBtn'); await menuOpen(a);
  ok(await a.textContent('#cloudName') === 'Erika' && await a.textContent('#cloudMail') === 'erika@example.org', 'Menü nennt Name und Adresse');
  ok(await a.locator('#cloudOut').isVisible() && await a.locator('#cloudDel').isVisible() && await a.locator('#cloudIn').isHidden(), 'angemeldet: Abmelden und Konto löschen');
  await a.keyboard.press('Escape');

  console.log('--- Änderung wird automatisch gesichert');
  await addItem(a, { trigger: '#addBtn', name: 'Mantel', cat: 'Jacke' });
  ok(await wait(() => remoteNames('erika@example.org') === 'Hose,Mantel,Shirt', 30000), 'neues Teil landet von selbst im Konto');

  console.log('--- Gerät B: anmelden, falsches Passwort, dann alles bekommen');
  const ctxB = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const B = await setup(ctxB); const b = B.p;
  await b.goto(`${ORIGIN}/index.html`); await ready(b);
  await signIn(b, 'erika@example.org', 'falsch-falsch');
  ok(await wait(() => b.textContent('#authMsg').then(t => /Passwort stimmen nicht/.test(t))), 'falsches Passwort wird verständlich gemeldet');
  await b.fill('#authPass', 'geheim-123'); await b.press('#authPass', 'Enter');
  ok(await wait(() => cards(b).then(n => n === 3)), 'Gerät B holt drei Teile aus dem Konto');
  ok(await wait(() => b.evaluate(() => !document.getElementById('authDlg').open)), 'der Dialog schließt nach dem Anmelden');

  console.log('--- Konflikt: beide ändern');
  A.block.on = true;
  await addItem(a, { trigger: '#addBtn', name: 'Schal', cat: 'Accessoire' });
  await addItem(b, { trigger: '#addBtn', name: 'Mütze', cat: 'Accessoire' });
  ok(await wait(() => (remoteNames('erika@example.org') || '').includes('Mütze'), 30000), 'B sichert zuerst');
  A.block.on = false;
  ok(await wait(() => a.evaluate(() => document.getElementById('cloudConflict').open), 45000), 'A fragt nach, weil beide Seiten Änderungen haben');
  ok(/Konto/.test(await a.textContent('#cloudConflict')) && !/Google/.test(await a.textContent('#cloudConflict')), 'die Frage spricht vom Konto');
  await a.click('#ccMerge');
  ok(await wait(() => remoteNames('erika@example.org') === 'Hose,Mantel,Mütze,Schal,Shirt'), 'zusammengeführt: nichts ging verloren');

  console.log('--- Passwort vergessen');
  const ctxC = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const C = await setup(ctxC); const c = C.p;
  await c.goto(`${ORIGIN}/index.html`); await ready(c);
  const bar = await c.evaluate(() => { const t = [...document.querySelectorAll('#tabs .tab')].filter(x => x.checkVisibility()).map(x => x.getBoundingClientRect()); return { n: t.length, fit: t.every(r => r.left >= 0 && r.right <= innerWidth && r.width >= 60), scroll: document.documentElement.scrollWidth > innerWidth }; });
  ok(bar.n === 4 && bar.fit && !bar.scroll, 'am Smartphone passen vier Reiter in die Leiste ' + JSON.stringify(bar));
  await openLogin(c); await c.click('#authToForgot');
  ok(await c.locator('#authPass').isHidden() && (await c.textContent('#authOk')) === 'Link senden', '„Passwort vergessen“ fragt nur nach der Adresse');
  await c.fill('#authMail', 'erika@example.org'); await c.click('#authOk');
  ok(await wait(() => c.textContent('#authMsg').then(t => /Link unterwegs/.test(t))) && fake.mails.at(-1).type === 'recovery', 'Link wird angefordert');
  await c.click('#authClose');
  await c.goto('about:blank'); await c.goto(`${ORIGIN}/index.html` + fake.link('erika@example.org', 'recovery')); await ready(c);
  ok(await wait(() => c.evaluate(() => document.getElementById('authDlg').open)) && (await c.textContent('#authTitle')) === 'Neues Passwort', 'Link aus der Mail öffnet „Neues Passwort“');
  await c.fill('#authPass', 'ganz-neu-456'); await c.click('#authOk');
  ok(await toast(c, 'Neues Passwort gespeichert') && fake.users.get('erika@example.org').password === 'ganz-neu-456', 'neues Passwort ist gespeichert');
  await ctxC.close();

  console.log('--- Abgelaufene Anmeldung');
  fake.refreshFails = true;
  await b.evaluate(() => { const a = JSON.parse(localStorage.getItem('anprobe-account')); a.rt = 'rt-weg'; localStorage.setItem('anprobe-account', JSON.stringify(a)); });
  await b.reload(); await ready(b);
  ok(await toast(b, 'Anmeldung ist abgelaufen'), 'abgelaufene Anmeldung wird gemeldet, mit Knopf zum Anmelden');
  ok(await wait(() => b.evaluate(() => localStorage.getItem('anprobe-account') === null)), 'und der Schlüssel ist gelöscht');
  fake.refreshFails = false;

  console.log('--- Abmelden');
  await a.click('#cloudBtn'); await menuOpen(a); await a.click('#cloudOut');
  await a.waitForFunction(() => document.getElementById('uiDlg').open); await a.click('#uiOk');
  ok(await wait(() => a.evaluate(() => localStorage.getItem('anprobe-account') === null)), 'Abmelden löscht den Schlüssel');
  ok(await cards(a) === 5 && remoteNames('erika@example.org').split(',').length === 5, 'Daten hier und im Konto bleiben erhalten');
  ok((await a.textContent('#cloudBtn')).trim() === 'Anmelden', 'danach heißt der Knopf wieder „Anmelden“');

  console.log('--- Konto löschen');
  await signIn(a, 'erika@example.org', 'ganz-neu-456');
  await wait(() => a.evaluate(() => !!localStorage.getItem('anprobe-account')));
  await a.click('#cloudBtn'); await menuOpen(a); await a.click('#cloudDel');
  await a.waitForFunction(() => document.getElementById('uiDlg').open);
  ok(/nicht rückgängig/.test(await a.textContent('#uiText')), 'Rückfrage warnt deutlich');
  await a.click('#uiOk');
  ok(await wait(() => fake.deleted === 1), 'das Konto wird gelöscht');
  ok(backup('erika@example.org') === null && ![...fake.files.keys()].some(k => k.startsWith('backups/')), 'die Sicherung ist mit gelöscht');
  ok(await a.evaluate(() => localStorage.getItem('anprobe-account') === null) && await cards(a) === 5, 'hier ist man abgemeldet, der Schrank bleibt');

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
