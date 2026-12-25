import test from 'node:test'; import assert from 'node:assert';
import { NIVEAUX, ouvrirNiveau, ouvrirBac, retrouver } from '../web/js/sim/niveaux.js'; import { Monde } from '../web/js/sim/monde.js'; import { initRival } from '../web/js/sim/rival.js';
for (const L of NIVEAUX) test(L.cle + ' ' + L.nom, () => {
  const m = ouvrirNiveau(L.cle); for (let k = 0; k < 50; k++) m.pas(); const d = m.dj[1].coeur; const a = m.idx(d.x + 2, d.y);
  for (const g of m.gueules) assert.ok(m.chemins.trouver(a, m.idx(g.x, g.y), { f: 1, creuse: true }) || L.cle === 'n6', 'Gueule accessible en creusant'); for (const e of m.entrees) assert.equal(m.type[m.idx(e.x, e.y)], 4);
  assert.ok(m.larbins(1).length >= 4); const s = JSON.parse(JSON.stringify(m.sauver())); const m2 = Monde.charger(s, retrouver(s)); assert.equal(m2.ents.length, m.ents.length); for (let k = 0; k < 100; k++) m2.pas(); assert.deepEqual([...m2.salle], [...m.salle]);
});
test('bac à sable', () => { for (let g = 1; g < 7; g++) { const m = ouvrirBac({ graine: g, taille: [34, 44, 58][g % 3], or: 1, heros: 65, force: 13, depart: g % 2, bourse: 5000, rival: g % 3 }); initRival(m, { force: 99 }, 1); for (let k = 0; k < 3000 && !m.fini; k++) { m.pas(); m.evts.length = 0; } assert.ok(m.cases(1, 'dortoir') > 0, 'graine ' + g); const m2 = Monde.charger(JSON.parse(JSON.stringify(m.sauver())), retrouver(m.sauver())); for (let k = 0; k < 50; k++) m2.pas(); } });
test("tracer dans l'inconnu : le tunnel se creuse, les plans impossibles s'effacent une fois révélés", () => {
  const m = ouvrirNiveau('n3'), h = m.dj[1].coeur, X = h.x | 0, Y = h.y | 0, L = []; for (let a = 3; a < 11; a++) { const i = Y * m.w + X + a; if (m.solide(i) && m.marquer(1, i)) L.push(i); }
  assert.ok(L.some(i => !m.vu[i]), 'des cases inconnues sont marquées'); const roc = [...Array(m.n).keys()].find(i => !m.vu[i] && m.type[i] === 5 && i % m.w > 0 && i % m.w < m.w - 1 && i > m.w && i < m.n - m.w);
  if (roc) { assert.ok(m.marquer(1, roc)); m.reveler(m.cx(roc), m.cy(roc), .6); assert.equal(m.marque[roc] & 2, 0); }
  for (let k = 0; k < 1500; k++) { m.pas(); m.evts.length = 0; } const reste = L.filter(i => m.solide(i)); assert.ok(reste.length <= 1, `${reste.length} cases restantes sur ${L.length}`);
});
