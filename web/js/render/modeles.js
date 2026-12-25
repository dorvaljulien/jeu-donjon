// Chargement de modeles.bin et fabrique de maillages articulés.
import * as THREE from '../../vendor/three.module.js';
export const MODELES = {};
export async function chargerModeles(url, progres) {
  const r = await fetch(url); if (!r.ok) throw new Error('modèles introuvables (' + r.status + ')'); let buf;
  if (r.body && progres) { const l = [], lec = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await lec.read(); if (done) break; l.push(value); n += value.length; progres(n); } const u = new Uint8Array(n); let o = 0; for (const x of l) { u.set(x, o); o += x.length; } buf = u.buffer; } else buf = await r.arrayBuffer();
  const nj = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nj))), base = 4 + nj;
  for (const m of meta) {
    let o = base + m.off; const g = new THREE.BufferGeometry(), n = m.nv, al = x => x + (4 - x % 4) % 4;
    g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(buf, o, n * 4), 4, true)); o += n * 8; g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o, n * 4), 4, true)); o += n * 4; g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(buf, o, n * 4), 4, true)); o += n * 4;
    if (m.os.length) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o, n * 4), 4)); o += n * 4; g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o, n * 4), 4, true)); o += n * 4; }
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o, m.ni), 1)); m.geo = g; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .5 / m.ech, 0), 1.6 / m.ech); MODELES[m.nom] = m;
  }
  return MODELES;
}
