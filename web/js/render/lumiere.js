// Carte de lumière du donjon : torches, lave, salles... calculée par tranches, avec ombres des murs.
import * as THREE from '../../vendor/three.module.js';
import { T, code } from '../sim/data.js';
import { U } from './materiaux.js';
const S = 3; // texels par case
export class CarteLumiere {
  constructor(m) {
    this.m = m; const w = m.w * S, h = m.h * S; this.w = w; this.h = h; this.acc = new Float32Array(w * h * 3); this.d = new Uint8Array(w * h * 4); this.sources = []; this.file = null;
    this.tex = new THREE.DataTexture(this.d, w, h); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.needsUpdate = true;
    this.b = new Uint8Array(m.n); this.cible = new Uint8Array(m.n); this.bt = new THREE.DataTexture(this.b, m.w, m.h, THREE.RedFormat); this.bt.minFilter = this.bt.magFilter = THREE.LinearFilter; this.bt.unpackAlignment = 1;
    this.mk = new Uint8Array(m.n); this.mt = new THREE.DataTexture(this.mk, m.w, m.h, THREE.RedFormat); this.mt.unpackAlignment = 1; U.lumi.value = this.tex; U.brume.value = this.bt; U.marq.value = this.mt; U.taille.value.set(m.w, m.h); this.vis = new Float32Array(33 * 33);
  }
  lancer(sources) { this.file = sources; this.k = 0; this.acc.fill(0); }
  avancer(ms) {
    if (!this.file) return; const t0 = performance.now(); while (this.k < this.file.length) { this.ajouter(this.file[this.k++]); if (performance.now() - t0 > ms) return; }
    this.file = null; const a = this.acc, d = this.d; for (let i = 0, j = 0; i < a.length; i += 3, j += 4) { d[j] = Math.min(255, Math.sqrt(a[i] / 5) * 255); d[j + 1] = Math.min(255, Math.sqrt(a[i + 1] / 5) * 255); d[j + 2] = Math.min(255, Math.sqrt(a[i + 2] / 5) * 255); d[j + 3] = 255; } this.tex.needsUpdate = true;
  }
  ajouter(s) { // {x,y,r,c:[r,g,b]}
    const m = this.m, R = Math.ceil(s.r), X = Math.floor(s.x), Y = Math.floor(s.y), L = 2 * R + 3, vis = this.vis;
    for (let b = -R - 1; b <= R + 1; b++) for (let a = -R - 1; a <= R + 1; a++) { const x = X + a, y = Y + b, q = (b + R + 1) * L + a + R + 1; vis[q] = !m.dans(x, y) ? 0 : (a * a + b * b < 2.5 && !m.solide(y * m.w + x)) || this.ligne(s.x, s.y, x + .5, y + .5) ? 1 : 0; }
    const x0 = Math.max(0, Math.floor((s.x - s.r) * S)), x1 = Math.min(this.w - 1, Math.ceil((s.x + s.r) * S)), y0 = Math.max(0, Math.floor((s.y - s.r) * S)), y1 = Math.min(this.h - 1, Math.ceil((s.y + s.r) * S)), ir = 1 / (s.r * s.r), acc = this.acc, [cr, cg, cb] = s.c;
    for (let j = y0; j <= y1; j++) { const py = (j + .5) / S, dy = py - s.y, fy = py - .5 - Y + R + 1, iy = Math.floor(fy), ty = fy - iy; for (let i = x0; i <= x1; i++) {
      const px = (i + .5) / S, dx = px - s.x, d2 = (dx * dx + dy * dy) * ir; if (d2 >= 1) continue; const fx = px - .5 - X + R + 1, ix = Math.floor(fx), tx = fx - ix; if (ix < 0 || iy < 0 || ix >= L - 1 || iy >= L - 1) continue; const q = iy * L + ix, v = (vis[q] * (1 - tx) + vis[q + 1] * tx) * (1 - ty) + (vis[q + L] * (1 - tx) + vis[q + L + 1] * tx) * ty; if (v <= 0) continue;
      const f = (1 - d2) * (1 - d2) * v, k = (j * this.w + i) * 3; acc[k] += cr * f; acc[k + 1] += cg * f; acc[k + 2] += cb * f; } }
  }
  ligne(x0, y0, x1, y1) { const m = this.m, d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d * 2.5), b = m.idx(x1, y1), a = m.idx(x0, y0); for (let k = 1; k < n; k++) { const i = m.idx(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n); if (i !== b && i !== a && m.solide(i)) return false; } return true; }
  brume(dt) { const { b, cible, m } = this; let ch = false; const p = Math.max(1, dt * 420 | 0); for (let i = 0; i < m.n; i++) { const c = m.vu[i] === 2 ? 255 : m.vu[i] ? 150 : 0; if (b[i] !== c) { b[i] = b[i] < c ? Math.min(c, b[i] + p) : Math.max(c, b[i] - p); ch = true; } } if (ch) this.bt.needsUpdate = true; }
  marques(sel) { const { mk, m } = this; let ch = false; for (let i = 0; i < m.n; i++) { let v = (m.marque[i] & 2 ? 1 : 0) | code(m.projet[i]) << 4; if (sel) { const s = sel.get(i); if (s) v = s > 15 ? s | v & 1 : v | s; } if (mk[i] !== v) { mk[i] = v; ch = true; } } if (ch) this.mt.needsUpdate = true; }
}
