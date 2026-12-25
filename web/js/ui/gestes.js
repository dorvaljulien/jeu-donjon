// Les doigts : glisser, pincer, toucher, appuyer longtemps, gifler, tracer un rectangle.
import { T, F, code, SALLES, SORTS, MACHINES, MONUMENTS, PORTES, CREATURES } from '../sim/data.js';
const LONG = 380, SEUIL = 10;

export class Gestes {
  constructor(jeu, el) {
    this.j = jeu; this.el = el; this.p = new Map(); this.g = null; this.vit = null;
    el.addEventListener('pointerdown', e => this.bas(e)); el.addEventListener('pointermove', e => this.bouge(e)); for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, e => this.haut(e, t === 'pointercancel'));
    el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('wheel', e => { e.preventDefault(); if (jeu.mode === 'jeu') this.zoom(Math.exp(e.deltaY * .0012)); }, { passive: false });
    this.touches = new Set(); addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; this.touches.add(e.key); jeu.clavier(e.key); }); addEventListener('keyup', e => this.touches.delete(e.key)); addEventListener('blur', () => this.touches.clear());
  }
  get c() { return this.j.S.c; }
  sol(px, py) { const r = this.j.S.rayon(px, py), t = -r.origin.y / r.direction.y; return t > 0 && t < 90 ? { x: r.origin.x + r.direction.x * t, y: r.origin.z + r.direction.z * t } : null; }
  borner() { const c = this.c, m = this.j.m; c.tx = Math.min(m.w - 1, Math.max(1, c.tx)); c.ty = Math.min(m.h - 1, Math.max(1, c.ty)); c.td = Math.min(19, Math.max(4.6, c.td)); }
  zoom(f) { this.c.td *= f; this.borner(); }
  pan(ax, ay, bx, by) { const a = this.sol(ax, ay), b = this.sol(bx, by); if (!a || !b) return; let dx = a.x - b.x, dy = a.y - b.y; const l = Math.hypot(dx, dy); if (l > 5) { dx *= 5 / l; dy *= 5 / l; } const c = this.c; c.tx += dx; c.ty += dy; this.borner(); c.x = c.tx; c.y = c.ty; this.j.suivi = 0; return [dx, dy]; }
  // ----------------------------------------------------------------
  bas(e) {
    const j = this.j; if (j.mode !== 'jeu') return; try { this.el.setPointerCapture(e.pointerId); } catch { } const q = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp }; this.p.set(e.pointerId, q); this.vit = null; clearTimeout(this.minuteur);
    if (this.p.size === 2) { this.annuler(); const [a, b] = [...this.p.values()]; this.g = { t: 'pince', d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; } if (this.p.size > 2) return;
    if (e.button === 2 || e.button === 1) { this.g = { t: 'tourne', x: q.x }; return; }
    const o = j.outil, pt = j.S.point(q.x, q.y, (o && o.t !== 'creuser') || j.m.main.length); if (o && ['creuser', 'salle', 'vendre'].includes(o.t)) { if (o.t === 'salle' && o.cle !== 'pont') { const p2 = j.S.point(q.x, q.y); if (p2 && j.m.marquable(p2.i)) { this.rect(o.t, p2.i, o.cle, true); return; } } if (pt) this.rect(o.t, pt.i, o.cle); return; } if (o) { this.g = { t: 'vise', pt }; this.viser(pt, q); return; }
    this.g = { t: 'attente', pt, c: j.S.creatureSous(q.x, q.y, null, j.m.main.length ? 18 : e.pointerType === 'mouse' ? 24 : 34) }; this.minuteur = setTimeout(() => this.long(q), LONG);
  }
  rect(t, i, cle, plan) { const j = this.j; let on = true; if (t === 'creuser') { const m = j.m; on = !(m.marque[i] & 2); } this.g = { t: 'rect', q: t, cle, i0: i, i1: i, on, plan }; this.apercu(); }
  bouge(e) {
    const j = this.j, q = this.p.get(e.pointerId); if (j.mode !== 'jeu') return; if (!q) { if (e.pointerType === 'mouse') { const pt = j.S.point(e.clientX, e.clientY, true); if (pt && j.m.main.length) { const h = j.S.main; h.suivi = true; h.tx = pt.x; h.tz = pt.y; } if (j.outil && !this.g) { if (['piege', 'sort', 'monument'].includes(j.outil.t)) this.viser(pt, { x: e.clientX, y: e.clientY }); } } return; }
    const px = q.x, py = q.y; q.x = e.clientX; q.y = e.clientY; const g = this.g; if (!g) return;
    if (g.t === 'pince') { if (this.p.size < 2) return; const [a, b] = [...this.p.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; this.pan(g.x, g.y, x, y); if (d > 20) this.zoom(g.d / d); let da = an - g.a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; g.da = (g.da || 0) + da; if (g.tw || Math.abs(g.da) > .2) { g.tw = 1; this.c.tyaw += da; } g.d = d; g.a = an; g.x = x; g.y = y; return; }
    if (g.t === 'tourne') { this.c.tyaw -= (q.x - px) * .008; return; }
    if (g.t === 'attente' && Math.hypot(q.x - q.x0, q.y - q.y0) > SEUIL) { clearTimeout(this.minuteur); g.t = 'pan'; }
    if (g.t === 'pan') { const d = this.pan(px, py, q.x, q.y), t = e.timeStamp, dt = Math.max(4, t - (g.tm || t - 16)); g.tm = t; if (d) { const k = .5, v = g.v || [0, 0]; g.v = [v[0] * (1 - k) + d[0] / dt * k, v[1] * (1 - k) + d[1] / dt * k]; } }
    if (g.t === 'rect') { const pt = j.S.point(q.x, q.y, g.q !== 'creuser' && !g.plan); g.px = q; if (pt && pt.i !== g.i1) { g.i1 = pt.i; this.apercu(); j.A.jouer('clic'); } else this.mesure(); }
    if (g.t === 'vise') { g.pt = j.S.point(q.x, q.y, true); this.viser(g.pt, q); }
  }
  haut(e, annule) {
    const j = this.j, q = this.p.get(e.pointerId); if (!q) return; this.p.delete(e.pointerId); clearTimeout(this.minuteur); const g = this.g; if (!g) return; if (g.t === 'pince') { if (!this.p.size) this.g = null; else { const r = [...this.p.values()][0]; this.g = { t: 'pan' }; r.t0 = 0; } return; } this.g = null; if (annule) { this.nettoyer(); return; }
    const dt = e.timeStamp - q.t0, l = Math.hypot(q.x - q.x0, q.y - q.y0);
    if (g.t === 'pan') { const c = g.c; if (c && dt < 300 && l > 26 && !c.mort && (c.f === 1 || c.prison === 1)) { j.m.gifler(c); j.vibrer(25); return; } if (g.v && e.timeStamp - g.tm < 60) this.vit = g.v.map(v => v * 16); return; }
    if (g.t === 'attente') j.toucher(g.pt, g.c && !g.c.mort ? g.c : null, q); if (g.t === 'rect') this.appliquer(g); if (g.t === 'vise' && g.pt) j.poser(g.pt); this.nettoyer();
  }
  long(q) {
    const g = this.g, j = this.j; if (!g || g.t !== 'attente') return; const { pt, c } = g, m = j.m; j.vibrer(15); if (c) { this.g = null; j.H.fiche(c); return; } if (!pt) return; if (m.main.length) { this.g = null; j.toutLacher(pt); return; }
    if (m.marquable(pt.i)) { this.rect('creuser', pt.i); this.g.px = q; return; } this.g = null; j.renseigner(pt);
  }
  annuler() { clearTimeout(this.minuteur); this.g = null; this.nettoyer(); }
  nettoyer() { this.j.sel = null; this.j.H.mesure(null); }
  // ---------------------------------------------------------------- aperçus
  cases(g) { const m = this.j.m, a = g.i0, b = g.i1, r = [], x0 = Math.min(a % m.w, b % m.w), x1 = Math.max(a % m.w, b % m.w), y0 = Math.min(a / m.w | 0, b / m.w | 0), y1 = Math.max(a / m.w | 0, b / m.w | 0); g.l = x1 - x0 + 1; g.h = y1 - y0 + 1; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) r.push(y * m.w + x); return r; }
  apercu() {
    const g = this.g, m = this.j.m, s = new Map(), L = this.cases(g); g.n = 0; g.cout = 0; g.ok = [];
    if (g.q === 'creuser') for (const i of L) { if (m.marquable(i)) { s.set(i, g.on ? 8 : 4); g.n++; g.ok.push(i); } }
    else if (g.q === 'salle' && g.plan) { const S = SALLES[g.cle]; for (const i of L) if (m.peutProjeter(g.cle, i)) { s.set(i, code(S.id) << 4); g.n++; g.cout += S.cout; g.ok.push(i); } else s.set(i, 4); }
    else if (g.q === 'salle') {
      const c = SALLES[g.cle].cout, or = m.orTotal(1); let ok = new Set(L.filter(i => m.peutBatir(1, g.cle, i))); if (g.cle === 'pont') { const file = [...ok], dans = new Set(L); while (file.length) for (const k of m.voisins4(file.pop())) if (dans.has(k) && !ok.has(k) && !m.salle[k] && (m.type[k] === T.EAU || m.type[k] === T.LAVE)) { ok.add(k); file.push(k); } }
      for (const i of L) if (ok.has(i) && g.cout + c <= or) { s.set(i, 2); g.n++; g.cout += c; g.ok.push(i); } else { s.set(i, 4); if (ok.has(i)) g.court = true; }
    } else for (const i of L) { const r = m.salle[i], v = m.proprio[i] === 1 && (m.portes.has(i) || m.pieges.has(i) || m.monuments.has(i) || (r > 2)) || m.projet[i]; if (v) { s.set(i, 8); g.n++; g.ok.push(i); } }
    this.j.sel = s; this.mesure();
  }
  mesure() { const g = this.g, p = g.px || [...this.p.values()][0]; if (!g || !p) return; const t = g.q === 'creuser' ? `${g.on ? 'Creuser' : 'Annuler'} ${g.n}` : g.q === 'salle' ? `${g.plan ? 'Plan ' : ''}${g.l} × ${g.h} · ${g.cout} or` : `Vendre ${g.n}`; this.j.H.mesure(t, p.x, p.y, !g.n); }
  appliquer(g) {
    const j = this.j, m = j.m; if (g.q === 'creuser') { let n = 0; for (const i of g.ok) if (m.marquer(1, i, g.on)) n++; if (n) { j.A.jouer('plan'); const c = g.i1; j.S.geste('pointe', m.cx(c), m.cy(c)); } }
    else if (g.q === 'salle' && g.plan) { const n = m.projeter(g.cle, g.ok); if (!n) { j.A.jouer('non'); return; } j.A.jouer('plan'); j.vibrer(20); j.S.geste('pointe', m.cx(g.i1), m.cy(g.i1)); const s = new Set(g.ok), relie = g.ok.some(i => m.voisins4(i).some(k => !s.has(k) && m.vu[k] && (!m.solide(k) || m.marque[k] & 2))); if (!relie) j.H.avis('Joli plan, mais aucun tunnel n’y mène. Creusez-en un, vos Larbins feront le reste.'); else if (!m.drap.plan1) { m.drap.plan1 = 1; j.H.avis('Plan enregistré. Vos Larbins creusent, revendiquent, et la salle se bâtit toute seule. L’or part à mesure.'); } }
    else if (g.q === 'salle') { if (!g.n) { j.A.jouer('non'); if (g.court) j.H.fauche(); else j.H.avis(g.cle === 'pont' ? 'Un Pont part d’une rive à vous et se pose sur l’eau ou la lave.' : 'Ces cases ne sont pas libres. Il faut du sol creusé et revendiqué par vos Larbins.'); return; } const av = m.orTotal(1), n = m.batir(1, g.cle, g.ok); if (n) { j.vibrer(20); j.H.annulable(g.ok.filter(i => m.salle[i] === SALLES[g.cle].id), av - m.orTotal(1)); } }
    else if (g.n) m.vendre(1, g.ok);
  }
  viser(pt, p) {
    const j = this.j, o = j.outil, m = j.m; if (!pt) { j.sel = null; j.H.mesure(null); return; } const s = new Map(); let ok;
    if (o.t === 'monument') { ok = m.peutMonument(1, o.cle, pt.i); const r = MONUMENTS[o.cle].rayon; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const k = pt.i + y * m.w + x; if (ok && k >= 0 && k < m.n && Math.hypot(x, y) <= r && !m.solide(k)) s.set(k, 8); } s.set(pt.i, ok ? 2 : 4); j.sel = s; j.H.mesure(ok ? MONUMENTS[o.cle].cout + ' or' : m.type[pt.i] === T.SOL && m.proprio[pt.i] === 1 && !m.salle[pt.i] ? 'Gênerait le passage' : 'Sur votre sol nu', p.x, p.y, !ok); return; }
    if (o.t === 'piege') { ok = m.peutPiege(1, o.cle, pt.i); s.set(pt.i, ok ? 2 : 4); const r = MACHINES[o.cle].rayon; if (ok && r > 1.4) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const k = pt.i + y * m.w + x; if ((x || y) && k >= 0 && k < m.n && Math.hypot(x, y) <= r + .2 && !m.solide(k)) s.set(k, 8); } }
    else { ok = m.peutLancer(1, o.cle, pt.x, pt.y) && m.dj[1].braise >= m.coutSort(1, o.cle); const r = SORTS[o.cle].rayon || .1; for (let y = Math.floor(pt.y - r); y <= pt.y + r; y++) for (let x = Math.floor(pt.x - r); x <= pt.x + r; x++) if (m.dans(x, y) && (Math.hypot(x + .5 - pt.x, y + .5 - pt.y) <= r + .1 || y * m.w + x === pt.i)) { const k = y * m.w + x; if (!m.solide(k) || o.cle === 'oeil') s.set(k, ok ? 2 : 4); } }
    j.sel = s; j.H.mesure(ok ? (o.t === 'piege' ? MACHINES[o.cle].cout + ' or' : m.coutSort(1, o.cle) + ' braise') : o.t === 'piege' && PORTES[o.cle] ? 'Entre deux murs' : 'Pas ici', p.x, p.y, !ok);
  }
  image(dt) {
    const c = this.c, k = this.touches; if (this.vit) { c.tx += this.vit[0] * dt * 60; c.ty += this.vit[1] * dt * 60; const f = Math.exp(-5.5 * dt); this.vit[0] *= f; this.vit[1] *= f; this.borner(); c.x = c.tx; c.y = c.ty; if (Math.hypot(...this.vit) < .002) this.vit = null; }
    let dx = 0, dy = 0; if (k.has('ArrowLeft') || k.has('q')) dx--; if (k.has('ArrowRight') || k.has('d')) dx++; if (k.has('ArrowUp') || k.has('z')) dy--; if (k.has('ArrowDown') || k.has('s')) dy++; if (k.has('a')) c.tyaw += dt * 1.6; if (k.has('e')) c.tyaw -= dt * 1.6;
    const g = this.g; if (g?.t === 'rect' && g.px && g.i0 !== g.i1) { const w = innerWidth, h = innerHeight, p = g.px; if (p.x < 26) dx--; if (p.x > w - 26) dx++; if (p.y < 26) dy--; if (p.y > h - 22) dy++; if (dx || dy) { const pt = this.j.S.point(p.x, p.y, g.q !== 'creuser' && !g.plan); if (pt && pt.i !== g.i1) { g.i1 = pt.i; this.apercu(); } } }
    if (dx || dy) { const v = c.d * 1.1 * dt; c.tx += (dx * Math.cos(c.yaw) + dy * Math.sin(c.yaw)) * v; c.ty += (-dx * Math.sin(c.yaw) + dy * Math.cos(c.yaw)) * v; this.borner(); this.j.suivi = 0; }
  }
}
