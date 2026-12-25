// Fabrique de cartes : petits outils de dessin et générateur aléatoire.
import { T, F } from './data.js';
import { Monde } from './monde.js';

export class Carte {
  constructor(w, h, graine) { this.m = new Monde(w, h, graine); const m = this.m; for (let i = 0; i < m.n; i++) { const x = i % w, y = i / w | 0; if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) m.type[i] = T.ROC; } }
  i(x, y) { return y * this.m.w + x; }
  ok(x, y) { return x > 0 && y > 0 && x < this.m.w - 1 && y < this.m.h - 1; }
  rect(x, y, w, h, t, prop = 0) { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (this.ok(a, b)) { const i = this.i(a, b); this.m.poser(i, t); this.m.proprio[i] = prop; } return this; }
  tache(x, y, r, t, bruit = .35) { for (let b = Math.floor(y - r - 1); b <= y + r + 1; b++) for (let a = Math.floor(x - r - 1); a <= x + r + 1; a++) if (this.ok(a, b) && Math.hypot(a - x, b - y) + (this.m.rng() - .5) * bruit * 2 * Math.min(r, 2) < r && !this.m.salle[this.i(a, b)] && !this.m.proprio[this.i(a, b)]) this.m.poser(this.i(a, b), t); return this; }
  ligne(pts, t, l = 1) { for (let k = 1; k < pts.length; k++) { let [x, y] = pts[k - 1]; const [X, Y] = pts[k]; for (;;) { for (let b = 0; b < l; b++) for (let a = 0; a < l; a++) if (this.ok(x + a, y + b) && !this.m.salle[this.i(x + a, y + b)]) this.m.poser(this.i(x + a, y + b), t); if (x === X && y === Y) break; if (x !== X) x += Math.sign(X - x); else y += Math.sign(Y - y); } } return this; }
  coeur(f, x, y, o) { return this.m.creerDonjon(f, x, y, o); }
  gueule(x, y, f) { this.m.creerGueule(x, y, f); return this; }
  entree(x, y) { this.m.poser(this.i(x, y), T.SOL); this.m.entrees.push({ x: x + .5, y: y + .5 }); return this; }
  salle(f, cle, id, x, y, w, h) { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) { const i = this.i(a, b); this.m.poser(i, T.SOL); this.m.proprio[i] = f; this.m.salle[i] = id; } this.m.saleSalles = true; return this; }
  // forteresse de héros : sol et murs aux couleurs des héros
  fort(x, y, w, h) { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (this.ok(a, b)) { const bord = a === x || b === y || a === x + w - 1 || b === y + h - 1, i = this.i(a, b); this.m.poser(i, bord ? T.TERRE : T.SOL); this.m.proprio[i] = F.HEROS; } return this; }
  garnison(k, x, y, niv = 1, nom) { const c = this.m.creer(k, F.HEROS, x + .5, y + .5, niv); c.garnison = 1; c.gx = x + .5; c.gy = y + .5; c.etat = 'garnison'; c.butin = 40 + 25 * niv; if (nom) c.nom = nom; this.m.garnisonTotal = (this.m.garnisonTotal || 0) + 1; return this; }
  porte(cle, x, y, f = F.HEROS) { const m = this.m, i = this.i(x, y); m.poser(i, T.SOL); m.proprio[i] = f; m.portes.set(i, { cle, f, i, etat: 'pret', prog: 0, cd: 0, porte: true, secrete: cle === 'secrete', pv: { bois: 320, fer: 1100, secrete: 500, runique: 1500 }[cle], pvMax: { bois: 320, fer: 1100, secrete: 500, runique: 1500 }[cle], verrou: false, axe: m.solide(i - 1) ? 0 : 1, tirs: 0 }); return this; }
  piege(cle, x, y, f = F.HEROS) { const i = this.i(x, y); this.m.proprio[i] = f; this.m.pieges.set(i, { cle, f, i, etat: 'pret', prog: 0, cd: 0, porte: false, pv: 1, pvMax: 1, axe: 0, tirs: 0 }); return this; }
  tresor(x, y, n) { this.m.objets.push({ id: this.m.id++, type: 'or', n, x: x + .5, y: y + .5, porteur: 0 }); return this; }
}

