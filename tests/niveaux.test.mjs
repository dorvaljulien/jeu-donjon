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

test('plan de salle : creusé, revendiqué puis bâti tout seul, et conservé par la sauvegarde', () => {
  let m = ouvrirNiveau('n2'); const h = m.dj[1].coeur, X = (h.x | 0) - 1, Y = (h.y | 0) + 3, L = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) L.push((Y + y) * m.w + X + x);
  for (let k = 0; k < 9; k++) L[k] += m.w; m.marquer(1, L[1] - m.w); const or = m.orTotal(1); assert.equal(m.projeter('dortoir', L), 9); assert.equal(m.orTotal(1), or, "rien n'est payé d'avance"); for (let k = 0; k < 100; k++) m.pas();
  const s = JSON.parse(JSON.stringify(m.sauver())); m = Monde.charger(s, retrouver(s)); assert.ok(m.projet.some(v => v) || m.cases(1, 'dortoir')); for (let k = 0; k < 1500; k++) m.pas();
  assert.equal(m.cases(1, 'dortoir'), 9); assert.ok(!m.projet.some(v => v)); for (let k = 0; k < 900; k++) m.pas(); const c = m.salleDe(1, 'dortoir')[0]; assert.ok(c.prestige, 'murs ' + c.murs);
  const P = [L[0] + 3 * m.w, L[1] + 3 * m.w].filter(i => m.marquable(i)); m.projeter('dortoir', P); m.vendre(1, P); assert.ok(!m.projet.some(v => v) && P.every(i => !(m.marque[i] & 2)), 'vendre efface le plan');
});

test('monuments : posés, jamais en travers du passage, sauvegardés, vendus', () => {
  const m = ouvrirBac({ graine: 21, taille: 44, or: 1, heros: 0, force: 18, depart: 1, bourse: 9000, rival: 0 }), h = m.dj[1].coeur, X = h.x | 0, Y = (h.y | 0) + 3, w = m.w; m.vu.fill(1);
  const sol = (x, y) => { const i = (Y + y) * w + X + x; m.type[i] = 4; m.proprio[i] = 1; m.salle[i] = 0; return i; }; for (let y = 3; y < 7; y++) for (let x = -2; x < 5; x++) m.type[(Y + y) * w + X + x] = 1; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) sol(x, y); const bout = sol(1, 3), fond = sol(1, 4);
  assert.ok(!m.peutMonument(1, 'statue', bout), 'couloir'); assert.ok(m.peutMonument(1, 'statue', fond), 'cul-de-sac'); const c = Y * w + X + w + 1; assert.ok(m.eriger(1, 'statue', c)); assert.ok(!m.peutBatir(1, 'dortoir', c) && !m.eriger(1, 'totem', c));
  const m2 = Monde.charger(JSON.parse(JSON.stringify(m.sauver())), retrouver(m.sauver())); assert.equal(m2.monuments.size, 1); assert.equal(m2.bloc[c], 1); for (let k = 0; k < 50; k++) m2.pas(); assert.equal(m2.vendre(1, [c]), 1); assert.equal(m2.bloc[c], 0);
});

test('salles oubliées : enfouies, découvertes une fois, à qui les revendique', () => {
  let n = 0; for (let g = 1; g < 9; g++) { const m = ouvrirBac({ graine: g, taille: 44, or: 1, heros: 0, force: 18, depart: 1, bourse: 5000, rival: 0 }); n += m.vestiges.length; for (const v of m.vestiges) { assert.equal(m.proprio[v.i], 0); assert.ok(m.salle[v.i] > 2); }
    const v = m.vestiges[0]; if (!v) continue; m.reveler(m.cx(v.i), m.cy(v.i), 2); for (let k = 0; k < 30; k++) m.pas(); assert.equal(m.evts.filter(e => e.t === 'vestige').length, 1); const c = m.compo(v.i); for (const i of c.cases) m.proprio[i] = 1; m.recalculerSalles(); assert.ok(m.cases(1, v.cle) >= 7);
    const m2 = Monde.charger(JSON.parse(JSON.stringify(m.sauver())), retrouver(m.sauver())); for (let k = 0; k < 30; k++) m2.pas(); assert.equal(m2.evts.filter(e => e.t === 'vestige').length, 0); }
  assert.ok(n >= 12, 'assez de vestiges : ' + n);
});

test('Cirque : duels par paires, niveau 8 au plus, personne n’y meurt, trêve avant l’assaut', () => {
  const m = ouvrirBac({ graine: 4, taille: 34, or: 1, heros: 0, force: 18, depart: 1, bourse: 9000, rival: 0 }), h = m.dj[1].coeur, w = m.w, x0 = Math.floor(h.x) + 3, y0 = Math.floor(h.y) - 2, L = [];
  for (let y = y0; y < y0 + 4; y++) for (let x = x0; x < x0 + 5; x++) { const i = y * w + x; m.poser(i, 4); m.proprio[i] = 1; m.pieges.delete(i); L.push(i); } assert.equal(m.batir(1, 'arene', L), L.length);
  for (const c of [...m.ents]) if (c.k !== 'larbin') m.retirer(c); const G = [0, 1, 2, 3].map(k => { const c = m.creer('grognard', 1, x0 + 1 + k, y0 + 1.5, 6); c.etat = 'libre'; return c; }); G[0].niv = 8;
  let duels = 0; for (let k = 0; k < 1500; k++) { m.pas(); for (const c of G) { c.faim = c.fatigue = 0; c.humeur = 80; if (c.duel) { const v = m.parId.get(c.duel); assert.ok(Math.hypot(v.x - c.x, v.y - c.y) < 2.6); assert.notEqual(c, G[0]); } } duels += m.evts.filter(e => e.t === 'duel').length; m.evts.length = 0; }
  assert.ok(duels >= 1, 'duels : ' + duels); assert.ok(G.every(c => !c.mort && c.pv > c.pvMax * .4)); assert.ok(G.slice(1).some(c => c.xp > 0 || c.niv > 6));
  const s = JSON.parse(JSON.stringify(m.sauver())), m2 = Monde.charger(s, retrouver(s)); for (let k = 0; k < 100; k++) m2.pas(); m.vagues = [{ t: 45, heros: [] }]; for (let k = 0; k < 20; k++) m.pas(); assert.ok(!G.some(c => c.etat === 'travail' && c.job === 'arene'));
});
