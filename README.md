<div align="center">

# Outfit-Planner

**Der Outfit-Planner für das Web.** Sammle Kleidungsstücke aus Screenshots und Bildern, kombiniere sie zu Outfits und behalte Preise und Angebote im Blick.

[**Live-Demo**](https://chriswittenbecher.github.io/Outfit-Planner/) · [Funktionen](#funktionen) · [Schnellstart](#schnellstart) · [Datenschutz](#datenschutz-und-sicherheit) · [Entwicklung](#entwicklung)

</div>

---

## Überblick

Der Outfit-Planner ist eine statische Web-App ohne Build-Schritt und ohne Tracking. Sie läuft auf dem Smartphone genauso wie am Desktop und speichert alle Daten im Browser des Geräts. Ein Konto ist freiwillig: Damit ist der Schrank auf allen Geräten aktuell, und in Gruppen lassen sich Outfits teilen, bewerten und kommentieren.

Der typische Ablauf:

1. **Hinzufügen:** Über **„+ Kleidungsstück hinzufügen“** öffnet sich ein Blatt mit den Wegen **Fotos wählen**, **Kamera** (am Handy) und **Link einfügen** (wenn der Hilfsdienst eingerichtet ist). Ein einzelnes Foto führt in den Dialog, in dem du Name, Kategorie, Preis und optional den Link zum Angebot ergänzt.
2. **Freistellen:** Der Hintergrund wird automatisch entfernt, das Bild auf das Teil zugeschnitten.
3. **Kombinieren:** Teile auf dem Anprobe-Board verschieben, skalieren, drehen und stapeln.
4. **Vergleichen:** Preise, Gesamtsumme und der Link zum Angebot stehen direkt am Outfit.

## Funktionen

| Bereich | Beschreibung |
|---|---|
| **Bild und Screenshot** | Per Dateiauswahl, Drag & Drop oder Einfügen aus der Zwischenablage. Preis und **Link zum Shop** werden immer am Teil gespeichert (fehlt „https://“, wird es ergänzt). Aktionen pro Teil (Bearbeiten, Angebot öffnen, Löschen) liegen am Smartphone im Drei-Punkte-Menü. |
| **Automatisches Freistellen** | Flood-Fill-Freistellung mit Toleranzregler. Ausschnitt per Ziehen anpassbar. |
| **Outfit-Fitter** | Teile ordnen sich beim Auflegen **direkt passend zueinander** an, ohne dass du Größe und Lage anpassen musst: Die App misst an den freigestellten Bildern, wie breit der Saum des Oberteils und der Bund der Hose sind, und skaliert die Hose so, dass beides zusammenpasst. Die Schuhe richten sich nach dem Hosensaum, die Jacke ist etwas weiter als das Oberteil, Accessoires stehen daneben. Das Ganze wird auf das Board gestreckt. Verstellst du etwas von Hand, bleibt dein Layout (auch nach dem Neuladen); **„Passend anordnen“** stellt die Passform jederzeit wieder her. Bei Bildern ohne Freistellung nimmt die App übliche Proportionen an. |
| **Anprobe-Board** | **Doppeltipp** (am Smartphone) oder Doppelklick (Maus) nimmt ein Teil vom Board, ebenso die Entf-Taste; ein Hinweis mit „Rückgängig“ holt es zurück. Verschieben, Skalieren und **Drehen aller Teile**: am Smartphone mit **zwei Fingern** (Spreizen = Größe, Verdrehen = Drehung), am Desktop per Mausrad, Griff, Regler und Tastatur. Ebenen per Schaltfläche oder Liste. |
| **Wunschliste und Preisverlauf** | Jedes Teil ist entweder „Besitze ich“ oder „Wunschliste“ (filterbar, mit Marke an der Karte, „Als gekauft markieren“ per Klick). Im Outfit zeigt die Summe zusätzlich, was **noch zu kaufen** ist. Jede Preisänderung wird mit Datum im **Preisverlauf** festgehalten; die Karte zeigt die letzte Änderung als ↓ oder ↑ in Prozent. Der Preis wird von Hand eingetragen (siehe Roadmap). |
| **Suche, Tags und Farbe** | Das Suchfeld im Kleiderschrank findet nach Name, Kategorie, Farbe, Tag, Status und Shop (alle Wörter müssen passen; Groß- und Kleinschreibung, ß und Akzente sind egal). **Tags** (z. B. „Büro, Sommer“) legst du beim Bearbeiten an und filterst sie über Chips unter den Kategorien. Die **Farbe** erkennt die App beim Hinzufügen aus dem Bild, ganz auf deinem Gerät, und du kannst sie ändern. |
| **Mehrere Bilder auf einmal** | Bei „Fotos wählen“ (oder per Ablegen im Dialog) mehrere Bilder wählen, bis zu 30. Eine **Warteschlange** zeigt für jedes Foto den Zustand (Wartet, Wird verarbeitet, Fertig, Fehler) mit Fortschrittsbalken; verarbeitet wird nacheinander, jedes Foto freigestellt, die Farbe erkannt. Schon während der Verarbeitung kannst du **Namen und Kategorie je Foto** ändern (Vorschlag aus dem Dateinamen, Kategorie folgt dem Filter), für alle gemeinsam Kategorie und Status (Besitze ich / Wunschliste) setzen und Fotos entfernen. **Erst „Hinzufügen“ schreibt in den Schrank**, in einem einzigen Rückgängig-Schritt; vorher ist nichts verändert, Abbrechen, Esc und Zurück verwerfen alles. Wechselt eine Kategorie zu oder von „Schuhe“, wird das Foto passend neu verarbeitet. Defekte oder zu große Dateien erscheinen als Fehlerzeile und stören die anderen nicht. |
| **Tragen-Protokoll und Kalender** | „Heute getragen“ an jedem gespeicherten Outfit, oder im **Kalender** (Gespeichert → „Kalender“, am Smartphone im Menü „⋯“) für beliebige Tage bis heute. Künftige Tage lassen sich mit einem gespeicherten Outfit **planen**. Die Karten zeigen, wie oft ein Teil getragen wurde und was ein Tragen **kostet** (Preis geteilt durch Tragetage). Der Reiter **Auswertung** („Was trägst du wirklich?“) zeigt für 90 Tage, ein Jahr oder alles: wie viele Teile du getragen hast, was ein Tragen im Schnitt kostet, deine meistgetragene Farbe und die am häufigsten getragenen Teile. Daneben steht „Aussortieren?“ mit den Teilen, die seit 90 Tagen nicht dabei waren. Wunschlisten-Teile zählen nicht; ein Outfit zählt pro Tag nur einmal. Alles ist Teil von Backup und Rückgängig. |
| **Link einfügen, alles füllt sich** | Ein in das Feld „Produktlink“ eingefügter Link lädt sofort, am PC auch über „Laden“ oder Enter: Name, Preis, Währung, Farbe, Kategorie, Marke (als Tag) und Bild werden ausgefüllt, das Bild wird freigestellt. Passt das Bild nicht (etwa weil eine Person darauf zu sehen ist), zeigt ein Streifen alle weiteren Produktbilder des Shops zur Auswahl. Dahinter steckt ein kleiner eigener Cloudflare Worker (`worker/anprobe-worker.js`, Einrichtung in `worker/ANLEITUNG.md`), der nur die Produktdaten der Seite liest, nichts speichert und nur der eigenen App antwortet. Sperrt ein Shop automatische Abrufe, bleibt der Screenshot. |
| **Vorschläge: „Heute für dich“** | Der Reiter **Vorschläge** (am PC oben neben dem Namen, am Smartphone in der Leiste unten) schlägt drei Outfits aus deinem Schrank vor, mit Titel und Gründen. Du wählst das Wetter (Kalt, Mild, Warm, Regen); bei Kälte und Regen gehört eine Jacke dazu, bei Wärme nicht. Die Auswahl folgt einfachen, nachvollziehbaren Regeln: Farben (ruhige Töne und höchstens ein Akzent), Tags, die du selbst vergibst („Winter“, „Sommer“, „Übergang“, „Regen“, „wasserdicht“), und was lange nicht getragen wurde. Jeder Vorschlag sagt, warum er gewählt wurde. „Anprobieren“ legt ihn aufs Board und ordnet die Teile passend an, das Lesezeichen speichert ihn direkt als Outfit; „Neue Vorschläge“ nutzt andere Teile als zuvor. Wunschlisten-Teile kommen nur vor, wenn du „Nur Teile, die ich besitze“ ausschaltest. Der **Anlass** (Büro, Alltag, Abend, Sport, Reise) arbeitet mit Tags, die du vergibst; „Sport“-Teile erscheinen nur beim Anlass Sport. „Selten Getragenes bevorzugen“ lässt sich ausschalten. Das Wetter wählst du selbst **oder** schaltest „Wetter von heute verwenden“ ein (standardmäßig aus): Dann fragt dein Gerät nach dem Standort, die App rundet ihn auf etwa 10 km und holt Temperatur und Wetterlage von [Open-Meteo.com](https://open-meteo.com/) (Daten unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Der Standort wird nicht gespeichert; gemerkt wird nur der Schalter. Ohne Erlaubnis, ohne Netz oder bei einer unbrauchbaren Antwort bleibt die Wahl von Hand. Sonst gibt es keine KI-Dienste. |
| **Stiltyp nach Kibbe** | Auf der Seite **Vorschläge** unter „Stiltyp (Kibbe)“ (am Smartphone auch im Menü „⋯“ → „Stiltyp und Maße“): Ein Fragebogen mit 15 Fragen zu Größe, Knochenbau, Körper und Gesicht ordnet dich einem der 13 Kibbe-Typen zu (Dramatic bis Romantic). Wer seinen Typ kennt, wählt ihn direkt. Das Ergebnis nennt, was dir steht und was eher nicht. Die Vorschläge planen danach: Teile, deren **Tags oder Namen** zu den Linien deines Typs passen (z. B. „tailliert“, „fließend“, „oversized“, „Blazer“, „cropped“), werden bevorzugt, unpassende zurückgestellt, und der Vorschlag sagt, warum. Teile ohne solche Wörter zählen neutral. Abschaltbar; gespeichert nur auf dem Gerät. |
| **Figur auf dem Board** | **„Figur: An“** am Board blendet eine Schneiderpuppe nach deinen Maßen ein (Größe, Schulterbreite, Brust-, Taillen- und Hüftumfang, Innenbeinlänge; fehlende Werte nimmt die App aus typischen Maßen deines Stiltyps) und zieht die Teile an: Oberteil und Jacke an die Schultern, die Hose an die Taille und bei langen Hosen bis zum Knöchel, Schuhe an die Füße, Accessoires daneben. Freigestellte Bilder werden dafür in waagerechten Streifen gestaucht oder gedehnt, damit sie Taille und Hüfte folgen (sanft geglättet und begrenzt, damit nichts unnatürlich wirkt). Aus einem flachen Foto entsteht so eine gute 2D-Annäherung, keine echte 3D-Passform. Die verzogenen Bilder entstehen nur auf dem Gerät und nur für die Anzeige; im Schrank bleibt das Original. „Als Bild laden“, „Teilen“ und das Teilen in Gruppen zeigen das Outfit mit Figur. |
| **Packliste** | Auf derselben Seite (Knopf „Packliste“): Für 1 bis 30 Tage und das gewählte Wetter stellt die App eine Kapselgarderobe aus deinem Schrank zusammen: wenige Teile, die sich gut kombinieren lassen (Basisteile zuerst, möglichst neutral, höchstens zwei Farbakzente). Du siehst, wie viele Outfits sich daraus ergeben und woran es fehlt, kannst die Teile abhaken und die Liste als Text kopieren. |
| **Verkaufstext** | Auf der Seite Auswertung hat jedes Teil unter „Aussortieren?“ zwei Knöpfe: **Behalten** (die App fragt erst nach 90 Tagen wieder; rückgängig möglich) und **Aussortieren**, das zwischen Verkaufstext, Löschen (rückgängig möglich) und Abbrechen fragt. Neu angelegte Teile gelten 30 Tage lang noch nicht als Schrankhüter. Die App entwirft eine Anzeige (Zustand, Größe, Versand wählbar) mit einem Preisvorschlag aus dem Kaufpreis (Neu 70 %, Sehr gut 55 %, Gut 45 %, Gebraucht 30 %). Der Text enthält nur, was die App sicher weiß; er behauptet nichts zum Tragen. Du kannst ihn vor dem Kopieren ändern. |
| **Schuhe** | Ist nur ein Schuh zu sehen, wird der zweite gespiegelt ergänzt. |
| **Outfits** | Speichern, laden, als PNG-Datei speichern und **als Bild teilen**. Preissumme pro Outfit. Der Knopf „Teilen“ am Board und an jedem gespeicherten Outfit zeichnet das Bild auf dem Gerät (800 × 1200 Pixel, mit der gewählten Bühne) und reicht es an das Teilen-Menü des Systems weiter (Nachrichten, Mail, Dateien …). Es gibt keinen Server und keine öffentlichen Links. Wo das Gerät keine Dateien teilen kann (etwa viele Desktop-Browser), wird das Bild als Datei gespeichert, mit einem Hinweis. Wer das Menü schließt, bekommt keine Fehlermeldung. |
| **Dunkelmodus** | Hell, Dunkel oder **Automatisch** (folgt dem System), umschaltbar oben rechts und gespeichert. Kachel und Board bleiben eine helle **Bühne**, damit dunkle Kleidungsstücke sichtbar bleiben; die Bühne des Boards lässt sich auf Hell, Mittel oder Dunkel stellen und wird auch im PNG-Export verwendet. Kontraste sind per Test abgesichert (Text mindestens 4,5:1, Feldränder mindestens 3:1). |
| **Rückgängig und Wiederholen** | Bis zu 50 Schritte für Kleiderschrank, Board und Outfits (Strg/Cmd + Z, Strg/Cmd + Umschalt + Z oder die Pfeile oben). Löschen und Backup-Einlesen fragen nicht mehr nach, sondern bieten stattdessen **„Rückgängig“** an. |
| **Backup** | Gesamten Bestand als JSON sichern und wiederherstellen, über das Konto-Menü oben rechts (Knopf „Anmelden“ bzw. dein Profilbild). Das Format bleibt über alle Versionen lesbar; Vorschaubilder gehören nicht hinein, sie entstehen beim Einlesen neu. |
| **Schnelle Karten** | Der Kleiderschrank zeigt kleine Vorschaubilder (längste Seite 480 Pixel) statt der vollen Bilder. Sie entstehen nach und nach im Hintergrund, bleiben gespeichert und werden ersetzt, wenn sich das Bild ändert. Board und PNG-Export nutzen weiter das volle Bild. Gespeichert wird jedes Teil einzeln: Wer ein Teil umbenennt, schreibt nicht mehr den ganzen Schrank neu. |
| **Mobil optimiert** | Bedienung mit dem Daumen: Schwebender „+“-Button, Dialoge als Bottom-Sheet, große Touch-Ziele, Unterstützung für Notch und Home-Indikator. Bewegung wird bei „Bewegung reduzieren“ des Systems abgeschaltet. Die Zurück-Taste und -Geste schließt zuerst den offenen Dialog. |
| **Konto und Sicherung** | Optional (wenn [Supabase eingerichtet](supabase/ANLEITUNG.md) ist): Oben rechts **Anmelden** oder **Konto anlegen** mit E-Mail und Passwort, mit Bestätigungsmail und „Passwort vergessen“. Angemeldet zeigt der Knopf deinen Anfangsbuchstaben; das Menü nennt Name, Adresse und Sicherungsstand und bietet Backup, Wiederherstellen, Abmelden und **Konto löschen**. Dein ganzer Schrank liegt dann als eine Datei im privaten Speicher deines Kontos (nur du kommst daran) und ist auf jedem angemeldeten Gerät aktuell: Änderungen gehen nach etwa einer Sekunde hinaus, Änderungen von anderen Geräten holt die App von selbst. Bei Unterschieden fragt die App: zusammenführen, Stand aus dem Konto übernehmen oder diesen behalten. Die frühere Google-Sicherung gibt es seit 2.2 nicht mehr; wer angemeldet war, bekommt beim Update einen Hinweis, die Daten auf dem Gerät bleiben. |
| **Gruppen** | Reiter **Gruppen** (mit Konto): Gruppe anlegen und andere mit dem achtstelligen **Einladungscode** einladen. „Outfit teilen“ schickt ein gespeichertes Outfit oder das aktuelle Board als Bild (wie beim Teilen-Knopf gezeichnet) mit Titel, Beschreibung und **Teileliste** (Name, Kategorie, Farbe, Preis, Shop-Link; keine Fotos der einzelnen Teile) in die Gruppe. Mitglieder vergeben **1 bis 5 Sterne** (Durchschnitt und Anzahl stehen am Beitrag) und schreiben **Kommentare**. Wer die Gruppe angelegt hat, erzeugt neue Codes, entfernt Mitglieder, löscht fremde Beiträge und Kommentare oder die ganze Gruppe; alle anderen können austreten. Sichtbar ist alles nur für Mitglieder (Zugriffsregeln in `supabase/schema.sql`). |
| **Haptisches Feedback** | Auf Handy und Tablet: leichtes Tippen bei Bedienelementen und Auswahl, Muster bei Speichern (Erfolg), Löschen (Warnung) und Fehlern. Android über die Vibration API, iPhone (Safari ab 17.4) über einen unsichtbaren Schalter. Ein- und ausschaltbar unter „Mehr“, am Desktop nicht vorhanden. |
| **Offline und installierbar (PWA)** | Läuft nach dem ersten Laden auch ohne Netz. Auf dem iPhone über Teilen → „Zum Home-Bildschirm“ als eigene App, dann räumt Safari die Daten nicht mehr nach Tagen ab. Die Fußzeile zeigt, wann das letzte Backup war, und nach 30 Tagen erinnert ein Hinweis. Das Teilen-Ziel („An Outfit-Planner senden“) gibt es auf dem iPhone nicht. |
| **Rückmeldung** | Am Ende der Seite steht „Fehler gefunden oder eine Idee?“ mit dem Knopf „Rückmeldung geben“. Der Dialog fragt nach Art (Fehler oder Wunsch), Titel und Beschreibung. „Auf GitHub öffnen“ öffnet in einem neuen Tab die Seite „Neues Issue“ dieses Projekts, mit Titel, Text und passendem Label schon ausgefüllt; abgeschickt wird dort mit dem eigenen GitHub-Konto. Auf Wunsch hängt die App Version, Anzeigeart, Fenstergröße und Gerät an (Häkchen abwählbar). „Text kopieren“ legt den Text in die Zwischenablage, falls er für GitHub zu lang ist oder du ihn anderswo schicken willst. Bis zum Klick verlässt nichts die App. Issues sind öffentlich: keine privaten Daten oder Fotos eintragen (der Dialog weist darauf hin). |
| **Barrierefrei** | Tastaturbedienung, sinnvolle ARIA-Rollen und Live-Meldungen, sichtbarer Fokus. |

## Schnellstart

### Online nutzen (GitHub Pages)

Die App liegt im Repository-Hauptverzeichnis und läuft direkt auf GitHub Pages:

1. Repository öffnen → **Settings → Pages**
2. **Source:** *Deploy from a branch*, Branch `main`, Ordner `/ (root)`
3. Nach ein bis zwei Minuten erreichbar unter `https://<name>.github.io/<repository>/`

Zeigt die Seite noch eine alte Version, hilft ein harter Reload (`Strg/Cmd + Shift + R`).

**Version prüfen und aktualisieren:** Unten auf der Seite steht die Versionsnummer, daneben **„Nach Update suchen“**. Die App vergleicht sich außerdem selbst mit `version.json` und bietet ein Update an, wenn sie veraltet ist. „Aktualisieren“ lädt alle Dateien am Zwischenspeicher vorbei neu. Das ist besonders am iPhone nützlich, wo geöffnete Tabs und Startbildschirm-Apps tagelang alte Dateien behalten. Eine ältere Version ohne diese Anzeige muss einmal von Hand erneuert werden: Tab schließen und die Adresse neu öffnen, oder unter *Einstellungen → Safari → Verlauf und Websitedaten löschen*.

**Selbstheilung bei Mischstand:** Stammt die Startseite aus einer alten und ein Modul aus einer neuen Version (das kann nach einem unterbrochenen Update passieren), erkennt `js/guard.js` das beim Start: Die Versionsnummer im `<meta name="app-version">` der Seite wird mit `VERSION` aus `js/version.js` verglichen. Bei Abweichung lädt die App `index.html` am Zwischenspeicher vorbei neu und startet einmal neu, höchstens einmal pro Minute, damit es keine Schleife gibt. Die Daten bleiben dabei unberührt.

**Update von älteren Versionen:** Der Test `tests/e2e/upgrade.mjs` holt echte alte Versionen (1.15.15, 1.19.0 und 1.20.0) aus dem Git-Verlauf, lässt sie im selben Browserprofil mit einem Bestand im alten Format und einer (nachgestellten) Google-Sicherung laufen und aktualisiert dann auf den aktuellen Stand, einmal über den Knopf „Aktualisieren“ und einmal durch normales Neuladen. Geprüft wird, dass nichts verloren geht, alle Seiten mit den alten Daten richtig rechnen, jede Seite offline startet, eine alte Google-Anmeldung sauber aufgelöst wird (Hinweis, keine Anfragen mehr an Google) und ein altes Backup lesbar bleibt. Die Ausgangsversionen kommen aus dem Verlauf, deshalb checkt die CI mit `fetch-depth: 0` aus.

**Notbremse beim Start:** Direkt nach einem Update liefert die Safari-Engine beim Neuladen manchmal noch einzelne alte Module aus ihrem Arbeitsspeicher zur neuen Seite; eine alte `main.js` kennt `guard.js` nicht, die App startet dann nicht, bis man ein zweites Mal lädt. Das kleine klassische Skript `js/recover.js` läuft vor den Modulen und lädt die Seite in diesem Fall von selbst neu (bei einem Skriptfehler vor dem Start, oder wenn die App 10 Sekunden nach dem Laden noch nicht bereit ist), höchstens zweimal pro Minute und pro Tab. Der Test `tests/e2e/recover.mjs` prüft das samt Schutz vor Schleifen.

Bei jeder Veröffentlichung die Version gemeinsam hochzählen in `package.json`, `package-lock.json`, `version.json`, `sw.js` (erste Zeile), `js/version.js` und im `<meta name="app-version">` in `index.html` (der Unit-Test `version.test.mjs` prüft das). Neue Module gehören in `index.html` als `modulepreload` **hinter** die bisherigen, direkt vor `guard.js`; die Reihenfolge ist dort erklärt und wird beim Aktualisieren der alten App-Versionen gebraucht (sie laden nur die ersten `REFRESH_MAX` = 120 Dateien neu).

### Ohne Hosting ausprobieren

Die App besteht nur aus statischen Dateien und braucht keinen eigenen Server. Für einen schnellen lokalen Test genügt jeder Datei-Server im Projektordner, zum Beispiel `npx serve` oder `python3 -m http.server 8000`. Die Seite bitte über `http://localhost` öffnen und nicht per Doppelklick auf `index.html`, weil Browser ES-Module bei `file://` blockieren.

## Projektstruktur

```
.
├── index.html              Seitengerüst und Content-Security-Policy
├── version.json            Versionsnummer für den Update-Hinweis
├── manifest.webmanifest    Name, Symbole und Farben für die Installation als App
├── sw.js                   Service Worker: Offline-Speicher pro Version (Versionsnummer wie in version.json)
├── SECURITY.md             Sicherheitskonzept, Meldeweg, Einstellungen auf GitHub
├── package-lock.json       festgelegte Versionen der Entwicklungswerkzeuge (mit Prüfsummen)
├── css/
│   └── styles.css          Styles in Cascade Layers, alle Farben als Design-Tokens
├── js/
│   ├── main.js             Einstieg: lädt die Module, startet die App
│   ├── core.js             gemeinsamer Zustand, Konstanten, Helfer
│   ├── storage.js          Speicher (IndexedDB): Teile einzeln, Umstellung vom alten Format, Fehlermeldungen
│   ├── model.js            Speicherformat 2: Änderungsliste, Zerlegen und Zusammensetzen (reine Logik)
│   ├── thumbs.js           Vorschaubilder im Hintergrund erzeugen und speichern
│   ├── shopdata.js         Daten aus dem Hilfsdienst prüfen, Kategorie und Farbe erkennen (reine Logik)
│   ├── config.js           Adressen von Hilfsdienst und Supabase (leer = Funktion aus)
│   ├── linkfetch.js        Produktdaten und Bild über den Hilfsdienst holen
│   ├── stylist.js          Regel-Stylist: Outfit-Vorschläge nach Wetter, Farben, Tags (reine Logik)
│   ├── packing.js          Packliste / Kapselgarderobe (reine Logik)
│   ├── sale.js             Verkaufstext und Preisvorschlag (reine Logik)
│   ├── nav.js              Reiter: Bereich wechseln, Adresse (#vorschlaege), Verlauf, Tastatur
│   ├── views.js            Bereiche, Adressen und Pfeiltasten (reine Logik)
│   ├── sugpage.js          Seite „Vorschläge“ (Karten, Packliste)
│   ├── suggestcard.js      Titel der Vorschlagskarten, Tagesstartwert (reine Logik)
│   ├── weather.js          Wetterabfrage bauen, Antwort streng prüfen, auf Stufen abbilden (reine Logik)
│   ├── wx.js               Standort und Abruf bei Open-Meteo (nur mit Zustimmung, gerundet, ohne Speicherung)
│   ├── sell.js             Dialog „Verkaufstext“
│   ├── clip.js             Text in die Zwischenablage kopieren
│   ├── image.js            Bildverarbeitung: Freistellen, Zuschnitt, Schuhpaare
│   ├── dialog.js           Dialog „Teil hinzufügen / bearbeiten“
│   ├── addsheet.js         Blatt „Teil hinzufügen“ (Fotos, Kamera, Link) und Verteilung der gewählten Dateien
│   ├── wardrobe.js         Kleiderschrank: Filter, Karten, Drei-Punkte-Menü
│   ├── board.js            Board: auflegen, verschieben, skalieren, Ebenen
│   ├── rotation.js         Drehen und Positionieren (Griff, Regler)
│   ├── gestures.js         Zwei-Finger-Geste (Touch)
│   ├── haptics.js          Haptisches Feedback (Android, iPhone)
│   ├── cloud.js            Konto (Anmelden, Registrieren, Passwort, Konto löschen) und Abgleich des Schranks
│   ├── supa.js             kleiner Supabase-Client ohne Bibliothek (Anmeldung, Datenbank, Dateien)
│   ├── supamodel.js        Prüfen und Übersetzen für Konto und Gruppen (reine Logik, getestet)
│   ├── groups.js           Seite „Gruppen“: Beiträge, Sterne, Kommentare, Mitglieder, Outfit teilen
│   ├── kibbe.js            Kibbe: Fragebogen, Auswertung, 13 Typen, Passung der Teile, Maße (reine Logik, getestet)
│   ├── profile.js          Dialog Körperanalyse und Maße, Abschnitt „Stiltyp“ bei den Vorschlägen
│   ├── body.js             Figur: Körpermodell, Umriss, Plan zum Anziehen und Verziehen (reine Logik, getestet)
│   ├── dummy.js            Figur auf dem Board: zeichnen, Bilder verziehen, Teile anziehen
│   ├── hooks.js            Andockstellen zwischen Board, Anordnen, Teilen und Figur
│   ├── syncmerge.js        Zusammenführen zweier Stände
│   ├── exchange.js         Backup, Wiederherstellen
│   ├── share.js            Outfit als Bild zeichnen, speichern und teilen
│   ├── sharefile.js        Dateiname, Teilen-Unterstützung, Fehlerarten (reine Logik)
│   ├── outfits.js          Preise, Ebenenliste, gespeicherte Outfits
│   ├── render.js           alles neu zeichnen
│   ├── ui.js               eigene Dialoge und Hinweise statt alert, confirm, prompt
│   ├── theme.js            Design (Hell, Dunkel, Automatisch) und Bühne des Boards
│   ├── theme-init.js       setzt das gespeicherte Design vor dem ersten Zeichnen (kein Aufblitzen)
│   ├── history.js          Rückgängig und Wiederholen
│   ├── geometry.js         Drehen und Positionieren (reine Funktionen, getestet)
│   ├── scraper.js          Eingabeprüfung und Bereinigung (getestet)
│   ├── prices.js           Preisverlauf, Preisänderung, Summen (reine Funktionen, getestet)
│   ├── fit.js              Outfit-Fitter: Rechnung der Passform (reine Funktionen, getestet)
│   ├── fitter.js           Outfit-Fitter: Messung am Bild, Anwenden aufs Board, Knopf
│   ├── sheet.js            Dialoge: sanftes Schließen, Antippen daneben, Wisch-Griff am Bottom-Sheet
│   ├── update.js           Versionsanzeige und Update-Hinweis
│   ├── guard.js            Erkennt Mischstand (Seite und Module aus verschiedenen Versionen) und lädt dann einmal neu
│   ├── care.js             Backup-Erinnerung und Installationshinweis (reine Logik)
│   ├── color.js            Farbname aus Pixeln (reine Funktion, getestet)
│   ├── search.js           Suche, Tags, Normalisierung (reine Funktionen, getestet)
│   ├── intake.js           Namensvorschlag aus Dateinamen (reine Funktion, getestet)
│   ├── batch.js            Warteschlange für mehrere Fotos (Verarbeiten, Prüfen, Hinzufügen)
│   ├── queue.js            Zustände, Fortschritt und Texte der Warteschlange (reine Logik)
│   ├── wear.js             Tragen-Protokoll, Kalenderraster, Kosten pro Tragen, Prüfung beim Einlesen (reine Funktionen, getestet)
│   ├── wearlog.js          Eintragen eines Outfits für einen Tag (mit Rückgängig)
│   ├── calendar.js         Dialog Kalender (eintragen, planen)
│   ├── stats.js            Auswertung: Zeiträume, Kennzahlen, Schrankhüter (reine Logik)
│   ├── statspage.js        Seite „Auswertung“ (Kennzahlen, Rangliste, Aussortieren)
│   ├── pwa.js              Service Worker anmelden, Backup-Zeile und Hinweise
│   ├── version.js          Versionsnummer, Prüfung von Versionen, Auswahl der Dateien beim Aktualisieren (getestet)
│   ├── recover.js          Notbremse: startet die App nach einem Update nicht, lädt die Seite von selbst neu
│   ├── feedback.js         Rückmeldung: baut die Adresse für das vorausgefüllte GitHub-Issue (reine Logik, getestet)
│   ├── feedbackdlg.js      Dialog „Fehler oder Anregung“ (Eingaben prüfen, GitHub öffnen, Text kopieren)
│   └── fallback.js         Hinweis, falls die App nicht startet (z. B. per file://)
├── supabase/
│   ├── schema.sql          Tabellen, Zugriffsregeln und Speicher für Konto und Gruppen
│   └── ANLEITUNG.md        Supabase einrichten
├── assets/
│   └── icons/              App-Icons (auch maskierbar und für den iPhone-Home-Bildschirm)
├── tests/
│   ├── unit/               Unit-Tests (node:test), darunter Kontrast- und Token-Prüfung
│   └── e2e/                End-to-End-Tests (Playwright): Hinzufügen/Wunschliste, Dunkelmodus/Rückgängig, Bild- und Shop-Link, Outfit-Fitter, Doppeltipp, Update-Hinweis, Bewegung und Touch-Verhalten, Offline und Installation, Kalender, Suche und Mehrfach-Upload, Update von alten Versionen mit Daten (`upgrade.mjs`), Notbremse beim Start (`recover.mjs`), Rückmeldung (`feedback.mjs`), Konto und Abgleich (`cloud.mjs`) und Gruppen (`groups.mjs`) gegen ein nachgestelltes Supabase, Sicherheit
├── .github/workflows/      Continuous Integration
├── package.json
└── tsconfig.json           strikte Typprüfung per JSDoc
```

## Datenschutz und Sicherheit

- **Lokale Datenhaltung:** Alles liegt in IndexedDB deines Browsers. Ohne Konto verlässt nichts das Gerät, jedes Gerät hat einen eigenen Kleiderschrank, zum Umziehen dienen Backup und Wiederherstellen.
- **Konto (freiwillig, Supabase):** Mit Konto liegt eine Kopie des Schranks im privaten Speicher deines Kontos; Gruppen sehen nur, was du ausdrücklich teilst (Bild und Teileliste eines Outfits), dazu deinen Namen. Jede Tabelle hat Zugriffsregeln (Row Level Security), ein Test prüft das Schema. Konto löschen entfernt alles auf dem Server. Details: [supabase/ANLEITUNG.md](supabase/ANLEITUNG.md).
- **Strikte Content-Security-Policy:** kein `unsafe-inline`, kein `unsafe-eval`, feste Liste erlaubter Verbindungen. Ein Test erzwingt sie.
- **Wenig in `localStorage`:** die Wahl von Design und Bühne (damit sie vor dem ersten Zeichnen bereitsteht) Stiltyp, Antworten des Fragebogens und deine Maße (`anprobe-profile`), ob die Figur an ist, und, mit Konto, der Auffrisch-Schlüssel der Anmeldung samt Name und Adresse sowie der Abgleichstand. Das Zugriffstoken liegt nur im Arbeitsspeicher. Alles andere liegt in IndexedDB.
- **Eingabeprüfung:** Links werden validiert (nur `http(s)`, keine Zugangsdaten, keine privaten oder lokalen Adressen). Texte, Preise, Bilder und Backup-Dateien werden bereinigt: Ein Backup wird nur mit eingebetteten Bildern gelesen (keine Adressen, kein SVG), Größe und Menge sind begrenzt, ungültige oder doppelte Teile werden übersprungen und gemeldet. Bilder über 25 MB werden abgelehnt.
- **Kein eigener Server:** Die App selbst ist statisch. Konto und Gruppen laufen über Supabase mit dem öffentlichen anon-Schlüssel; was er darf, bestimmen allein die Regeln in `supabase/schema.sql`.
- **Kein fremder Code:** Die App lädt keine Skripte von fremden Servern und nutzt kein `eval` (strenge Content-Security-Policy, Rahmen sind nicht erlaubt).
- **Lieferkette:** GitHub-Actions auf festen Commits, Lockfile mit Prüfsummen, Dependabot, CodeQL und `npm audit`.

Alle Maßnahmen, die Einstellungen auf GitHub (Branch-Schutz, Secret Scanning, …) und die Meldung von Schwachstellen stehen in [SECURITY.md](SECURITY.md).

### Externe Dienste

Das Freistellen läuft komplett auf deinem Gerät. Wenn du **„Bild per Link laden“** benutzt, holt dein Browser das Bild direkt vom Server des Shops, der dabei deine IP-Adresse sieht. Gespeichert wird danach nur eine lokale Kopie, nie der Bildlink. Alles andere läuft ohne Netzwerkzugriff.

Bei **„Rückmeldung geben“** sendet die App selbst nichts. Erst wenn du „Auf GitHub öffnen“ tippst, öffnet dein Browser github.com in einem neuen Tab (feste Adresse dieses Projekts, Text nur als Adressbestandteil). Abgeschickt wird erst dort, mit deinem GitHub-Konto; dann sind Titel und Text für alle sichtbar.

## Entwicklung

Voraussetzung: Node.js 20 oder neuer.

```bash
npm install                 # TypeScript und Playwright
npm run typecheck           # strikte Typprüfung (JSDoc)
npm test                    # Unit-Tests
npx playwright install chromium webkit
npm run test:e2e            # End-to-End-Tests, mobil und Desktop (Chromium)
BROWSER=webkit npm run test:e2e   # dieselben Tests in der Safari-Engine
```

Die Tests laufen bei jedem Push und Pull Request über GitHub Actions (`.github/workflows/ci.yml`), und zwar in Chromium **und** WebKit (Safari-Engine, wie auf dem iPhone).

### Architektur in Kürze

- **Kleine Module:** Jede Datei in `js/` hat eine Aufgabe. Veränderlicher Zustand liegt gebündelt in `core.js` (`state`).
- **Reine Logik getrennt von der Oberfläche:** `geometry.js`, `scraper.js`, `prices.js`, `fit.js`, `care.js`, `wear.js`, `stats.js`, `sharefile.js`, `queue.js`, `color.js`, `search.js`, `intake.js`, `model.js`, `stylist.js`, `packing.js`, `sale.js` und `shopdata.js` enthalten keine DOM-Zugriffe und sind per Unit-Test abgedeckt.
- **Kein Build-Schritt:** klassische Skripte und ES-Module, direkt vom Browser ausgeführt.
- **Typsicherheit ohne TypeScript-Quellcode:** `geometry.js`, `scraper.js`, `prices.js` und `fit.js` sind per JSDoc annotiert und werden mit `tsc --strict --checkJs` geprüft. Die Oberflächen-Module tragen `// @ts-nocheck` und werden vom End-to-End-Test abgedeckt. Sie nach und nach zu typisieren ist der nächste Schritt.
- **Persistenz:** IndexedDB (Version 2) mit verzögertem Speichern und sofortigem Sichern nach bewussten Aktionen. Jedes Teil liegt einzeln im Store `items`, der Rest (Reihenfolge, Outfits, Protokoll, Pläne, Board) als kleiner Datensatz unter `kv.s`, Vorschaubilder im Store `thumbs`. Beim Speichern wird nur geschrieben, was sich geändert hat, in einer Transaktion. Schlägt das fehl (etwa wegen Platzmangel), steht eine Meldung in der Oberfläche, und der nächste Versuch holt es nach.
- **Umstellung vom alten Format:** Beim ersten Start mit Version 1.7 werden vorhandene Daten in einer einzigen Transaktion umgestellt: Entweder ist alles umgestellt, oder es bleibt alles beim Alten. Dazu legt die App 14 Tage lang eine Kopie des alten Formats an (`kv.s_v1`); reicht der Platz dafür nicht, wird ohne Kopie umgestellt. Hält ein anderer Tab noch eine ältere Version offen, wartet die App und sagt es.
- **Design-Tokens:** Jede Farbe steht genau einmal in `@layer tokens` als `light-dark(hell, dunkel)`. Das Dunkle folgt `color-scheme` (System) oder `data-theme` (Umschalter). Ältere Browser ohne `light-dark()` bekommen die hellen Werte; der Test `contrast.test.mjs` stellt sicher, dass beides übereinstimmt, dass nirgends sonst Farben stehen und dass die Kontraste halten.
- **Bewegung und Touch:** Einheitliche Kurven und Zeiten als Tokens (`--ease-out`, `--ease-sheet`, `--t-press` …). Bewegung dient der Rückmeldung (Druck, Ein- und Ausblenden) und endet unter 300 ms. Hover-Stile gelten nur mit Maus (`@media (hover: hover) and (pointer: fine)`), auf dem Handy zeigt `:active` den Druck an, sodass nichts hängen bleibt. Bei „Bewegung reduzieren“ entfallen Skalierung und Verschiebung, Dialoge schließen sofort. Das Bottom-Sheet lässt sich am Griff wegwischen (Geschwindigkeit zählt, nicht nur die Strecke). Die Gestaltung folgt den Regeln aus [emilkowalski/skills](https://github.com/emilkowalski/skills).
- **Rückgängig ohne Sonderlogik:** `history.js` vergleicht nach jedem Sichern den Bestand mit dem letzten Stand und fasst schnelle Änderungen (z. B. Ziehen) zu einem Schritt zusammen. Bilder werden zwischen den Ständen geteilt, nicht kopiert. Bewusste Aktionen (Löschen, Einlesen) rufen `step()` für eine eigene Schrittgrenze.

## Roadmap

Der Plan folgt einem Konzept aus Bestandsaufnahme, Dunkelmodus und Funktionsideen. Alles, was ohne eigenen Server geht, kommt zuerst.

| Phase | Inhalt | Stand |
|---|---|---|
| **1 – Dunkelmodus und Feinschliff** | Dunkelmodus mit Bühne, Kontrast-Test, eigene Dialoge statt Browser-Dialogen, Rückgängig/Wiederholen, Bewegung, schnelleres Laden | fertig |
| **2 – Kernfunktionen** | Anprobe-Modus am Smartphone, ~~Kalender mit Tragen-Protokoll und Kosten pro Tragen~~ (fertig), ~~Suche, Tags und Farberkennung, Mehrfach-Upload~~ (fertig), ~~Installierbarkeit (PWA)~~ (fertig; das Teilen-Ziel entfällt, iOS kennt es nicht), ~~Datenmodell 2.0 mit Vorschaubildern~~ (fertig) | bis auf den Anprobe-Modus fertig |
| **3 – Erweiterungen** | ~~Regel-Stylist mit Wetter~~, ~~Kapselgarderobe und Packliste~~, ~~Schrankhüter und Verkaufsentwurf~~ (fertig), Kategorisierung per KI im Browser (nur lokal, als Farberkennung umgesetzt) | größtenteils fertig |

Was einen Server bräuchte (automatische Preisverfolgung, Abstimmung mit anderen, Konto-Sync), steht weiter unten.

Link-Import und Barcode-Scanner wurden entfernt, weil sie ohne eigenen Server nicht zuverlässig funktionieren: Browser dürfen fremde Shop-Seiten nicht direkt lesen, und öffentliche Abruf-Dienste werden von vielen Shops blockiert. Für Kleidung gibt es außerdem keine verlässliche freie Barcode-Datenbank. Der letzte Stand mit beiden Funktionen ist im Git-Verlauf unter dem Commit `95d3816` abrufbar (`git checkout 95d3816`).

### Automatische Preisverfolgung

Der Preisverlauf wird heute nur bei Änderungen geführt, die du selbst einträgst. Ein **automatischer Abruf aktueller Shop-Preise** ist ohne eigenen Server nicht zuverlässig möglich: Browser dürfen fremde Shop-Seiten nicht lesen, und im Hintergrund prüfen kann eine reine Webseite nur, solange sie geöffnet ist. Dafür wäre ein kleiner Backend-Dienst nötig (regelmäßiger Abruf der Produktseiten, Benachrichtigung bei Preissenkung). Das Datenmodell ist darauf vorbereitet: Der Dienst müsste nur neue Einträge in `priceHistory` ergänzen. Ob das den Aufwand eines Servers (Betrieb, Datenschutz, Kosten) wert ist, entscheidet sich nach dem Praxistest der manuellen Variante.
