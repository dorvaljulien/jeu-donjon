// Créatures animées : squelettes calculés à la main, rangés dans une palette, un seul appel de dessin par espèce.
import * as THREE from '../../vendor/three.module.js';
import { CREATURES } from '../sim/data.js';
import { MODELES } from './modeles.js';
import { matActeur, NOS, LP } from './materiaux.js';
const MAX = 220, PI = Math.PI, sin = Math.sin, cos = Math.cos, borne = (x, a, b) => x < a ? a : x > b ? b : x;

export class Squelette { // pose : [rx,ry,rz] par os + racine
  constructor(nom) { const M = this.M = MODELES[nom]; this.n = M.os.length; this.ix = {}; M.os.forEach((o, i) => this.ix[o[0]] = i); this.R = new Float32Array(this.n * 9); this.P = new Float32Array(this.n * 3); }
  calculer(pose, r, out, off) { // r : {x,y,z, rx,ry,rz, s, sy}
    const { M, R, P, n } = this, os = M.os; const rot = (o, a, b, c, d) => { const ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c); d[o] = cc * cb; d[o + 1] = cc * sb * sa - sc * ca; d[o + 2] = cc * sb * ca + sc * sa; d[o + 3] = sc * cb; d[o + 4] = sc * sb * sa + cc * ca; d[o + 5] = sc * sb * ca - cc * sa; d[o + 6] = -sb; d[o + 7] = cb * sa; d[o + 8] = cb * ca; };
    const Q = this.Q || (this.Q = new Float32Array(9)), L = this.L || (this.L = new Float32Array(9)), Y = this.Y || (this.Y = new Float32Array(9)), X = this.X || (this.X = new Float32Array(9)), mul = (a, ao, b, bo, d, o) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) d[o + i * 3 + j] = a[ao + i * 3] * b[bo + j] + a[ao + i * 3 + 1] * b[bo + 3 + j] + a[ao + i * 3 + 2] * b[bo + 6 + j]; };
    rot(0, 0, r.ry, 0, Y); rot(0, r.rx, 0, r.rz, X); mul(Y, 0, X, 0, Q, 0); const s = r.s, sy = s * (r.sy || 1), sx = s / Math.sqrt(r.sy || 1); for (let i = 0; i < 3; i++) { Q[i * 3] *= sx; Q[i * 3 + 1] *= sy; Q[i * 3 + 2] *= sx; }
    for (let b = 0; b < n; b++) {
      const o = os[b], p = o[1]; rot(0, pose[b * 3], pose[b * 3 + 1], pose[b * 3 + 2], L); let px, py, pz, A, ao;
      if (p < 0) { A = Q; ao = 0; px = r.x; py = r.y; pz = r.z; var dx = o[2], dy = o[3], dz = o[4]; } else { A = R; ao = p * 9; px = P[p * 3]; py = P[p * 3 + 1]; pz = P[p * 3 + 2]; dx = o[2] - os[p][2]; dy = o[3] - os[p][3]; dz = o[4] - os[p][4]; }
      P[b * 3] = px + A[ao] * dx + A[ao + 1] * dy + A[ao + 2] * dz; P[b * 3 + 1] = py + A[ao + 3] * dx + A[ao + 4] * dy + A[ao + 5] * dz; P[b * 3 + 2] = pz + A[ao + 6] * dx + A[ao + 7] * dy + A[ao + 8] * dz; mul(A, ao, L, 0, R, b * 9);
      for (let i = 0; i < 3; i++) { const k = off + b * 12 + i * 4, q = b * 9 + i * 3; out[k] = R[q]; out[k + 1] = R[q + 1]; out[k + 2] = R[q + 2]; out[k + 3] = P[b * 3 + i] - (R[q] * o[2] + R[q + 1] * o[3] + R[q + 2] * o[4]); }
    }
  }
}
export class Acteurs {
  constructor(scene) {
    this.d = new Float32Array(LP * 4 * MAX); this.tex = new THREE.DataTexture(this.d, LP, MAX, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.kinds = {}; this.vis = new Map(); this.morts = []; this.scene = scene;
    for (const k in CREATURES) { const M = MODELES[k]; if (!M) continue; const g = new THREE.InstancedBufferGeometry(); for (const a of ['position', 'normal', 'color', 'skinIndex', 'skinWeight']) g.setAttribute(a, M.geo.getAttribute(a)); g.setIndex(M.geo.index); const l = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); l.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ligne', l); g.instanceCount = 0; const mat = matActeur(this.tex); mat.uniforms.ech.value = M.ech; const me = new THREE.Mesh(g, mat); me.frustumCulled = false; scene.add(me); this.kinds[k] = { me, l, n: 0, sq: new Squelette(k), M }; }
    // ombres douces au sol
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); q.setIndex([0, 2, 1, 0, 3, 2]); this.omb = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.omb.setUsage(THREE.DynamicDrawUsage); q.setAttribute('o', this.omb);
    this.om = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute vec4 o; varying vec2 v; varying float a; void main(){ v=position.xz; a=o.w; gl_Position=projectionMatrix*viewMatrix*vec4(o.x+position.x*o.z,.035,o.y+position.z*o.z,1.); }', fragmentShader: 'varying vec2 v; varying float a; void main(){ float d=length(v); gl_FragColor=vec4(0.,0.,0.,a*smoothstep(1.,.15,d)); }' })); this.om.frustumCulled = false; this.om.renderOrder = 1; scene.add(this.om);
  }
  etat(id, k) { let v = this.vis.get(id); if (!v || v.k !== k) { const n = this.kinds[k].sq.n; v = { k, pose: new Float32Array(n * 3), but: new Float32Array(n * 3), ph: Math.random() * 6, dir: null, ne: performance.now() / 1000, r: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, sy: 1 }, sec: 0, flash: 0, v: 0 }; this.vis.set(id, v); } return v; }
  debut() { for (const k in this.kinds) this.kinds[k].n = 0; this.n = 0; this.no = 0; this.vue = new Set(); }
  ajouter(v, r, fx, ombre = 1) { // pose déjà calculée dans v.pose
    if (this.n >= MAX) return; const K = this.kinds[v.k], l = this.n++; K.l.array[K.n++] = l; const o = l * LP * 4; K.sq.calculer(v.pose, r, this.d, o); const f = o + NOS * 12; this.d[f] = fx.flash || 0; this.d[f + 1] = fx.fondu || 0; this.d[f + 2] = fx.teinte || 0; this.d[f + 3] = fx.soin ? 1 : 0;
    if (ombre > 0) { const q = this.no++ * 4; this.omb.array[q] = r.x; this.omb.array[q + 1] = r.z; this.omb.array[q + 2] = r.s * .42 * ombre * (1 + r.y * .25); this.omb.array[q + 3] = .62 / (1 + r.y * 1.4) * (1 - (fx.fondu || 0)); }
  }
  fin(purge) { for (const k in this.kinds) { const K = this.kinds[k]; K.me.geometry.instanceCount = K.n; K.me.visible = K.n > 0; K.l.needsUpdate = true; } this.om.geometry.instanceCount = this.no; this.omb.needsUpdate = true; this.tex.needsUpdate = true; if (purge) for (const id of this.vis.keys()) if (!this.vue.has(id)) this.vis.delete(id); }

  // Anime une créature. mode : nom d'animation ; p : {t, dt, v (vitesse), coup (s depuis le dernier coup), ...}
  animer(v, mode, p) {
    const K = this.kinds[v.k], ix = K.sq.ix, b = v.but, t = p.t + v.ph; b.fill(0); const r = v.r; let ry0 = 0, dy = 0, rx = 0, rz = 0, sy = 1; const S = (n, x, y = 0, z = 0) => { const i = ix[n]; if (i !== undefined) { b[i * 3] += x; b[i * 3 + 1] += y; b[i * 3 + 2] += z; } };
    const biped = ix.brasG !== undefined && ix.torse !== undefined, k = v.k, d = CREATURES[k]; const vit = p.v; v.pas = (v.pas || 0) + vit * p.dt * (k === 'larbin' ? 7.5 : 6) / (d.taille || 1); const ph = v.pas, a = Math.min(1, vit / 1.2);
    const respire = sin(t * 2) * .03, coup = p.coup, fr = coup < .5 ? coup < .16 ? coup / .16 : 1 - (coup - .16) / .34 : 0; // élan puis frappe
    if (biped) {
      S('torse', respire); S('tete', respire * .5, sin(t * .7) * .12); S('brasG', 0, 0, .05 + respire); S('brasD', 0, 0, -.05 - respire);
      const marche = q => { S('jambeG', sin(ph) * .75 * q); S('jambeD', -sin(ph) * .75 * q); S('brasG', -sin(ph) * .55 * q); S('brasD', sin(ph) * .45 * q); S('torse', .1 * q, sin(ph) * .13 * q, cos(ph) * .05 * q); S('tete', -.06 * q); S('robe', 0, 0, sin(ph) * .06 * q); S('cape', .35 * q + sin(ph * 2) * .06 * q); S('chapeau', -sin(ph * 2 - .6) * .08 * q); dy += Math.abs(cos(ph)) * .055 * q; rz += cos(ph) * .05 * q; };
      switch (mode) {
        case 'marche': marche(a); break;
        case 'peur': marche(1.2); S('brasG', -2.7, 0, .3 + sin(t * 22) * .2); S('brasD', -2.7, 0, -.3 - sin(t * 22) * .2); S('tete', -.25); break;
        case 'attaque': case 'creuse': {
          const w = coup < .16 ? -2.5 * (coup / .16) - .3 : -2.8 + 2.7 * Math.min(1, (coup - .16) / .1) * (coup < .5 ? 1 : 1); const e = coup > .5 ? .35 : 1; S('brasD', coup > .5 ? -.75 : w, 0, coup < .16 ? -.2 : .15); S('avantD', coup > .5 ? -.5 : -.35 * (1 - fr)); S('brasG', mode === 'creuse' ? (coup > .5 ? -.7 : w * .85) : -.6 - fr * .2, 0, mode === 'creuse' ? -.35 : 0); S('avantG', -.5); S('torse', coup < .16 ? -.18 * e : .3 * fr, coup < .16 ? -.45 : .35 * fr); S('jambeG', -.3); S('jambeD', .3); S('machoire', .25 * fr); dy -= .02; if (d.proj) { S('brasG', -.8); S('tete', -.1); } break; }
        case 'dort': rx = -PI / 2; S('brasG', -.3, 0, .1); S('brasD', -.3, 0, -.1); S('torse', sin(t * 1.6) * .05); S('tete', .15, .35); sy = 1 + sin(t * 1.6) * .02; break;
        case 'mange': S('brasD', -1.5 + sin(t * 9) * .35, 0, .5); S('avantD', -1.1); S('brasG', -1 - sin(t * 9) * .2, 0, -.3); S('tete', .15 + sin(t * 9) * .12); S('machoire', .18 + sin(t * 18) * .18); S('torse', .12); break;
        case 'etudie': S('tete', .32 + sin(t * 1.3) * .06, sin(t * .9) * .25); S('torse', .16); S('brasD', -.95 + sin(t * 7) * .06, 0, .25 + sin(t * 11) * .09); S('avantD', -.5); S('brasG', -.7); break;
        case 'prie': { const q = sin(t * 1.4) * .5 + .5; S('torse', .55 * q); S('brasG', -2.4 + q * 1.1, 0, .25); S('brasD', -2.4 + q * 1.1, 0, -.25); S('tete', .3 * q - .2); S('jambeG', -1.2); S('jambeD', -1.2); dy -= .16 * (d.taille || 1); break; }
        case 'joue': { const q = Math.max(0, sin(t * 1.1 + v.ph)); S('brasD', -1.1 - (q > .8 ? 1.5 : 0) + sin(t * 6) * .15, 0, .2); S('brasG', q > .8 ? -2.6 : -.6); S('tete', .2 - q * .4, sin(t * 1.7) * .3); dy += q > .8 ? Math.abs(sin(t * 9)) * .07 : 0; break; }
        case 'chatouille': S('brasG', -1.3 + sin(t * 8) * .35, 0, -.2); S('brasD', -1.3 + cos(t * 9) * .35, 0, .2); S('tentG', -.4 + sin(t * 5) * .5, 0, sin(t * 7) * .3); S('tentD', -.4 + cos(t * 5) * .5, 0, sin(t * 6) * .3); S('torse', .15, sin(t * 3) * .2); break;
        case 'garde': S('tete', -.03, sin(t * .8) * .65); S('torse', -.04, sin(t * .8 - .4) * .15); break;
        case 'danse': S('jambeG', -Math.max(0, sin(t * 11)) * 1.1); S('jambeD', -Math.max(0, -sin(t * 11)) * 1.1); S('brasG', -1.8 + sin(t * 11) * .5, 0, .5); S('brasD', -1.8 - sin(t * 11) * .5, 0, -.5); dy += Math.abs(sin(t * 11)) * .09; ry0 = t * 5; break;
        case 'porte': marche(a); S('brasG', -1.5, 0, -.25); S('brasD', -1.5, 0, .25); S('torse', -.12); break;
        case 'tire': marche(a); S('brasG', .9); S('brasD', .9); S('torse', .3); break;
        case 'main': S('brasG', -2.5 + sin(t * 9) * .4, 0, .6); S('brasD', -2.5 - sin(t * 8) * .4, 0, -.6); S('jambeG', sin(t * 10) * .9); S('jambeD', -sin(t * 10) * .9); S('tete', -.2, sin(t * 4) * .4); S('torse', 0, 0, sin(t * 3) * .2); rz = sin(t * 2.6) * .22; break;
        case 'ko': rx = -PI / 2; S('brasG', -.4, 0, 1.1); S('brasD', -.2, 0, -1.2); S('jambeG', 0, 0, .3); S('jambeD', 0, 0, -.3); S('tete', 0, sin(t * 2) * .3); break;
        case 'prison': S('tete', .4 + sin(t * .8) * .08, sin(t * .5) * .2); S('torse', .22); S('jambeG', -1.45, 0, .2); S('jambeD', -1.45, 0, -.2); S('brasG', -.8, 0, -.2); S('brasD', -.8, 0, .2); dy = -.23 * (d.taille || 1); break;
        case 'ri': S('brasG', -2.4 + sin(t * 17) * .5, 0, .5); S('brasD', -2.4 + cos(t * 15) * .5, 0, -.5); S('tete', -.4, sin(t * 12) * .3); S('torse', sin(t * 14) * .12, 0, sin(t * 11) * .15); S('jambeG', -1.2 + sin(t * 13) * .4); S('jambeD', -1.2 - sin(t * 13) * .4); dy = -.15 * (d.taille || 1) + Math.abs(sin(t * 14)) * .03; break;
        case 'cri': S('brasG', -.6, 0, 1.2); S('brasD', -.6, 0, -1.2); S('torse', -.3); S('tete', -.45); S('machoire', .5); break;
        case 'etourdi': S('tete', sin(t * 3) * .25, 0, cos(t * 3) * .3); S('torse', sin(t * 3) * .1, 0, cos(t * 3) * .1); rz = cos(t * 3) * .06; break;
        default: S('torse', 0, sin(t * .5) * .06); if (k === 'grognard' || k === 'cabochard') S('brasD', -.15); if (k === 'goinfre') { S('machoire', .1 + sin(t * 1.3) * .1); }
      }
      S('oreilleG', 0, sin(t * 3.3) * .1, sin(t * 2.1) * .12 + a * .2); S('oreilleD', 0, -sin(t * 3.1) * .1, -sin(t * 2.3) * .12 - a * .2); S('barbe', sin(t * 2 + ph) * .06); S('menton', sin(t * 2.3) * .12, 0, sin(t * 1.9) * .1); S('queue', sin(t * 2.2) * .2, 0, sin(t * 1.7) * .4); if (mode !== 'chatouille') { S('tentG', sin(t * 1.6) * .15, 0, sin(t * 1.9) * .22); S('tentD', sin(t * 1.7) * .15, 0, -sin(t * 1.8) * .22); } S('bout2G', sin(t * 2.6) * .3, 0, .2 * sin(t * 2)); S('bout2D', sin(t * 2.4) * .3, 0, -.2 * sin(t * 2.1));
    } else if (k === 'pyrelle') {
      dy = .28 + sin(t * 2.6) * .06; S('flamme', sin(t * 7) * .12 - a * .4, 0, sin(t * 6.1) * .15); S('pointe', sin(t * 9) * .25 - a * .3, 0, sin(t * 8) * .3); S('aileG', 0, sin(t * 26) * .8, sin(t * 26) * .35); S('aileD', 0, -sin(t * 26) * .8, -sin(t * 26) * .35); S('corps', a * .35 + (coup < .3 ? -.4 : 0)); if (mode === 'dort') { dy = .02; sy = .75 + sin(t * 1.6) * .04; } if (mode === 'ko') { dy = 0; rz = 1.5; } if (mode === 'main') rz = sin(t * 12) * .3; if (mode === 'peur') rz = sin(t * 20) * .25;
    } else if (k === 'filandiere') {
      const m2 = mode === 'main' || mode === 'peur' ? 1 : a, pp = mode === 'main' ? t * 12 : ph * 1.6; for (let i = 0; i < 4; i++) for (const [c, s] of [['G', 1], ['D', -1]]) { const q = pp + (i % 2 ? PI : 0) + (s < 0 ? PI : 0); S('patte' + i + c, 0, sin(q) * .35 * m2 * s, Math.max(0, cos(q)) * .4 * m2 * s + sin(t * 1.5 + i) * .02); S('tibia' + i + c, 0, 0, -Math.max(0, cos(q)) * .3 * m2 * s); }
      S('abdomen', sin(t * 1.8) * .05); S('tete', sin(t * 2.2) * .06, sin(t * .9) * .15); if (coup < .5) { S('corps', -.5 * fr); S('patte3G', 0, 0, .9 * fr); S('patte3D', 0, 0, -.9 * fr); dy += .1 * fr; } if (mode === 'dort') { for (let i = 0; i < 4; i++) { S('patte' + i + 'G', 0, 0, .5); S('patte' + i + 'D', 0, 0, -.5); } dy = -.12; } if (mode === 'ko' || mode === 'prison') { rz = mode === 'ko' ? PI : 0; dy = mode === 'ko' ? .5 : -.1; } if (mode === 'danse') ry0 = t * 4;
    }
    // squash et secousses
    if (v.sec > 0) { v.sec -= p.dt; const q = v.sec / .45; sy *= 1 + sin(q * 18) * .28 * q; ry0 += v.tour ? q * q * 7 : 0; } else v.tour = 0;
    const l = 1 - Math.exp(-(mode === 'attaque' || mode === 'creuse' ? 34 : 15) * p.dt), P = v.pose; if (!p.fige) for (let i = 0; i < b.length; i++) P[i] += (b[i] - P[i]) * l;
    const q = p.fige ? 0 : 1 - Math.exp(-12 * p.dt); v.dy = (v.dy ?? dy) + (dy - (v.dy ?? dy)) * q; v.rx = (v.rx ?? rx) + (rx - (v.rx ?? rx)) * q; v.rz = (v.rz ?? rz) + (rz - (v.rz ?? rz)) * q; r.rx = v.rx; r.rz = v.rz; r.sy = sy; v.ry0 = ry0; return v.dy;
  }
}