export function carteAleatoire({ graine = 1, taille = 44, or = 1, rival = false, liquide = 1 }) {
  const c = new Carte(taille, taille, graine * 7919 + 13), m = c.m, R = m.rng, n = taille, cx = rival ? Math.floor(n * .24) : n >> 1, cy = rival ? Math.floor(n * .76) : Math.floor(n * .58);
  const pts = [[cx, cy, 6]]; if (rival) pts.push([n - 1 - cx, n - 1 - cy, 6]);
  const libre = (x, y, r) => pts.every(p => Math.hypot(p[0] - x, p[1] - y) > p[2] + r);
  const placer = (r, fn, ess = 60) => { for (let k = 0; k < ess; k++) { const x = 3 + Math.floor(R() * (n - 6)), y = 3 + Math.floor(R() * (n - 6)); if (libre(x, y, r)) { pts.push([x, y, r]); fn(x, y); return [x, y]; } } };
  let g1 = [Math.min(n - 5, cx + 10), cy]; for (let k = 0; k < 80; k++) { const b = R() * 6.28, d = 9.5 + R() * 3, x = Math.round(cx + Math.cos(b) * d), y = Math.round(cy + Math.sin(b) * d); if (x > 4 && y > 4 && x < n - 5 && y < n - 5 && (!rival || x - y < (cx - cy + n * .45))) { g1 = [x, y]; break; } }
  pts.push([...g1, 3]); if (rival) pts.push([n - 1 - g1[0], n - 1 - g1[1], 3]); const g3 = n > 50 || rival ? placer(3, () => 0) : null;
  for (let k = 0; k < n / 9 * liquide; k++) placer(2.5, (x, y) => c.tache(x, y, 1.6 + R() * 2.2, R() < .55 ? T.EAU : T.LAVE, .5));
  for (let k = 0; k < n / 3.2 * or; k++) placer(1.4, (x, y) => c.tache(x, y, 1 + R() * 1.1, T.OR, .6));
  placer(1.5, (x, y) => c.tache(x, y, .7, T.GEMME, 0));
  for (let k = 0; k < n / 8; k++) placer(1.6, (x, y) => c.tache(x, y, 1 + R(), T.ROC, .6));
  for (let k = 0; k < n / 10; k++) placer(2.5, (x, y) => { c.tache(x, y, 1.4 + R(), T.SOL, .5); if (R() < .6) c.tresor(x, y, 150 + (R() * 250 | 0)); });
  // un filon garanti près du cœur
  const a = R() * 6.28; c.tache(Math.round(cx + Math.cos(a) * 6), Math.round(cy + Math.sin(a) * 6), 1.7, T.OR, .3); if (rival) c.tache(Math.round(n - 1 - cx - Math.cos(a) * 6), Math.round(n - 1 - cy - Math.sin(a) * 6), 1.7, T.OR, .3);
  c.gueule(...g1); if (rival) c.gueule(n - 1 - g1[0], n - 1 - g1[1]); if (g3) c.gueule(...g3);
  const e = [[2, 2], [n - 3, 2], [2, n - 3], [n - 3, n - 3], [n >> 1, 2]].filter(([x, y]) => Math.hypot(x - cx, y - cy) > n * .35 && (!rival || Math.hypot(x - n + 1 + cx, y - n + 1 + cy) > n * .3)); for (const [x, y] of e) { c.tache(x, y, 1.3, T.SOL, 0); c.entree(x, y); }
  return { c, cx, cy, rx: n - 1 - cx, ry: n - 1 - cy };
}
