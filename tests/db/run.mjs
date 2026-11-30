import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Prüft supabase/schema.sql gegen ein echtes PostgreSQL: einmal anlegen, ein zweites Mal ausführen (muss gefahrlos gehen),
// dann die Zugriffsregeln mit tests/db/rls.sql. Braucht psql und eine Verbindung mit Rechten zum Anlegen von Datenbanken und Rollen
// (Umgebungsvariablen PGHOST, PGUSER … wie bei psql üblich). In der CI läuft das im Job „database“.
const dir = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(dir, '../..');
const DB = 'outfit_planner_rls_test';
const psql = (args, quiet = false) => {
  const r = spawnSync(process.env.PSQL || 'psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', ...args], { encoding: 'utf8' });
  if (r.error) { console.log('psql nicht gefunden: ' + r.error.message); process.exit(1); }
  const out = (r.stdout + r.stderr).split('\n').filter(l => /OK |FAIL|ERROR/.test(l)).map(l => l.replace(/^.*NOTICE:\s+/, ''));
  if (!quiet || r.status) console.log(out.join('\n'));
  if (r.status) { console.log('Gescheitert: psql ' + args.join(' ')); process.exit(1); }
  return out;
};
psql(['-d', 'postgres', '-c', `drop database if exists ${DB}`, '-c', `create database ${DB}`], true);
psql(['-d', DB, '-f', path.join(dir, 'supabase-stub.sql')], true);
psql(['-d', DB, '-f', path.join(root, 'supabase/schema.sql')], true);
psql(['-d', DB, '-f', path.join(root, 'supabase/schema.sql')], true);
console.log('OK   supabase/schema.sql lässt sich anlegen und gefahrlos erneut ausführen');
const out = psql(['-d', DB, '-f', path.join(dir, 'rls.sql')]);
psql(['-d', 'postgres', '-c', `drop database ${DB}`], true);
console.log(out.some(l => l.includes('FAIL')) ? 'FEHLER' : 'ALLES OK (' + out.length + ' Prüfungen)');
