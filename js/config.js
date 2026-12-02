// @ts-check
/**
 * Adresse des Hilfsdienstes (Cloudflare Worker), ohne Schrägstrich am Ende, z. B. https://anprobe.name.workers.dev
 * Leer lassen, solange kein Dienst eingerichtet ist: Dann bleibt die Funktion „Daten vom Link laden“ ausgeblendet.
 * Dieselbe Adresse muss in index.html bei connect-src stehen (ein Test prüft das).
 */
export const WORKER_URL = 'https://anprobe.chris-wittenbecher.workers.dev';

/**
 * Supabase-Projekt für Konto, Sicherung und Gruppen (Anleitung: supabase/ANLEITUNG.md).
 * SUPABASE_URL ist die Projekt-Adresse ohne Schrägstrich am Ende, z. B. https://abcdefghijklmnop.supabase.co
 * SUPABASE_ANON_KEY ist der öffentliche „anon“-Schlüssel (kein Geheimnis: Was er darf, regeln die Zugriffsregeln in supabase/schema.sql).
 * Leer lassen, solange nichts eingerichtet ist: Dann bleiben Anmelden und Gruppen ausgeblendet, die App läuft wie gewohnt nur auf dem Gerät.
 * Dieselbe Adresse muss in index.html bei connect-src stehen (ein Test prüft das).
 */
export const SUPABASE_URL = 'https://fhpcfxycflkadvkbexqz.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_hNqxy6Nyl5kG1vtJfl77nQ_XFThbDIn';
