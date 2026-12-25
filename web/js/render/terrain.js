// Géométrie du donjon, par morceaux de 8 x 8 cases, reconstruits quand une case change.
import * as THREE from '../../vendor/three.module.js';
import { T, F, SALLE_PAR_ID, estPiece, code } from '../sim/data.js';
import { COUCHES, PORTEE, EAU, LAVE, U, matTerrain } from './materiaux.js';
const C = 8, ID = {}; COUCHES.forEach((c, i) => ID[c] = i); const SP = COUCHES.map(c => 1 / (PORTEE[c] || 1));
const h3 = (x, y, z) => { let n = Math.imul(Math.round(x * 97) | 0, 374761393) ^ Math.imul(Math.round(y * 89) | 0, 668265263) ^ Math.imul(Math.round(z * 101) | 0, 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967295 - .5; };
export class Terrain {
  constructor(m, scene) { this.m = m; this.mat = matTerrain(); SALLE_PAR_ID.forEach((s, i) => { if (s?.couleur) { const k = new THREE.Color(s.couleur), g = (k.r + k.g + k.b) / 3; U.teintes.value[code(i)].set(k.r * .8 + g * .2, k.g * .8 + g * .2, k.b * .8 + g * .2); } }); this.groupe = new THREE.Group(); scene.add(this.groupe); this.cw = Math.ceil(m.w / C); this.ch = Math.ceil(m.h / C); this.mc = []; this.ver = new Uint32Array(this.cw * this.ch); this.sale = new Set(); for (let i = 0; i < this.cw * this.ch; i++) { this.mc.push(null); this.sale.add(i); } this.vus = new Uint32Array(m.n).fill(0); this.dv = 0; }
  solideVu(x, y) { const m = this.m; if (x < 0 || y < 0 || x >= m.w || y >= m.h) return true; const i = y * m.w + x; return !m.vu[i] || m.solide(i); }
  lisse(x, y) { const m = this.m; if (x < 0 || y < 0 || x >= m.w || y >= m.h) return true; const i = y * m.w + x; return m.solide(i) && m.vu[i] && m.type[i] === T.TERRE && m.proprio[i] > 0; }
  maj(ms = 4, tout = false) {
    const m = this.m; if (m.ver !== this.dv) { this.dv = m.ver; for (let i = 0; i < m.n; i++) if (m.verTuiles[i] !== this.vus[i]) { this.vus[i] = m.verTuiles[i]; const x = i % m.w, y = i / m.w | 0; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = Math.floor((x + a) / C), Y = Math.floor((y + b) / C); if (X >= 0 && Y >= 0 && X < this.cw && Y < this.ch) this.sale.add(Y * this.cw + X); } this.change = true; } }
    const t0 = performance.now(); for (const k of this.sale) { this.sale.delete(k); this.morceau(k); if (!tout && performance.now() - t0 > ms) break; }
  }
  morceau(k) {
    const m = this.m, X0 = k % this.cw * C, Y0 = Math.floor(k / this.cw) * C, B = this.B || (this.B = { p: [], n: [], u: [], a: [], i: [] }); for (const q in B) B[q].length = 0;
    for (let y = Y0; y < Math.min(m.h, Y0 + C); y++) for (let x = X0; x < Math.min(m.w, X0 + C); x++) this.tuile(B, x, y);
    let me = this.mc[k]; if (me) me.geometry.dispose(); else { me = this.mc[k] = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.groupe.add(me); }
    const g = me.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(B.n), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(B.u), 2)); g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(B.a), 4)); g.setIndex(B.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(B.i), 1) : new THREE.BufferAttribute(new Uint16Array(B.i), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(X0 + C / 2, .3, Y0 + C / 2), C * .8);
  }
  s(B, x, y, z, nx, ny, nz, u, v, c, ao, piece = 0) { B.p.push(x, y, z); const l = 126 / (Math.hypot(nx, ny, nz) || 1); B.n.push(nx * l, ny * l, nz * l); B.u.push(u, v); B.a.push(c, ao * 255, piece, 0); return B.p.length / 3 - 1; }
  grille(B, nu, nv, fn) { const b = B.p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) fn(i, j); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; B.i.push(a, c, a + 1, a + 1, c, c + 1); } }
  // sommet du dessus d'un mur : chanfrein vers les côtés ouverts et bosses pour la terre
  dessus(gx, gz) {
    const x0 = Math.floor(gx - 1e-4), z0 = Math.floor(gz - 1e-4), x1 = Math.floor(gx + 1e-4), z1 = Math.floor(gz + 1e-4); let dx = 0, dz = 0, lis = false, ouv = false;
    for (const z of z0 === z1 ? [z0] : [z0, z1]) for (const x of x0 === x1 ? [x0] : [x0, x1]) { if (this.lisse(x, z)) lis = true; if (!this.solideVu(x, z)) { ouv = true; if (x0 !== x1) dx += x === x0 ? 1 : -1; if (z0 !== z1) dz += z === z0 ? 1 : -1; } }
    dx = Math.max(-1, Math.min(1, dx)); dz = Math.max(-1, Math.min(1, dz)); const q = lis ? .035 : .11, br = lis ? 0 : .1; return { x: gx + dx * q + h3(gx, 1, gz) * br, z: gz + dz * q + h3(gz, 3, gx) * br, y: 1 - (ouv ? (lis ? .0 : .07) : 0) + (lis ? 0 : h3(gx, 7, gz) * .13), nx: -dx * .8, nz: -dz * .8 };
  }
  tuile(B, x, y) {
    const m = this.m, i = y * m.w + x, t = m.type[i], vu = m.vu[i], f = m.proprio[i];
    if (!vu || m.solide(i)) {
      const lis = vu && t === T.TERRE && f > 0, c = !vu ? ID.dessus : lis ? (f === F.HEROS ? ID.solheros : ID.hautmur) : t === T.OR ? ID.or : t === T.GEMME ? ID.gemme : t === T.ROC ? ID.roc : ID.dessus, sp = SP[c], G = lis ? [0, 1] : [0, .33, .67, 1], n = G.length - 1;
      this.grille(B, n, n, (a, b) => { const p = this.dessus(x + G[a], y + G[b]); this.s(B, p.x, p.y, p.z, p.nx, 1, p.nz, p.x * sp, p.z * sp, c, 1); });
      if (!vu) return; const cm = lis ? (f === F.HEROS ? ID.murheros : ID.mur) : t === T.OR ? ID.or : t === T.GEMME ? ID.gemme : t === T.ROC ? ID.roc : ID.terre;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (this.solideVu(x + dx, y + dz)) continue; const j = i + dx + dz * m.w, sa = code(m.salle[j]); let q = cm; // les murs s'habillent selon la pièce qu'ils bordent
        if (cm === ID.mur && m.proprio[j] === f) { if (estPiece(m.salle[j])) q = ID.murlambris; else if (!sa && h3(x, dx + 5, y + dz * 3) > .38) q = ID.mursculpte; } this.cote(B, x, y, dx, dz, q, lis, sa); } return;
    }
    if (t === T.EAU || t === T.LAVE) {
      const c = t === T.EAU ? EAU : LAVE; this.grille(B, 1, 1, (a, b) => this.s(B, x + a, -.22, y + b, 0, 1, 0, 0, 0, c, 1));
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dz; if (X < 0 || Y < 0 || X >= m.w || Y >= m.h) continue; const j = Y * m.w + X; if (m.type[j] === t || m.type[j] === T.EAU || m.type[j] === T.LAVE) continue; this.berge(B, x, y, dx, dz, m.solide(j) ? ID.terre : ID.sol); }
      if (m.salle[i] === 15) { const v = [[1, 0], [-1, 0]].some(([a]) => { const j = i + a; return !m.solide(j) && (m.type[j] === T.SOL || m.salle[j] === 15); }), u = v ? 1 : 0; for (const dy of [0, 1]) this.grille(B, 1, 1, (a, b) => this.s(B, x + a, dy ? .02 : -.1, y + b, 0, dy ? 1 : -1, 0, u ? b : a, u ? a : b, ID.pont, dy ? 1 : .4)); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = i + dx + dz * m.w; if (m.salle[j] === 15 || m.type[j] === T.SOL) continue; const X = x + .5 + dx * .5, Z = y + .5 + dz * .5, tx = Math.abs(dz) * .5, tz = Math.abs(dx) * .5; this.boite(B, X - dx * .05, .08, Z - dz * .05, tx + .02, .05, tz + .02, ID.pont, .06); } }
      return;
    }
    const s = SALLE_PAR_ID[m.salle[i]], c = s && !s.fixe && ID[s.cle] !== undefined ? ID[s.cle] : f === F.HEROS ? ID.solheros : f ? ((x * 2 + y) % 5 === 0 ? ID.dallesceau : h3(x, 11, y) > .3 ? ID.dallefendue : ID.dalle) : ID.sol, sp = SP[c], G = [0, .2, .8, 1], plein = (a, b) => this.solideVu(x + a, y + b), brut = c === ID.sol;
    this.grille(B, 3, 3, (a, b) => { const X = x + G[a], Z = y + G[b]; let ao = 1; const ax = a === 0 ? -1 : a === 3 ? 1 : 0, az = b === 0 ? -1 : b === 3 ? 1 : 0; if (ax && plein(ax, 0)) ao -= .55; if (az && plein(0, az)) ao -= .55; if (ax && az && ao === 1 && plein(ax, az)) ao -= .45; const j = brut ? h3(X, 5, Z) * .07 * (ax || az ? .5 : 1) : 0; this.s(B, X, j - (brut ? .02 : 0), Z, h3(X, 2, Z) * (brut ? .3 : 0), 1, h3(Z, 4, X) * (brut ? .3 : 0), X * sp, Z * sp, c, Math.max(.2, ao), s && !s.fixe ? code(m.salle[i]) : 0); });
    if (s && !s.fixe) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = i + dx + dz * m.w; if (m.salle[j] === m.salle[i] && m.proprio[j] === f) continue; const X = x + .5 + dx * .47, Z = y + .5 + dz * .47; this.boite(B, X, .018, Z, dz ? .5 : .03, .018, dx ? .5 : .03, m.beau[i] || ['coffre', 'archives', 'tripot', 'persuasion', 'autel', 'arene'].includes(s.cle) ? ID.coffre : s.cle === 'atelier' ? ID.atelier : s.cle === 'garde' || s.cle === 'oubliettes' ? ID.garde : ID.pont, .3); }
  }
  boite(B, x, y, z, hx, hy, hz, c, e) { const f = (n, a, b) => { const k = B.p.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [x + n[0] * hx + a[0] * u * hx + b[0] * v * hx, y + n[1] * hy + a[1] * u * hy + b[1] * v * hy, z + n[2] * hz + a[2] * u * hz + b[2] * v * hz]; this.s(B, ...p, ...n, (p[0] + p[1]) * e * 3, (p[2] + p[1]) * e * 3, c, 1); } B.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }; f([0, 1, 0], [0, 0, 1], [1, 0, 0]); f([1, 0, 0], [0, 1, 0], [0, 0, 1]); f([-1, 0, 0], [0, 0, 1], [0, 1, 0]); f([0, 0, 1], [1, 0, 0], [0, 1, 0]); f([0, 0, -1], [0, 1, 0], [1, 0, 0]); }
  cote(B, x, y, dx, dz, c, lis, piece = 0) {
    const sp = SP[c], G = lis ? [0, 1] : [0, .33, .67, 1], R = lis ? [0, .12, 1] : [0, .3, .62, .87, 1], n = G.length - 1, r = R.length - 1; // le long du mur, orienté pour que la face regarde dehors
    this.grille(B, n, r, (a, b) => {
      const k = dx + dz > 0 ? (dx ? 1 - G[a] : G[a]) : (dx ? G[a] : 1 - G[a]), h = 1 - R[b], gx = dx ? x + (dx > 0 ? 1 : 0) : x + k, gz = dz ? y + (dz > 0 ? 1 : 0) : y + k; let X = gx, Z = gz, Y = h, ny = 0, nx = dx, nz = dz; const u = (dx ? gz * -dx : gx * dz) * sp;
      if (b === 0) { const p = this.dessus(gx, gz); X = p.x; Y = p.y; Z = p.z; ny = .7; } else if (!lis) { const co = k < .01 || k > .99, q = h3(gx * 1.3, h, gz * 1.7) * .16 * (co ? .5 : 1) * (h > 0 ? 1 : .4) - (h > .5 ? .02 : -.03); nx += dx ? 0 : h3(gx, h, gz) * .5; nz += dz ? 0 : h3(gx, h, gz) * .5; ny = h > .7 ? .3 : 0; if (!co) { X += dx * q; Z += dz * q; } else if (!this.coinLisse(gx, gz)) { const f = h > 0 ? .1 : .04; X += h3(gx, h, gz) * f; Z += h3(gz, h + 4, gx) * f; } }
      this.s(B, X, Y, Z, nx, ny, nz, u, (1 - Y) * sp, c, Math.min(1, .38 + h * .9), piece);
    });
  }
  coinLisse(gx, gz) { const x = Math.round(gx), z = Math.round(gz); return this.lisse(x, z) || this.lisse(x - 1, z) || this.lisse(x, z - 1) || this.lisse(x - 1, z - 1); } // au coin d'une case, le décalage ne dépend que du lieu : les deux faces se rejoignent sans fente
  berge(B, x, y, dx, dz, c) { this.grille(B, 1, 1, (a, b) => { const k = dx + dz > 0 ? (dx ? a : 1 - a) : (dx ? 1 - a : a), X = dx ? x + (dx > 0 ? 1 : 0) : x + k, Z = dz ? y + (dz > 0 ? 1 : 0) : y + k; this.s(B, X, b ? -.3 : .0, Z, -dx, .2, -dz, (X + Z) * .5, b * .15, c, b ? .35 : .8); }); }
}
