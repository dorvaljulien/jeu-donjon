// Recherche de chemin (A*) et lignes de vue sur la grille.
import { T, F } from './data.js';

const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export class Chemins {
  constructor(m) {
    this.m = m; const n = m.w * m.h;
    this.g = new Float32Array(n); this.de = new Int32Array(n); this.tag = new Int32Array(n); this.fini = new Int32Array(n);
    this.tour = 0; this.tasI = new Int32Array(n * 8 + 16); this.tasF = new Float32Array(n * 8 + 16); this.nTas = 0;
    this.file = new Int32Array(n); this.dist = new Int16Array(n); this.vuB = new Int32Array(n); this.tourB = 0;
  }
  // Coût d'entrée d'une case (0 = infranchissable). o : {f, vol, perce, creuse}
  cout(i, o) {
    const m = this.m, t = m.type[i];
    if (t === T.SOL) {
      if (m.bloc[i]) return 0;
      const p = m.portes.get(i);
      if (p && p.etat === 'pret') {
        if (p.f === o.f) return p.verrou ? 0 : 1;
        if (p.secrete && !o.sait) return o.creuse ? 9 : 0;
        return o.perce ? 12 : 0;
      }
      return 1;
    }
    if (t === T.EAU || t === T.LAVE) return (m.salle[i] === 15 || o.vol) ? 1 : 0;
    if (o.creuse && t !== T.ROC) return m.proprio[i] && m.proprio[i] !== o.f ? 14 : 5;
    return 0;
  }
  pousser(i, f) {
    let k = this.nTas++; const I = this.tasI, Fv = this.tasF;
    while (k > 0) { const p = (k - 1) >> 1; if (Fv[p] <= f) break; I[k] = I[p]; Fv[k] = Fv[p]; k = p; }
    I[k] = i; Fv[k] = f;
  }
  tirer() {
    const I = this.tasI, Fv = this.tasF, r = I[0]; const n = --this.nTas; const i = I[n], f = Fv[n]; let k = 0;
    for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && Fv[c + 1] < Fv[c]) c++; if (Fv[c] >= f) break; I[k] = I[c]; Fv[k] = Fv[c]; k = c; }
    I[k] = i; Fv[k] = f; return r;
  }
  // Renvoie un tableau d'indices de cases (départ exclu) ou null.
  trouver(a, b, o, adj = false) {
    const { m, g, de, tag, fini } = this, w = m.w;
    if (a === b) return [];
    if (!adj && !this.cout(b, o)) return null;
    const tour = ++this.tour, bx = b % w, by = (b / w) | 0; this.nTas = 0;
    g[a] = 0; tag[a] = tour; de[a] = -1; this.pousser(a, 0);
    let pas = 0;
    while (this.nTas) {
      const i = this.tirer(); if (fini[i] === tour) continue; fini[i] = tour;
      const x = i % w, y = (i / w) | 0;
      if (i === b || (adj && Math.abs(x - bx) + Math.abs(y - by) === 1)) {
        const r = []; let k = i; while (k !== a) { r.push(k); k = de[k]; } return r.reverse();
      }
      if (++pas > 6000) return null;
      for (let d = 0; d < 8; d++) {
        const nx = x + D8[d][0], ny = y + D8[d][1]; if (nx < 0 || ny < 0 || nx >= w || ny >= m.h) continue;
        const j = ny * w + nx; if (fini[j] === tour) continue;
        const c = this.cout(j, o); if (!c) continue;
        if (d > 3) { // pas de coin coupé
          if (c > 1) continue;
          const c1 = this.cout(y * w + nx, o), c2 = this.cout(ny * w + x, o); if (c1 !== 1 || c2 !== 1) continue;
        }
        const ng = g[i] + c * (d > 3 ? 1.414 : 1);
        if (tag[j] === tour && g[j] <= ng) continue;
        tag[j] = tour; g[j] = ng; de[j] = i;
        const dx = Math.abs(nx - bx), dy = Math.abs(ny - by);
        this.pousser(j, ng + Math.max(dx, dy) + .414 * Math.min(dx, dy));
      }
    }
    return null;
  }
  // Parcours en largeur depuis a ; visite(i, dist) renvoie true pour arrêter.
  parcourir(a, o, max, visite) {
    const m = this.m, w = m.w, q = this.file, vu = this.vuB, dist = this.dist, tour = ++this.tourB; let h = 0, t = 0;
    q[t++] = a; vu[a] = tour; dist[a] = 0;
    while (h < t) {
      const i = q[h++], d = dist[i]; if (visite(i, d)) return i;
      if (d >= max) continue;
      const x = i % w;
      for (let k = 0; k < 4; k++) {
        const j = k === 0 ? i + 1 : k === 1 ? i - 1 : k === 2 ? i + w : i - w;
        if (j < 0 || j >= m.n || vu[j] === tour) continue;
        if ((k === 0 && x === w - 1) || (k === 1 && x === 0)) continue;
        if (!this.cout(j, o)) continue;
        vu[j] = tour; dist[j] = d + 1; q[t++] = j;
      }
    }
    return -1;
  }
  // Ligne de vue entre deux points (murs et portes fermées bloquent).
  vue(x0, y0, x1, y1) {
    const m = this.m, d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d * 3);
    const a = m.idx(x0, y0), b = m.idx(x1, y1);
    for (let k = 1; k < n; k++) {
      const i = m.idx(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n);
      if (i === a || i === b) continue;
      if (m.solide(i)) return false;
      const p = m.portes.get(i); if (p && p.etat === 'pret') return false;
    }
    return true;
  }
}
