// @ts-nocheck
import './guard.js';   // zuerst: prüft, ob Seite und Module zusammenpassen
import { $ } from './core.js';
import { load, setReady } from './storage.js';
import { loadThumbs } from './thumbs.js';
import { renderAll } from './render.js';
import './dialog.js';
import './addsheet.js';
import './wardrobe.js';
import './board.js';
import './rotation.js';
import './gestures.js';
import './exchange.js';
import './share.js';
import './outfits.js';
import './fitter.js';
import './ui.js';
import './haptics.js';
import './theme.js';
import './update.js';
import './feedbackdlg.js';
import './calendar.js';
import './nav.js';
import './sugpage.js';
import './statspage.js';
import './profile.js';
import './dummy.js';
import { startCare } from './pwa.js';
import { startHistory } from './history.js';
import { startCloud } from './cloud.js';
import { startGroups } from './groups.js';

load().then(async ok => {
  setReady(ok);
  if (ok) await loadThumbs();   // erst dann zeichnen, damit die Karten gleich die kleinen Bilder bekommen
  if (!ok) $('saveState').textContent = 'Speicher nicht lesbar – Änderungen werden nicht gesichert. Seite neu laden.';
  renderAll();
  startHistory();
  startCare();
  startCloud();
  startGroups();
  document.documentElement.dataset.ready = '1'; // Signal für Tests und die Fallback-Meldung
});
