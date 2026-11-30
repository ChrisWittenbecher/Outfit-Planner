import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeData } from '../../js/syncmerge.js';

test('Zusammenführen: nichts geht verloren, dieses Gerät gewinnt bei gleicher Kennung', () => {
  const local = { items: [{ id: 'a', name: 'lokal' }, { id: 'b' }], outfits: [{ id: 'o1' }], wears: [{ day: '2026-11-01', o: 'o1' }], plans: { '2026-11-02': 'o1' }, board: [1] };
  const remote = { items: [{ id: 'a', name: 'cloud' }, { id: 'c' }], outfits: [{ id: 'o2' }], wears: [{ day: '2026-11-01', o: 'o1' }, { day: '2026-11-03', o: 'o2' }], plans: { '2026-11-02': 'o2', '2026-11-04': 'o2' } };
  const m = mergeData(local, remote);
  assert.deepEqual(m.items.map(i => i.id), ['a', 'b', 'c']); assert.equal(m.items[0].name, 'lokal');
  assert.deepEqual(m.outfits.map(o => o.id), ['o1', 'o2']);
  assert.equal(m.wears.length, 2);
  assert.deepEqual(m.plans, { '2026-11-02': 'o1', '2026-11-04': 'o2' });
  assert.deepEqual(m.board, [1]);
  assert.deepEqual(local.items.map(i => i.id), ['a', 'b']);   // Eingaben bleiben unverändert
});

test('Zusammenführen: „Behalten“ (keep) geht nicht verloren, das spätere Datum gewinnt, Ungültiges zählt nicht', () => {
  const mk = items => ({ items, outfits: [], wears: [], plans: {} });
  const m = mergeData(
    mk([{ id: 'a', keep: '2026-10-01' }, { id: 'b' }, { id: 'c', keep: '2026-11-05' }, { id: 'd', keep: 'kaputt' }, { id: 'e' }]),
    mk([{ id: 'a', keep: '2026-11-01' }, { id: 'b', keep: '2026-11-02' }, { id: 'c', keep: '2026-09-01' }, { id: 'd', keep: '<b>' }, { id: 'e', keep: 5 }, { id: 'f', keep: '2026-11-03' }]),
  );
  const keep = Object.fromEntries(m.items.map(i => [i.id, i.keep]));
  assert.deepEqual(keep, { a: '2026-11-01', b: '2026-11-02', c: '2026-11-05', d: 'kaputt', e: undefined, f: '2026-11-03' });
  const local = mk([{ id: 'a', keep: '2026-10-01', name: 'lokal' }]);
  mergeData(local, mk([{ id: 'a', keep: '2026-11-01' }]));
  assert.equal(local.items[0].keep, '2026-10-01');   // Eingaben bleiben unverändert
});
