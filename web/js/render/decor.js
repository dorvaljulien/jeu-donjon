// Mobilier des salles, torches, or, limaces, pièges, portes, et sources de lumière associées.
import * as THREE from '../../vendor/three.module.js';
import { T, F, PIEGES } from '../sim/data.js';
import { MODELES } from './modeles.js';
import { matDecor } from './materiaux.js';
import { Squelette } from './acteurs.js';
const PI = Math.PI, H = PI / 2, ha = (i, k = 0) => { let n = Math.imul(i + 1 + k * 7919, 374761393); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967295; };
// rayon de l'ombre de contact sous chaque meuble
const OMBRE = { gemme: .5, torche: 0, champi: .2, ossements: .3, stalag: .3, lit: .56, nid: .5, mannequin: .3, pupitre: .4, etagere: .5, enclume: .32, fourneau: .55, ratelier: .4, brasero: .26, cage: .62, pilori: .24, fauteuil: .42, tombe: .46, table: .44, idole: .55, cloture: 0, portail: 0, banniere: 0, cible: 0, enchaine: .2, cierges: .26, roue: .42, tonneau: .28, sacs: .36, m_brasero: .4, m_statue: .52, m_totem: .42, m_fontaine: .58, gong: .4, poteau: .16, gradin: .5 };
// lumière d'ambiance propre à chaque salle
const AMBIANCE = { 3: [1.15, .72, .18], 4: [.95, .42, .2], 5: [.45, .8, .22], 6: [1.15, .38, .16], 7: [.42, .45, 1.15], 8: [1.1, .5, .15], 9: [.6, .72, .85], 10: [.3, .62, .4], 11: [1.1, .3, .75], 12: [.3, .7, .48], 13: [.62, .28, 1.2], 14: [.45, .95, .5], 16: [1.25, .7, .25] };
// 'banniere:2' : la même tenture, aux couleurs du rival (2) ou des héros (3)
function teindre(nom) { const [b, f] = nom.split(':'), M = MODELES[b], geo = M.geo.clone(), a = geo.getAttribute('color'), v = a.array, k = a.itemSize; for (let i = 0; i < v.length; i += k) { const [r, g, b] = [v[i], v[i + 1], v[i + 2]]; if (r > g * 1.8 && r > b * 1.8) { v[i] = f === '3' ? g : g * 1.2; v[i + 1] = f === '3' ? r * .5 : r * .75; v[i + 2] = f === '3' ? Math.min(255, r * 1.15) : r * .45; } } return MODELES[nom] = { ...M, geo }; }
export const COUL = { 0: [.6, .5, .4], 1: [1.0, .56, .22], 2: [.35, .95, .5], 3: [.75, .85, 1.1] };
export class Decor {
  constructor(m, scene) { this.m = m; this.scene = scene; this.lots = {}; this.sources = []; this.flammes = []; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.V = new THREE.Vector3(); this.S = new THREE.Vector3(); this.portes = new Map(); this.fixes = [];
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.instanceCount = 0;
    this.om = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute vec3 o; varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(o.x+position.x*o.z,.03,o.y+position.z*o.z,1.); }', fragmentShader: 'varying vec2 v; void main(){ gl_FragColor=vec4(0.,0.,0.,.6*smoothstep(1.,.35,length(v))); }' })); this.om.frustumCulled = false; this.om.renderOrder = 1; scene.add(this.om);
  }
  ombres() { const l = []; for (const a of this.fixes) { const r = OMBRE[a[0]] ?? .35; if (r) l.push(a[1], a[3], r * (a[5] ?? 1)); } this.om.geometry.setAttribute('o', new THREE.InstancedBufferAttribute(new Float32Array(l), 3)); this.om.geometry.instanceCount = l.length / 3; }
  lot(nom) { let l = this.lots[nom]; if (!l) { const M = MODELES[nom] || teindre(nom), mat = matDecor(); mat.uniforms.ech.value = M.ech; const cap = 32; l = this.lots[nom] = { nom, M, mat, cap, n: 0, me: null }; this.creer(l); } return l; }
  creer(l) { const a = l.me; l.me = new THREE.InstancedMesh(l.M.geo, l.mat, l.cap); l.me.frustumCulled = false; if (a) { l.me.instanceMatrix.array.set(a.instanceMatrix.array); this.scene.remove(a); a.dispose(); } this.scene.add(l.me); }
  mettre(nom, x, y, z, ry = 0, s = 1, rx = 0, rz = 0, sy = s) { const l = this.lot(nom); if (l.n >= l.cap) { l.cap *= 2; this.creer(l); } this.E.set(rx, ry, rz, 'YXZ'); this.Q.setFromEuler(this.E); this.V.set(x, y, z); this.S.set(s, sy, s); this.M.compose(this.V, this.Q, this.S); this.M.toArray(l.me.instanceMatrix.array, l.n++ * 16); }
  // Tout ce qui ne bouge pas : appelé quand le terrain change
  reconstruire() {
    const m = this.m, w = m.w; this.fixes = []; this.sources = []; this.flammes = []; const F_ = this.fixes, add = (...a) => F_.push(a), lum = (x, y, r, c, k = 1) => this.sources.push({ x, y, r, c: c.map(v => v * k) }), fl = (x, y, z, s = 1, c = 0) => this.flammes.push([x, y, z, s, c]);
    const vu = i => m.vu[i] > 0, plein = i => m.solide(i);
    for (let i = 0; i < m.n; i++) {
      if (!vu(i)) continue; const x = m.cx(i), y = m.cy(i), t = m.type[i], f = m.proprio[i], s = m.salle[i], ax = i % w, ay = i / w | 0;
      if (t === T.GEMME) { if (m.voisins4(i).some(j => vu(j) && !plein(j))) lum(x, y, 3.2, [1, .35, 1.1], .7); add('gemme', x, .95, y, ha(i) * 6, .8); continue; }
      if (t === T.LAVE && s !== 15) { if ((ax + ay * 2) % 3 === 0) lum(x, y, 4, [1.5, .5, .12], .8); continue; }
      if (t === T.EAU && s !== 15) { if ((ax + ay * 2) % 5 === 0) lum(x, y, 3.2, [.12, .4, .5], .45); continue; }
      if (plein(i)) continue;
      const mur = []; for (const [dx, dz, a] of [[0, -1, 0], [1, 0, -H], [0, 1, PI], [-1, 0, H]]) { const j = i + dx + dz * w; if (plein(j) && vu(j)) mur.push([dx, dz, a, m.proprio[j] === f && f > 0]); }
      let pris = 0; const porte = m.portes.has(i), pave = (ax + ay) % 2 === 0;
      if (f && !porte) for (const [dx, dz, a, r] of mur) if (r && (dx ? ay : ax) % 4 === 1 && !(s === 1 || s === 2) && ha(i, 5) < .93) { add('torche', x + dx * .47, .52, y + dz * .47, a, 1.15); lum(x + dx * .3, y + dz * .3, 3.9, COUL[f], 1.55); fl(x + dx * .33, .83, y + dz * .33, 1, f); pris = 1; break; }
      if (!f && !s) { const h = ha(i, 1); if (h < .045) { add('champi', x + ha(i, 2) * .5 - .25, 0, y + ha(i, 3) * .5 - .25, h * 90, .9); lum(x, y, 2.6, [.15, .75, .85], .55); } else if (h < .075) add('ossements', x + .1, .02, y, h * 200, .8); else if (h < .15 && mur.length) add('stalag', x + mur[0][0] * .3, -.03, y + mur[0][1] * .3, h * 99, .7 + ha(i, 4) * .6); continue; }
      const dos = mur[0], acc = (nom, d, e = 1) => add(nom, x + dos[0] * d, 0, y + dos[1] * d, dos[2], e); // accroche au mur
      if (f && dos && !porte && (!s || s === 1) && (dos[0] ? ay : ax) % 4 === 3 && dos[3] && ha(i, 6) < .6) pris = add(f === 1 ? 'banniere' : 'banniere:' + f, x + dos[0] * .47, 0, y + dos[1] * .47, dos[2], 1, 0, 0, 1);
      if (f === F.HEROS && !s && !porte && !pris && mur.length && !m.pieges.has(i)) { // les places fortes des héros sont meublées, le long des murs
        const h = ha(i, 11), d = mur[0], pose = (n, k, e) => add(n, x + d[0] * k, 0, y + d[1] * k, d[2], e), col = [0, 1, w, -w, -1].slice(1).some(k => m.portes.has(i + k));
        if (!col) { if (h < .13) pose('ratelier', .36, .9); else if (h < .22) pose('tonneau', .22, .95); else if (h < .29) pose('etagere', .36, .92); else if (h < .35) pose('cible', .46, 1); else if (h < .43) { add('brasero', x + d[0] * .2, 0, y + d[1] * .2, 0, .9); fl(x + d[0] * .2, .58, y + d[1] * .2, 1.2, 3); lum(x, y, 3.6, COUL[3], .8); } else if (h < .48) pose('sacs', .2, .85); }
      }
      switch (s) {
        case 3: if (dos && ha(i, 6) < .3) acc('sacs', .2, .9); break;
        case 4: ha(i, 8) < .5 ? add('lit', x, 0, y, dos ? dos[2] : 0, .98) : add('nid', x, 0, y, ha(i) * 6, 1.05); break;
        case 5: { for (const [dx, dz, a] of [[0, -1, 0], [1, 0, H], [0, 1, 0], [-1, 0, H]]) { const j = i + dx + dz * w; if (m.salle[j] !== 5 && !plein(j) && ha(i, 3 + dx + dz * 2) < .7) add('cloture', x + dx * .46, 0, y + dz * .46, a, 1); } if (ha(i, 1) < .3) { add('champi', x + .28, 0, y - .25, i, .7); lum(x, y, 2.6, [.25, .7, .35], .6); } break; }
        case 6: if (pave) add('mannequin', x, 0, y - .24, 0, 1); else if (dos && dos[3] && ha(i, 6) < .6) acc('cible', .46); break;
        case 7: if (pave) { add('pupitre', x, 0, y - .2, PI, 1); lum(x, y, 2.6, [.95, .65, .35], .5); fl(x - .27, .55, y - .08, .4, 1); } else if (dos) add('etagere', x + dos[0] * .36, 0, y + dos[1] * .36, dos[2], .92); break;
        case 8: if (pave) add('enclume', x, 0, y - .2, .3, 1); else if (dos && ha(i, 2) < .6) { add('fourneau', x + dos[0] * .15, 0, y + dos[1] * .15, dos[2], .9); lum(x - dos[0] * .3, y - dos[1] * .3, 3.6, [1.4, .55, .15], .8); fl(x + dos[0] * .15, 1.15, y + dos[1] * .1, .7, 1); } break;
        case 9: if (dos && ha(i, 2) < .7) add('ratelier', x + dos[0] * .36, 0, y + dos[1] * .36, dos[2], .9); else if (ha(i, 4) < .3) { add('brasero', x + .25, 0, y - .25, 0, .9); fl(x + .25, .58, y - .25, 1.3, f); lum(x, y, 4, COUL[f], .7); } else if (ha(i, 6) < .28) add('tonneau', x - .22, 0, y + .2, ha(i, 7) * 6, .95); break;
        case 10: pave ? add('cage', x, 0, y, 0, 1.02) : dos && dos[3] && ha(i, 6) < .6 ? acc('enchaine', .46, 1.05) : add('pilori', x + .22, 0, y - .3, .2, .8); if (ha(i, 1) < .35) lum(x, y, 2.6, [.4, .7, .45], .45); break;
        case 11: if (!pave) add('fauteuil', x, 0, y - .15, 0, 1); else if (ha(i, 1) < .5) { add('brasero', x + .3, 0, y - .3, 0, .6); lum(x, y, 3, [1.2, .35, .8], .6); fl(x + .3, .38, y - .3, .8, 4); } break;
        case 12: pave ? add('tombe', x, 0, y, ha(i) * .3 - .15, 1) : add('ossements', x, .02, y, ha(i) * 6, .9); if (ha(i, 1) < .3) lum(x, y, 3, [.3, .75, .5], .5); break;
        case 13: if (!pave && ha(i, 6) < .55) { const u = ha(i, 7) * .4 - .2, v = ha(i, 9) * .4 - .2; add('cierges', x + u, 0, y + v, ha(i) * 6, .95); fl(x + u, .4, y + v, .45, 0); lum(x, y, 2.6, [1.1, .6, .3], .5); } break;
        case 14: if (!pave) { if (dos && ha(i, 6) < .5) acc('roue', .3); else if (dos) acc('tonneau', .22, .95); } if (pave) { add('table', x, 0, y - .12, ha(i) * 6, .95); lum(x, y, 2.8, [.9, .75, .35], .45); } break;
        case 16: { const hors = j => m.salle[j] !== 16; if (dos && dos[3]) { if (ha(i, 6) < .72) acc('gradin', .3); } for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (hors(i + a) && hors(i + b * w)) { add('poteau', x + a * .4, 0, y + b * .4, Math.atan2(-a, -b), 1); fl(x + a * .4, .93, y + b * .4, .7, f); lum(x + a * .3, y + b * .3, 3, [1.4, .75, .3], .55); } break; }
      }
    }
    for (const c of m.compos) { if (!c.cases.some(i => vu(i))) continue;
      if (AMBIANCE[c.type]) { const n = c.cases.length, k = Math.max(1, Math.round(n / 9)); for (let q = 0; q < k; q++) { const i = c.cases[Math.floor((q + .5) * n / k)]; if (vu(i)) lum(m.cx(i), m.cy(i), 3.9, AMBIANCE[c.type], .5); } }
      if (c.type === 13) { let b = c.cases[0], bd = 1e9; for (const i of c.cases) { const d = Math.hypot(m.cx(i) - c.x, m.cy(i) - c.y); if (d < bd) { bd = d; b = i; } } add('idole', m.cx(b), 0, m.cy(b) - .2, 0, 1.15); lum(m.cx(b), m.cy(b), 4.5, [.8, .35, 1.4], .8); }
      if (c.type === 16 && c.cases.length > 5) { const i = c.cases.reduce((a, j) => m.cy(j) < m.cy(a) || m.cy(j) === m.cy(a) && Math.abs(m.cx(j) - c.x) < Math.abs(m.cx(a) - c.x) ? j : a); add('gong', m.cx(i), 0, m.cy(i) - .3, 0, 1); }
      if (c.type === 1) { lum(c.x, c.y + 1.9, 7.5, [1.5, .72, .25], 1.1); lum(c.x, c.y - 1.9, 5, COUL[c.f], .8); lum(c.x + 1.9, c.y, 4.5, COUL[c.f], .5); lum(c.x - 1.9, c.y, 4.5, COUL[c.f], .5); }
    }
    for (const c of m.compos) if (c.prestige && c.f === 1) { // salles de prestige : un candélabre dans chaque angle fermé
      let n = 0; for (const i of c.cases) { if (!vu(i) || n >= 8) continue; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (plein(i + a) && plein(i + b * w) && m.type[i + a] && m.type[i + b * w]) { const x = m.cx(i) + a * .36, y = m.cy(i) + b * .36; add('cierges', x, 0, y, ha(i) * 6, .8); fl(x, .36, y, .5, 1); lum(m.cx(i), m.cy(i), 3.2, [1.25, .85, .4], .55); n++; break; } }
    }
    for (const g of m.gueules) if (m.vu[m.idx(g.x, g.y)]) lum(g.x, g.y, 5.5, [1.3, .38, .22], .95);
    for (const o of m.monuments.values()) { const x = m.cx(o.i), y = m.cy(o.i); if (!vu(o.i)) continue; add('m_' + o.cle, x, 0, y, 0, o.cle === 'totem' ? 1.15 : 1.08);
      if (o.cle === 'brasero') { fl(x, .72, y, 2.1, o.f); fl(x + .1, .66, y + .06, 1.3, o.f); lum(x, y, 5.6, [1.5, .78, .3], 1.5); } else if (o.cle === 'fontaine') lum(x, y, 3.6, [1.3, .25, .3], .9); else if (o.cle === 'totem') lum(x, y, 3.4, [1.2, .35, .15], .8); else lum(x, y, 3.8, [1, .85, .6], .8); }
    for (const e of m.entrees) if (m.vu[m.idx(e.x, e.y)]) { add('portail', e.x, 0, e.y, 0, .8); lum(e.x, e.y, 5, [.5, .8, 1.3], .9); }
    this.ombres(); return this.sources;
  }
  image(t, dt, cam) { // chaque image : pose tous les lots
    const m = this.m; for (const n in this.lots) this.lots[n].n = 0; const loin = (x, y) => Math.abs(x - cam.x) > cam.r || Math.abs(y - cam.y) > cam.r;
    for (const a of this.fixes) if (!loin(a[1], a[3])) this.mettre(...a);
    for (const c of m.compos) {
      if (c.type === 3) for (const i of c.cases) { const s = m.stock[i]; if (!s || !m.vu[i]) continue; const x = m.cx(i), y = m.cy(i); this.mettre(s < 70 ? 'or1' : s < 170 ? 'or2' : 'or3', x, .02, y, ha(i) * 6, .8 + .3 * ((s % 100) / 100)); }
      if (c.type === 5) for (const i of c.cases) { if (!m.vu[i]) continue; const n = m.limaces[i]; for (let k = 0; k < 2; k++) { const q = Math.min(1, n - k); if (q <= .15) continue; const a = t * .12 * (k ? 1 : -1) + ha(i, k) * 6, x = m.cx(i) + Math.cos(a) * .27, y = m.cy(i) + Math.sin(a) * .27, o = Math.sin(t * 4 + i + k * 2); this.mettre('limace', x, 0, y, -a + (k ? 0 : PI), 1.15 * q, 0, 0, 1.15 * q * (1 + o * .1)); } }
      if (c.type === 1) { const d = m.dj[c.f]; if (!d || !m.vu[m.idx(d.coeur.x + 1.8, d.coeur.y)]) continue; const q = d.coeur.pv / d.coeur.max, p = 1 + Math.sin(t * (2.2 + (1 - q) * 5)) * .018; if (d.coeur.pv > 0) this.mettre('chaudiere', d.coeur.x + (this.t0 && t - (d.coeur.vt || -9) < .25 ? Math.sin(t * 60) * .04 : 0), 0, d.coeur.y, 0, p, 0, 0, 2 - p); }
    }
    for (const g of m.gueules) if (m.vu[m.idx(g.x, g.y)]) this.mettre('gueule', g.x, .15, g.y, 0, 1 + Math.sin(t * 1.4) * .012);
    for (const o of m.objets) { if (o.type === 'corps') continue; const v = m.vu[m.idx(o.x, o.y)]; if (v < 1) continue; if (o.type === 'coffret') this.mettre('coffret', o.x, .02 + Math.abs(Math.sin(t * 1.7 + o.id)) * .05, o.y, Math.sin(t * .8 + o.id) * .35, 1.05); else if (o.type === 'or') this.mettre(o.n < 60 ? 'or1' : 'or2', o.x, .01, o.y, o.id, .75); else { const p = o.porteur && m.parId.get(o.porteur); this.mettre('caisse', p && p.portee ? p.vx ?? o.x : o.x, p && p.portee ? .55 : 0, p && p.portee ? p.vy ?? o.y : o.y, o.id, .8); } }
    for (const p of m.pieges.values()) { if (!m.vu[p.i] || (p.f !== 1 && p.etat === 'pret' && p.tirs === 0 && !['alarme', 'crachefeu', 'foudre', 'gel'].includes(p.cle))) continue; const x = m.cx(p.i), y = m.cy(p.i); if (p.etat !== 'pret') { this.fantome('p_' + p.cle, x, y, 0); continue; } const d = m.t - (p.coup ?? -99); const vis = PIEGES[p.cle].cd > 0 ? p.cd / PIEGES[p.cle].cd : 0; if (p.cle === 'rocher' && vis > .1) { this.mettre('p_pics', x, -.05, y, 0, .7); continue; } const h = p.cle === 'ressort' && d < .4 ? .35 * (1 - d / .4) : 0; this.mettre('p_' + p.cle, x, h, y, p.cle === 'foudre' ? t : 0, 1); if (p.cle === 'pics' && d < .9) this.mettre('p_picsleves', x, .03, y, 0, 1, 0, 0, d < .12 ? d / .12 : 1 - (d - .12) / .78); }
    for (const r of m.rochers) this.mettre('p_rocher', r.x, .02, r.y, Math.atan2(r.a, r.b), 1, r.t * 9 % (2 * PI));
    for (const p of m.portes.values()) { if (!m.vu[p.i]) continue; const x = m.cx(p.i), y = m.cy(p.i); if (p.etat !== 'pret') { this.fantome('d_' + p.cle, x, y, p.axe ? H : 0); continue; } let o = this.portes.get(p) || 0, pres = false; for (const c of m.ents) if (c.f === p.f && !c.prison && c.etat !== 'main' && Math.abs(c.x - x) < .95 && Math.abs(c.y - y) < .95) { pres = true; break; } o += ((pres && !p.verrou ? 1 : 0) - o) * Math.min(1, dt * 8); this.portes.set(p, o); this.porte(p, x, y, o); }
    for (const n in this.lots) { const l = this.lots[n]; l.me.count = l.n; l.me.visible = l.n > 0; l.me.instanceMatrix.needsUpdate = true; if (l.fan) l.fan.visible = false; }
    if (this.fans) { for (const f of this.fans) f.v--; for (const f of this.fans) f.me.visible = f.v > 0; }
  }
  porte(p, x, y, o) { // portes : squelette à deux os -> deux maillages simples
    const nom = 'd_' + p.cle; let l = (this.dp || (this.dp = new Map())).get(p); if (!l) { l = { gr: new THREE.Group() }; const g = this.couper(nom); l.gr.add(new THREE.Mesh(g.cadre, g.mat), l.b = new THREE.Group()); l.b.position.x = -.38; l.b.add(new THREE.Mesh(g.battant, g.mat)); l.b.children[0].position.x = .38; l.gr.position.set(x, 0, y); l.gr.rotation.y = p.axe ? H : 0; this.scene.add(l.gr); this.dp.set(p, l); } l.b.rotation.y = -o * 1.45; l.gr.visible = true;
  }
  purgerPortes() { if (this.dp) for (const [p, l] of this.dp) if (this.m.portes.get(p.i) !== p) { this.scene.remove(l.gr); this.dp.delete(p); } }
  couper(nom) { const c = this.cp || (this.cp = {}); if (c[nom]) return c[nom]; const M = MODELES[nom], g = M.geo, si = g.getAttribute('skinIndex').array, sw = g.getAttribute('skinWeight').array, idx = g.index.array, A = [], B = []; for (let i = 0; i < idx.length; i += 3) { const v = idx[i]; let k = 0, w = 0; for (let q = 0; q < 4; q++) if (sw[v * 4 + q] > w) { w = sw[v * 4 + q]; k = si[v * 4 + q]; } (k ? B : A).push(idx[i], idx[i + 1], idx[i + 2]); } const f = l => { const q = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'color']) q.setAttribute(a, g.getAttribute(a)); q.setIndex(l); q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .5, 0), 3); return q; }; const mat = matDecor(); mat.uniforms.ech.value = M.ech; return c[nom] = { cadre: f(A), battant: f(B), mat }; }
  fantome(nom, x, y, ry) { const F_ = this.fans || (this.fans = []); let f = F_.find(f => f.nom === nom && f.x === x && f.y === y); if (!f) { const mat = matDecor({ alpha: .45 }); mat.uniforms.ech.value = MODELES[nom].ech; mat.uniforms.teinte.value.set(.25, .7, 1, .6); f = { nom, x, y, me: new THREE.Mesh(MODELES[nom].geo, mat), v: 0 }; f.me.position.set(x, .01, y); f.me.rotation.y = ry; f.me.frustumCulled = false; this.scene.add(f.me); F_.push(f); } f.v = 2; }
}
