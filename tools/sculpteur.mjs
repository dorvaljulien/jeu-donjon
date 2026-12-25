// Sculpteur : modèles en champs de distance -> maillage lisse, coloré, ombré et articulé.
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;

const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const autre = n => n.endsWith('G') ? n.slice(0, -1) + 'D' : n;
function rot([a, b, c]) { // Rz*Ry*Rx, renvoie la transposée (monde -> local)
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [cc * cb, sc * cb, -sb, cc * sb * sa - sc * ca, sc * sb * sa + cc * ca, cb * sa, cc * sb * ca + sc * sa, sc * sb * ca - cc * sa, cb * ca];
}
export class Modele {
  constructor(nom, o = {}) { this.nom = nom; this.o = { h: .018, tri: 2600, k: .035, ...o }; this.os = []; this.P = []; this.mir = false; }
  B(nom, parent, x, y, z) { this.os.push({ nom, parent, p: [x, y, z] }); if (this.mir) this.os.push({ nom: autre(nom), parent: parent && autre(parent), p: [-x, y, z] }); return this; }
  m(fn) { this.mir = true; fn(this); this.mir = false; return this; }
  add(p, o = {}) {
    p.k = o.k ?? this.o.k; p.col = hex(p.col); p.em = o.em || 0; p.sub = !!o.sub; p.paint = !!o.paint; p.R = o.rot ? rot(o.rot) : null; p.rgh = o.t ?? 0; this.P.push(p);
    if (this.mir) { const q = { ...p, x: -p.x, os: autre(p.os) }; if (p.t === 'c') q.x2 = -p.x2; if (o.rot) q.R = rot([o.rot[0], -o.rot[1], -o.rot[2]]); this.P.push(q); } return this;
  }
  e(os, x, y, z, rx, ry, rz, col, o) { return this.add({ t: 'e', os, x, y, z, a: rx, b: ry, c: rz, br: Math.max(rx, ry, rz), col }, o); }
  p(os, x, y, z, rx, ry, rz, col, o) { return this.e(os, x, y, z, rx, ry, rz, col, { ...o, paint: true }); }
  c(os, x, y, z, r, x2, y2, z2, r2, col, o) { return this.add({ t: 'c', os, x, y, z, r, x2, y2, z2, r2, br: Math.hypot(x2 - x, y2 - y, z2 - z) + Math.max(r, r2), col }, o); }
  b(os, x, y, z, hx, hy, hz, r, col, o) { return this.add({ t: 'b', os, x, y, z, a: hx, b: hy, c: hz, r, br: Math.hypot(hx, hy, hz), col }, { k: .008, ...o }); }
  y(os, x, y, z, r, h, col, o) { return this.add({ t: 'y', os, x, y, z, r, h, rr: o?.rr ?? .01, br: Math.hypot(r, h), col }, { k: .008, ...o }); } // cylindre, h = demi-hauteur
  n(os, x, y, z, r1, r2, h, col, o) { return this.add({ t: 'n', os, x, y, z, r: r1, r2, h, br: Math.hypot(Math.max(r1, r2), h), col }, { k: .01, ...o }); } // tronc de cône
  t(os, x, y, z, R, r, col, o) { return this.add({ t: 't', os, x, y, z, a: R, r, br: R + r, col }, { k: .008, ...o }); } // tore d'axe y
  dp(p, X, Y, Z) {
    if (p.t === 'c') {
      const bx = p.x2 - p.x, by = p.y2 - p.y, bz = p.z2 - p.z, ax = X - p.x, ay = Y - p.y, az = Z - p.z, l = bx * bx + by * by + bz * bz || 1e-9; let h = (ax * bx + ay * by + az * bz) / l; h = h < 0 ? 0 : h > 1 ? 1 : h;
      return Math.hypot(ax - bx * h, ay - by * h, az - bz * h) - (p.r + (p.r2 - p.r) * h);
    }
    let x = X - p.x, y = Y - p.y, z = Z - p.z; const R = p.R; if (R) { const a = R[0] * x + R[1] * y + R[2] * z, b = R[3] * x + R[4] * y + R[5] * z; z = R[6] * x + R[7] * y + R[8] * z; x = a; y = b; }
    switch (p.t) {
      case 'e': { const k0 = Math.hypot(x / p.a, y / p.b, z / p.c), k1 = Math.hypot(x / (p.a * p.a), y / (p.b * p.b), z / (p.c * p.c)); return k1 < 1e-6 ? -Math.min(p.a, p.b, p.c) : k0 * (k0 - 1) / k1; }
      case 'b': { const r = p.r, qx = Math.abs(x) - p.a + r, qy = Math.abs(y) - p.b + r, qz = Math.abs(z) - p.c + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; }
      case 'y': { const r = p.rr, dx = Math.hypot(x, z) - p.r + r, dy = Math.abs(y) - p.h + r; return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - r; }
      case 'n': { const q = Math.hypot(x, z), h = p.h, k2x = p.r2 - p.r, k2y = 2 * h, cax = q - Math.min(q, y < 0 ? p.r : p.r2), cay = Math.abs(y) - h, u = Math.max(0, Math.min(1, ((p.r2 - q) * k2x + (h - y) * k2y) / (k2x * k2x + k2y * k2y))), cbx = q - p.r2 + k2x * u, cby = y - h + k2y * u, s = cbx < 0 && cay < 0 ? -1 : 1; return s * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby)); }
      case 't': return Math.hypot(Math.hypot(x, z) - p.a, y) - p.r;
    }
  }
  d(x, y, z) {
    let d = 1e3; for (const p of this.S) {
      if (p.t !== 'c') { const q = Math.hypot(x - p.x, y - p.y, z - p.z) - p.br; if (q > .22 && q > d - .1 && !p.sub) continue; if (p.sub && q > .1) continue; }
      const e = this.dp(p, x, y, z), k = p.k;
      if (p.sub) { const h = Math.max(k - Math.abs(-e - d), 0) / k; d = Math.max(-e, d) + h * h * k * .25; }
      else if (k > 0) { const h = Math.max(k - Math.abs(e - d), 0) / k; d = Math.min(e, d) - h * h * k * .25; } else d = Math.min(d, e);
    } return d;
  }
  boite() {
    const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const p of this.S) if (!p.sub) { const L = p.t === 'c' ? [[p.x, p.y, p.z, p.r], [p.x2, p.y2, p.z2, p.r2]] : [[p.x, p.y, p.z, p.t === 'e' && !p.R ? [p.a, p.b, p.c] : p.t === 'b' && !p.R ? [p.a, p.b, p.c] : p.t === 't' && !p.R ? [p.br, p.r, p.br] : p.br]]; for (const [x, y, z, r] of L) { const q = [x, y, z], s = Array.isArray(r) ? r : [r, r, r]; for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], q[i] - s[i]); b[i] = Math.max(b[i], q[i] + s[i]); } } } return [a, b];
  }
  construire() {
    this.S = this.P.filter(p => !p.paint); this.T = this.P.filter(p => p.paint); const h = this.o.h, [A, Bx] = this.boite(), o = A.map(v => v - h * 3), n = A.map((v, i) => Math.ceil((Bx[i] - v) / h) + 7), [nx, ny, nz] = n;
    const g = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[id(i, j, k)] = this.d(o[0] + i * h, o[1] + j * h, o[2] + k * h);
    const V = [], cel = new Int32Array(nx * ny * nz).fill(-1), I = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float64Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let m = 0; for (let c = 0; c < 8; c++) { v[c] = g[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; } if (!m || m === 255) continue;
      let x = 0, y = 0, z = 0, q = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + t * ((b & 1) - (a & 1)); y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); q++; }
      cel[id(i, j, k)] = V.length / 3; V.push(o[0] + (i + x / q) * h, o[1] + (j + y / q) * h, o[2] + (k + z / q) * h);
    }
    const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const s = g[id(i, j, k)] < 0; if (s !== g[id(i + 1, j, k)] < 0) quad(cel[id(i, j - 1, k - 1)], cel[id(i, j, k - 1)], cel[id(i, j, k)], cel[id(i, j - 1, k)], s);
      if (s !== g[id(i, j + 1, k)] < 0) quad(cel[id(i - 1, j, k - 1)], cel[id(i - 1, j, k)], cel[id(i, j, k)], cel[id(i, j, k - 1)], s);
      if (s !== g[id(i, j, k + 1)] < 0) quad(cel[id(i - 1, j - 1, k)], cel[id(i, j - 1, k)], cel[id(i, j, k)], cel[id(i - 1, j, k)], s);
    }
    const N = V.length / 3, pos = new Float32Array(V), nor = new Float32Array(V.length), col = new Float32Array(N * 4), grad = (x, y, z) => { const e = h * .6, a = this.d(x + e, y, z) - this.d(x - e, y, z), b = this.d(x, y + e, z) - this.d(x, y - e, z), c = this.d(x, y, z + e) - this.d(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
    const si = new Uint8Array(N * 4), sw = new Uint8Array(N * 4), noms = this.os.map(b => b.nom), bi = this.P.map(p => Math.max(0, noms.indexOf(p.os)));
    for (const p of this.P) if (this.os.length && !noms.includes(p.os)) throw new Error(this.nom + ' : os inconnu ' + p.os);
    const Sa = this.S.map((p, i) => [p, bi[this.P.indexOf(p)]]).filter(([p]) => !p.sub), rgb = [0, 0, 0];
    for (let i = 0; i < N; i++) {
      let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], G; for (let s = 0; s < 2; s++) { G = grad(x, y, z); const d = Math.max(-h, Math.min(h, this.d(x, y, z))); x -= G[0] * d; y -= G[1] * d; z -= G[2] * d; } pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nor.set(G, i * 3);
      let sw0 = 0, em = 0; rgb.fill(0); const os = new Map(); let mn = 1e9; const ds = Sa.map(([p]) => { const d = Math.abs(this.dp(p, x, y, z)); if (d < mn) mn = d; return d; });
      Sa.forEach(([p, b], q) => { const d = ds[q] - mn, w = Math.exp(-d / .0055); sw0 += w; for (let c = 0; c < 3; c++) rgb[c] += p.col[c] * w; em += p.em * w; const s = Math.exp(-d / .022); if (s > .01) os.set(b, (os.get(b) || 0) + s); });
      for (let c = 0; c < 3; c++) rgb[c] /= sw0; em /= sw0;
      for (const p of this.T) { const d = this.dp(p, x, y, z), w = Math.max(0, Math.min(1, .5 - d / (h * 1.1))); if (w > 0) { for (let c = 0; c < 3; c++) rgb[c] += (p.col[c] - rgb[c]) * w; em += (p.em - em) * w; } }
      let ao = 0, k = 1; for (const r of [.02, .05, .1, .18]) { ao += k * Math.max(0, r - this.d(x + G[0] * r, y + G[1] * r, z + G[2] * r)); k *= .62; } ao = Math.max(.28, 1 - ao * 5.2); ao *= .86 + .14 * G[1]; if (em > .3) ao = 1;
      for (let c = 0; c < 3; c++) col[i * 4 + c] = Math.min(1, rgb[c] * ao); col[i * 4 + 3] = em;
      const L = [...os].sort((a, b) => b[1] - a[1]).slice(0, 4), tot = L.reduce((s, a) => s + a[1], 0); let r = 255; L.forEach(([b, w], q) => { si[i * 4 + q] = b; const u = q === L.length - 1 ? r : Math.min(r, Math.round(w / tot * 255)); sw[i * 4 + q] = u; r -= u; });
    }
    // simplification
    const cible = this.o.tri * 3, att = new Float32Array(N * 7); for (let i = 0; i < N; i++) { att.set(nor.subarray(i * 3, i * 3 + 3), i * 7); att.set(col.subarray(i * 4, i * 4 + 4), i * 7 + 3); }
    let idx = new Uint32Array(I); if (idx.length > cible) [idx] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, att, 7, [.35, .35, .35, 1.1, 1.1, 1.1, .6], null, cible, .08, []);
    const map = new Int32Array(N).fill(-1); let q = 0; const ord = []; for (let i = 0; i < idx.length; i++) { const a = idx[i]; if (map[a] < 0) { map[a] = q++; ord.push(a); } idx[i] = map[a]; }
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const a of ord) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], pos[a * 3 + c]); mx[c] = Math.max(mx[c], pos[a * 3 + c]); }
    const ech = Math.max(...mx.map(Math.abs), ...mn.map(Math.abs)), P = new Int16Array(q * 4), Nn = new Int8Array(q * 4), C = new Uint8Array(q * 4), SI = new Uint8Array(q * 4), SW = new Uint8Array(q * 4);
    ord.forEach((a, i) => { for (let c = 0; c < 3; c++) { P[i * 4 + c] = Math.round(pos[a * 3 + c] / ech * 32767); Nn[i * 4 + c] = Math.round(nor[a * 3 + c] * 127); } for (let c = 0; c < 4; c++) { C[i * 4 + c] = Math.round(col[a * 4 + c] * 255); SI[i * 4 + c] = si[a * 4 + c]; SW[i * 4 + c] = sw[a * 4 + c]; } });
    return { nom: this.nom, ech, nv: q, ni: idx.length, os: this.os.map(b => [b.nom, noms.indexOf(b.parent), ...b.p.map(v => +v.toFixed(4))]), min: mn.map(v => +v.toFixed(3)), max: mx.map(v => +v.toFixed(3)), P, Nn, C, SI, SW, I: new Uint16Array(idx), tri: idx.length / 3 };
  }
}
export function ecrire(liste) { // un seul fichier binaire : [taille json][json][données]
  const morceaux = []; let off = 0; const meta = liste.map(m => { const r = { nom: m.nom, ech: +m.ech.toFixed(5), nv: m.nv, ni: m.ni, os: m.os, min: m.min, max: m.max, off }; const aj = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4; morceaux.push(b, Buffer.alloc(pad)); off += b.length + pad; }; aj(m.P); aj(m.Nn); aj(m.C); if (m.os.length) { aj(m.SI); aj(m.SW); } aj(m.I); return r; });
  let j = Buffer.from(JSON.stringify(meta)); const pad = (4 - (j.length + 4) % 4) % 4; j = Buffer.concat([j, Buffer.alloc(pad, 32)]); const t = Buffer.alloc(4); t.writeUInt32LE(j.length); return Buffer.concat([t, j, ...morceaux]);
}
