# Konto und Gruppen einrichten (Supabase)

Mit Supabase bekommt der Outfit-Planner Konten (E-Mail und Passwort), eine Sicherung des Schranks im eigenen Konto und **Gruppen**, in denen ihr Outfits teilt, mit Sternen bewertet und kommentiert. Der kostenlose Tarif reicht für eine Gruppe von Freundinnen und Freunden gut aus (500 MB Datenbank, 1 GB Dateien). Die Einrichtung dauert etwa 15 Minuten.

Solange nichts eingerichtet ist, bleiben „Anmelden“ und „Gruppen“ ausgeblendet, und die App läuft wie gewohnt nur auf dem Gerät.

## 1. Projekt anlegen

1. Auf https://supabase.com ein kostenloses Konto anlegen und **New project** wählen.
2. Name zum Beispiel `outfit-planner`, ein starkes Datenbank-Passwort (gut aufheben, die App braucht es nicht), Region **Central EU (Frankfurt)**.
3. Warten, bis das Projekt bereit ist (ein bis zwei Minuten).

## 2. Datenbank anlegen

1. Links **SQL Editor** öffnen, **New query**.
2. Den ganzen Inhalt von [`supabase/schema.sql`](schema.sql) einfügen und **Run** drücken. Es sollte „Success. No rows returned“ erscheinen.

Das Skript legt die Tabellen, die Zugriffsregeln (Row Level Security) und die beiden privaten Speicher `backups` und `posts` an. Es lässt sich bei einer neuen Version gefahrlos noch einmal ausführen.

## 3. Anmeldung einstellen

Unter **Authentication → URL Configuration**:

- **Site URL:** die Adresse der App, z. B. `https://chriswittenbecher.github.io/Outfit-Planner/index.html`
- **Redirect URLs:** dieselbe Adresse noch einmal eintragen (und, falls du lokal testest, `http://localhost:8000/index.html`).

Unter **Authentication → Sign In / Providers → Email**: **Confirm email** eingeschaltet lassen. So bekommt jede neue Person eine Mail mit einem Link; erst danach ist sie angemeldet.

Optional unter **Authentication → Emails**: Die Texte der Mails auf Deutsch umstellen (Betreff zum Beispiel „Bestätige dein Konto für den Outfit-Planner“). Für mehr als ein paar Mails pro Stunde braucht Supabase einen eigenen Mail-Versand (SMTP), etwa über einen kostenlosen Tarif bei Brevo oder Resend.

## 4. Adresse und Schlüssel eintragen

Unter **Project Settings → API** (oder **Data API**) stehen:

- **Project URL**, z. B. `https://abcdefghijklmnop.supabase.co`
- **anon public** (der öffentliche Schlüssel, beginnt mit `eyJ…` oder `sb_publishable_…`)

**Beides an Claude schicken.** Claude trägt es in `js/config.js` ein (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) und die Adresse zusätzlich in die Inhaltsrichtlinie (`connect-src` in `index.html`), damit die App sich nur mit genau diesem Projekt verbindet.

Der anon-Schlüssel ist kein Geheimnis: Er steht in jeder Web-App mit Supabase im Code. Was er darf, bestimmen allein die Regeln aus `schema.sql`. **Den `service_role`-Schlüssel niemals in die App oder in ein Repository geben** – er umgeht alle Regeln.

## Was wo liegt

| Daten | Ort | Wer sieht sie |
|---|---|---|
| Dein ganzer Schrank (Teile mit Bildern, Outfits, Kalender) | Speicher `backups`, Datei `<deine Kennung>/data.json` | nur du |
| Name (bei der Registrierung angegeben) | Tabelle `profiles` | du und Mitglieder deiner Gruppen |
| E-Mail-Adresse und Passwort (verschlüsselt) | Supabase Auth | nur du (und Supabase) |
| Gruppen, Mitglieder, Einladungscode | Tabellen `groups`, `group_members` | Mitglieder der Gruppe |
| Geteilte Outfits: Bild, Titel, Beschreibung, Teileliste (Name, Kategorie, Farbe, Preis, Shop-Link) | Tabelle `posts`, Speicher `posts/<Gruppe>/…jpg` | Mitglieder der Gruppe |
| Sterne und Kommentare | Tabellen `ratings`, `comments` | Mitglieder der Gruppe |

Beitreten geht nur mit dem achtstelligen Einladungscode. Wer die Gruppe angelegt hat, kann einen neuen Code erzeugen (der alte gilt dann nicht mehr), Mitglieder entfernen, fremde Beiträge und Kommentare löschen und die Gruppe löschen. **Konto löschen** (im Konto-Menü) entfernt Konto, Sicherung, Mitgliedschaften, eigene Beiträge, Bewertungen und Kommentare sowie selbst angelegte Gruppen.

## Prüfen

1. App öffnen, oben rechts **Anmelden → Noch kein Konto? Konto anlegen**.
2. Mail öffnen, auf den Link tippen: Die App öffnet sich und meldet „E-Mail bestätigt“.
3. Im Konto-Menü steht „Gesichert: …“. Im Supabase-Dashboard unter **Storage → backups** liegt ein Ordner mit `data.json`.
4. Reiter **Gruppen → Gruppe anlegen**, dann **Outfit teilen**. Auf einem zweiten Gerät mit einem zweiten Konto **Mit Code beitreten**.

| Meldung | Ursache |
|---|---|
| Kein Reiter „Gruppen“, kein „Anmelden“ | `SUPABASE_URL` oder `SUPABASE_ANON_KEY` in `js/config.js` ist leer. |
| „Keine Verbindung“ sofort nach dem Tippen | Die Adresse fehlt in `connect-src` (Browser-Konsole zeigt einen CSP-Fehler) oder ist falsch geschrieben. |
| Link aus der Mail führt auf eine falsche Seite | Site URL oder Redirect URL (Schritt 3) stimmt nicht. |
| „Dafür fehlt die Berechtigung“ | `schema.sql` wurde nicht (vollständig) ausgeführt. |
| „Zu viele Versuche“ beim Registrieren | Der eingebaute Mail-Versand von Supabase schickt nur wenige Mails pro Stunde. Eigenes SMTP einrichten. |
