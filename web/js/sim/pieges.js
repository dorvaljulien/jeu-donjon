// Pièges, nuages et rochers.
import { T, F, PIEGES } from './data.js';
import { hostile, blesser, alerter, dist, pousser } from './ia.js';

export function machinesTick(m, dt) {
  for (const p of m.pieges.values()) {
    if (p.etat !== 'pret') continue; if (p.cd > 0) { p.cd -= dt; continue; }
    const d = PIEGES[p.cle], x = m.cx(p.i), y = m.cy(p.i), moi = { f: p.f, x, y }; let e = null, bd = d.seuil || d.rayon;
    for (const c of m.ents) { if (!hostile(moi, c) || (c.k === 'pyrelle' && p.cle === 'pics')) continue; const D = dist(c, moi); if (D < bd && (D < 1 || m.chemins.vue(x, y, c.x, c.y))) { bd = D; e = c; } }
    if (!e) continue;
    p.cd = d.cd; p.tirs++; p.coup = m.t; const src = { f: p.f }, zone = (r, fn) => { for (const c of [...m.ents]) if (hostile(moi, c) && dist(c, moi) <= r) fn(c); };
    m.emet('piege', { cle: p.cle, i: p.i, x, y, ex: e.x, ey: e.y, f: p.f });
    switch (p.cle) {
      case 'pics': zone(d.rayon, c => blesser(m, c, d.deg, src)); break;
      case 'alarme': alerter(m, p.f, x, y, 12); break;
      case 'gaz': m.nuages.push({ x, y, r: d.rayon, fin: m.t + 5, dps: d.deg, f: p.f, k: 'gaz' }); break;
      case 'gel': zone(d.rayon, c => { c.effets.gel = 3.6; blesser(m, c, d.deg, src); }); break;
      case 'crachefeu': zone(d.rayon, c => blesser(m, c, d.deg, src)); break;
      case 'foudre': e.effets.etourdi = Math.max(e.effets.etourdi || 0, .35); blesser(m, e, d.deg, src); break;
      case 'ressort': { blesser(m, e, d.deg, src); if (e.mort || e.ko) break; const en = m.entrees.length && e.f === F.HEROS ? m.entrees.reduce((a, b) => Math.hypot(a.x - e.x, a.y - e.y) < Math.hypot(b.x - e.x, b.y - e.y) ? a : b) : null; const c = m.dj[e.f]?.coeur; const tx = en ? en.x : c ? c.x + 1.9 : e.x, ty = en ? en.y : c ? c.y + 1.9 : e.y; m.emet('vol', { id: e.id, x: e.x, y: e.y, tx, ty }); e.x = e.px = tx; e.y = e.py = ty; e.chemin = null; e.cible = 0; e.effets.etourdi = 2; break; }
      case 'rocher': { let dir = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { let n = 0; while (n < 12 && libre(m, m.idx(x + a * (n + 1), y + b * (n + 1)))) n++; return { a, b, n: n + ((e.x - x) * a + (e.y - y) * b > .1 ? 6 : 0) }; }).sort((u, v) => v.n - u.n)[0]; m.rochers.push({ id: m.id++, x, y, a: dir.a, b: dir.b, f: p.f, t: 0, vus: [] }); break; }
    }
  }
  for (const n of m.nuages) for (const c of [...m.ents]) if (hostile(n, c) && dist(n, c) < n.r) { c.nua = (c.nua || 0) + dt; if (c.nua > .5) { c.nua = 0; blesser(m, c, n.dps * .5, { f: n.f }, true); } }
  if (m.nuages.length) m.nuages = m.nuages.filter(n => n.fin > m.t);
  for (const r of m.rochers) {
    r.px = r.x; r.py = r.y; r.t += dt; const v = 5.5 * dt, nx = r.x + r.a * v, ny = r.y + r.b * v;
    if (r.t > 5 || !libre(m, m.idx(nx + r.a * .4, ny + r.b * .4))) { r.fin = true; m.emet('rocherFin', { x: r.x, y: r.y }); continue; }
    r.x = nx; r.y = ny;
    for (const c of [...m.ents]) if (!r.vus.includes(c.id) && !c.prison && !c.ko && c.etat !== 'main' && dist(c, r) < .7) { r.vus.push(c.id); if (c.f !== r.f) blesser(m, c, PIEGES.rocher.deg, { f: r.f }); else blesser(m, c, 15, null); if (!c.mort) pousser(m, c, c.x + r.b * .5, c.y + r.a * .5, .5); m.emet('coup', { id: 0, x: c.x, y: c.y, k: 'rocher' }); }
  }
  if (m.rochers.length) m.rochers = m.rochers.filter(r => !r.fin);
}
function libre(m, i) { return i >= 0 && i < m.n && !m.solide(i) && !m.bloc[i] && (m.type[i] === T.SOL || m.salle[i] === 15) && !(m.portes.get(i)?.etat === 'pret'); }
