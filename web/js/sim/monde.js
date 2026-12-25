// Le monde simulé : grille, salles, économie, objets, sauvegarde. Aucun rendu ici.
import { T, F, TPS, estPiece, SALLES, SALLE_PAR_ID, OR_PAR_CASE, CREATURES, MACHINES, MONUMENTS, SORTS, RECHERCHE, multPv, xpPour, nomAleatoire } from './data.js';
import { Chemins } from './chemin.js';
import { iaTick, blesser, soigner, lancerProjectiles, liberer } from './ia.js';
import { larbinTick, libererTache } from './larbins.js';
import { herosTick, vaguesTick } from './heros.js';
import { rivalTick } from './rival.js';
import { machinesTick } from './pieges.js';
import { courrierTick, vestigesTick } from './courrier.js';

// monuments disponibles selon le dossier
export const monumentsDe = cle => { const k = Object.keys(MONUMENTS), n = +String(cle).slice(1); return cle === 'bac' ? k : n < 2 ? [] : n < 4 ? k.slice(0, 2) : n < 6 ? k.slice(0, 3) : k; };
export const V4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Monde {
  constructor(w, h, graine = 1) {
    this.w = w; this.h = h; this.n = w * h; const n = this.n;
    this.type = new Uint8Array(n).fill(T.TERRE); this.proprio = new Uint8Array(n); this.salle = new Uint8Array(n);
    this.sante = new Float32Array(n).fill(100); this.filon = new Int16Array(n); this.marque = new Uint8Array(n);
    this.vu = new Uint8Array(n); this.bloc = new Uint8Array(n); this.occup = new Int32Array(n);
    this.stock = new Int16Array(n);       // or posé dans chaque case de coffre
    this.projet = new Uint8Array(n);      // salle prévue par le joueur : creusée, revendiquée, puis bâtie toute seule
    this.beau = new Uint8Array(n);        // cases des pièces de prestige
    this.limaces = new Float32Array(n);   // limaces par case de limacière
    this.compoDe = new Int16Array(n).fill(-1); this.compos = []; this.verSalles = 0; this.saleSalles = true;
    this.verTuiles = new Uint32Array(n); this.ver = 1;
    this.portes = new Map(); this.pieges = new Map(); this.monuments = new Map();
    this.ents = []; this.parId = new Map(); this.objets = []; this.projs = []; this.nuages = []; this.rochers = [];
    this.id = 1; this.t = 0; this.tick = 0; this.graine = graine >>> 0 || 1; this.evts = [];
    this.dj = [null, null, null, null]; this.main = []; this.entrees = []; this.gueules = []; this.resa = new Map();
    this.niveau = null; this.drap = {}; this.vagues = []; this.fini = null; this.diff = 1;
    this.stats = { or: 0, tues: 0, perdus: 0, convertis: 0, gifles: 0, creuse: 0, squelettes: 0, comtes: 0, pieges: 0, chef: 0 };
    this.chemins = new Chemins(this);
    this.rng = () => { let t = this.graine += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  // ---------------------------------------------------------------- outils
  idx(x, y) { return Math.floor(y) * this.w + Math.floor(x); }
  dans(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  cx(i) { return i % this.w + .5; } cy(i) { return Math.floor(i / this.w) + .5; }
  solide(i) { return this.type[i] <= T.GEMME; }
  emet(t, o) { this.evts.push(o ? Object.assign(o, { t }) : { t }); if (this.evts.length > 600) this.evts.splice(0, 200); }
  touche(i) { this.verTuiles[i] = ++this.ver; }
  voisins4(i) { const r = [], x = i % this.w, y = (i / this.w) | 0; if (x < this.w - 1) r.push(i + 1); if (x) r.push(i - 1); if (y < this.h - 1) r.push(i + this.w); if (y) r.push(i - this.w); return r; }
  poser(i, type) { this.type[i] = type; this.sante[i] = type === T.OR ? 180 : type === T.GEMME ? 260 : 100; if (type === T.OR && !this.filon[i]) this.filon[i] = 800; this.touche(i); }

  creerDonjon(f, x, y, { or = 1500, braise = 400, pv = 1500, larbins = 4 } = {}) {
    const d = this.dj[f] = { f, or, braise, braiseMax: 3000, reserveMax: 1500, coeur: { x: x + .5, y: y + .5, pv, max: pv }, salles: [], sorts: [], machines: [], recherche: [], enCours: null, points: 0,
      plans: [], paie: 200, periodePaie: 200, ralliement: null, popMax: 14, gen: 0, nivSort: {}, dettes: 0, dernierRecru: 0 };
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const i = (y + dy) * this.w + x + dx; this.poser(i, T.SOL); this.proprio[i] = f; this.salle[i] = 1; this.bloc[i] = Math.abs(dx) <= 1 && Math.abs(dy) <= 1 ? 1 : 0;
    }
    this.saleSalles = true;
    for (let k = 0; k < larbins; k++) this.creer('larbin', f, x + .5 + (k % 2 ? 1.9 : -1.9), y + .5 + (k < 2 ? 1.2 : -1.2) * (1 + (k >> 2)) * .8);
    return d;
  }
  creerGueule(x, y, f = 0) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = (y + dy) * this.w + x + dx; this.poser(i, T.SOL); this.proprio[i] = f; this.salle[i] = 2; }
    this.gueules.push({ x: x + .5, y: y + .5, f, t: 6 }); this.saleSalles = true;
  }
  creer(kind, f, x, y, niv = 1) {
    const d = CREATURES[kind];
    const c = { id: this.id++, k: kind, f, x, y, px: x, py: y, dir: this.rng() * 6.28, niv, xp: 0, pv: 0, pvMax: 0, etat: 'libre', t: 0, chemin: null, cible: 0, tache: null,
      faim: this.rng() * 25, fatigue: this.rng() * 25, humeur: 75, du: 0, lit: -1, poste: null, cd: 0, cds: 2, effets: {}, sac: 0, ox: (this.rng() - .5) * .44, oy: (this.rng() - .5) * .44, nom: nomAleatoire(kind, this.rng), ne: this.t, vic: 0, gifle: 0 };
    c.dur = (f === F.HEROS || f === F.RIVAL) && kind !== 'larbin' ? this.diff : 1; c.pvMax = c.pv = Math.round(d.pv * multPv(niv) * c.dur); if (d.ephemere) c.fin = this.t + d.ephemere;
    if (d.heros && f === F.HEROS) c.etat = 'mission';
    this.ents.push(c); this.parId.set(c.id, c); this.emet('naissance', { id: c.id, k: kind, f, x, y }); return c;
  }
  durcir(v) { this.diff = v; for (const c of this.ents) if (c.k !== 'larbin' && (c.f === F.HEROS || c.f === F.RIVAL)) { c.dur = v; c.pvMax = c.pv = Math.round(CREATURES[c.k].pv * multPv(c.niv) * v); } }
  retirer(c) { liberer(this, c); libererTache(this, c); if (c.lit >= 0) c.lit = -1; c.mort = true; this.parId.delete(c.id); const i = this.ents.indexOf(c); if (i >= 0) this.ents.splice(i, 1); const k = this.main.indexOf(c.id); if (k >= 0) this.main.splice(k, 1); }
  de(f, filtre) { const r = []; for (const c of this.ents) if (c.f === f && !c.prison && (!filtre || filtre(c))) r.push(c); return r; }
  larbins(f) { return this.de(f, c => c.k === 'larbin'); }
  monstres(f) { return this.de(f, c => c.k !== 'larbin' && c.k !== 'huissier'); }

  // ---------------------------------------------------------------- or
  orTotal(f) { const d = this.dj[f]; if (!d) return 0; let s = d.or; for (const c of this.compos) if (c.f === f && c.type === 3) for (const i of c.cases) s += this.stock[i]; return Math.floor(s); }
  capaciteOr(f) { return this.dj[f].reserveMax + this.cases(f, 'coffre') * OR_PAR_CASE; }
  depenser(f, n) {
    if (this.orTotal(f) < n) return false; const d = this.dj[f];
    for (const c of this.compos) if (n > 0 && c.f === f && c.type === 3) for (const i of c.cases) { const p = Math.min(n, this.stock[i]); if (p) { this.stock[i] -= p; n -= p; this.touche(i); } if (n <= 0) break; }
    if (n > 0) d.or -= n; return true;
  }
  crediter(f, n) { // renvoie ce qui n'a pas pu être rangé
    const d = this.dj[f]; if (f === F.JOUEUR) this.stats.or += n;
    const p = Math.min(n, Math.max(0, d.reserveMax - d.or)); d.or += p; n -= p;
    for (const c of this.compos) if (n > 0 && c.f === f && c.type === 3) for (const i of c.cases) { const q = Math.min(n, OR_PAR_CASE - this.stock[i]); if (q > 0) { this.stock[i] += q; n -= q; this.touche(i); } if (n <= 0) break; }
    return n;
  }
  // ---------------------------------------------------------------- salles
  recalculerSalles() {
    this.saleSalles = false; this.compos = []; this.compoDe.fill(-1); this.verSalles++;
    for (let i = 0; i < this.n; i++) {
      const s = this.salle[i]; if (!s || this.compoDe[i] >= 0) continue;
      const f = this.proprio[i], c = { id: this.compos.length, type: s, cle: SALLE_PAR_ID[s].cle, f, cases: [], eff: 1, x: 0, y: 0 }, pile = [i]; this.compoDe[i] = c.id; let murs = 0, bord = 0;
      while (pile.length) {
        const j = pile.pop(); c.cases.push(j); c.x += this.cx(j); c.y += this.cy(j);
        for (const k of this.voisins4(j)) {
          if (this.salle[k] === s && this.proprio[k] === f) { if (this.compoDe[k] < 0) { this.compoDe[k] = c.id; pile.push(k); } }
          else { bord++; if ((this.solide(k) && (this.proprio[k] === f || this.type[k] === T.ROC)) || this.portes.get(k)?.etat === 'pret') murs++; }
        }
      }
      c.x /= c.cases.length; c.y /= c.cases.length; c.murs = bord ? murs / bord : 0; c.eff = .75 + .5 * c.murs + Math.min(.25, c.cases.length * .01);
      c.prestige = estPiece(s) && c.cases.length >= 9 && c.murs >= .8; c.etoiles = c.prestige ? 3 : c.eff >= 1.05 ? 2 : 1; if (c.prestige) c.eff += .1;
      c.cases.sort((a, b) => a - b); this.compos.push(c);
      if (c.prestige && f === F.JOUEUR && !c.cases.some(j => this.beau[j])) this.emet('prestige', { f, cle: c.cle, i: c.cases[c.cases.length >> 1], n: c.cases.length });
      for (const j of c.cases) if (this.beau[j] !== +c.prestige) { this.beau[j] = +c.prestige; this.touche(j); }
    }
  }
  cases(f, cle) { const id = SALLES[cle].id; let s = 0; for (const c of this.compos) if (c.f === f && c.type === id) s += c.cases.length; return s; }
  compo(i) { const k = this.compoDe[i]; return k >= 0 ? this.compos[k] : null; }
  salleDe(f, cle) { const id = SALLES[cle].id; return this.compos.filter(c => c.f === f && c.type === id); }
  peutBatir(f, cle, i) {
    if (this.salle[i]) return false;
    if (cle === 'pont') {
      if (this.type[i] !== T.EAU && this.type[i] !== T.LAVE) return false;
      return this.voisins4(i).some(j => this.proprio[j] === f && !this.solide(j));
    }
    return this.type[i] === T.SOL && this.proprio[i] === f && !this.bloc[i] && !this.portes.has(i) && !this.pieges.has(i);
  }
  batir(f, cle, cases) {
    const s = SALLES[cle]; let n = 0, reste = [...cases], prog = true;
    if (s.fixe || !this.dj[f].salles.includes(cle)) return 0;
    while (prog && reste.length) { // plusieurs passes : un pont se construit de proche en proche
      prog = false; const suite = [];
      for (const i of reste) {
        if (!this.peutBatir(f, cle, i)) { suite.push(i); continue; }
        if (this.orTotal(f) < s.cout) { reste = []; prog = false; this.emet('fauche', { f }); break; }
        this.depenser(f, s.cout); this.salle[i] = s.id; this.proprio[i] = f; if (cle === 'limaciere') this.limaces[i] = 1; this.touche(i); n++; prog = true;
      }
      if (cle !== 'pont') break; reste = reste.length ? suite : [];
    }
    if (n) { this.recalculerSalles(); this.emet('batir', { f, cle, n, i: cases[cases.length >> 1] }); }
    return n;
  }
  vendre(f, cases) {
    let g = 0, n = 0;
    for (const i of cases) {
      if (f === F.JOUEUR && this.projet[i]) { this.oublier(i); n++; continue; }
      if (this.proprio[i] !== f) continue;
      const mo = this.monuments.get(i); if (mo) { g += MONUMENTS[mo.cle].cout * .5; this.monuments.delete(i); this.bloc[i] = 0; this.touche(i); n++; continue; }
      const m = this.portes.get(i) || this.pieges.get(i);
      if (m) { g += MACHINES[m.cle].cout * .5; (this.portes.get(i) === m ? this.portes : this.pieges).delete(i); this.objets = this.objets.filter(o => o.plan !== i); this.touche(i); n++; continue; }
      const s = SALLE_PAR_ID[this.salle[i]]; if (!s || s.fixe) continue;
      if (s.cle === 'pont' && this.ents.some(c => this.idx(c.x, c.y) === i && !CREATURES[c.k].vol)) continue;
      g += s.cout * .5 + this.stock[i]; this.stock[i] = 0; this.limaces[i] = 0; this.occup[i] = 0; this.salle[i] = 0; if (s.cle === 'pont') this.proprio[i] = 0; this.touche(i); n++;
    }
    if (n) { this.recalculerSalles(); this.crediter(f, Math.floor(g)); this.emet('vendre', { f, n, g, i: cases[0] }); }
    return n;
  }
  // ---------------------------------------------------------------- plans de salles (joueur)
  peutProjeter(cle, i) {
    const s = SALLES[cle]; if (s.fixe || cle === 'pont' || !this.dj[1].salles.includes(cle) || this.vu[i] && (this.salle[i] || this.type[i] === T.GEMME)) return false;
    return this.marquable(i) || (this.type[i] === T.SOL && !this.bloc[i] && !this.portes.has(i) && !this.pieges.has(i));
  }
  projeter(cle, cases) {
    let n = 0; for (const i of cases) { if (!this.peutProjeter(cle, i)) continue; this.projet[i] = SALLES[cle].id; if (this.solide(i) || !this.vu[i]) this.marquer(F.JOUEUR, i); n++; }
    if (n) this.projetsTick(); return n;
  }
  oublier(i) { if (!this.projet[i]) return; this.projet[i] = 0; this.marque[i] &= ~2; this.touche(i); }
  projetsTick() { // bâtit ce qui est prêt, dans la limite de la caisse ; efface ce qui se révèle impossible
    const lots = new Map(); let or = this.orTotal(F.JOUEUR), court = 0;
    for (let i = 0; i < this.n; i++) {
      const p = this.projet[i]; if (!p) continue; const cle = SALLE_PAR_ID[p].cle;
      if (this.salle[i] && this.vu[i] || (this.vu[i] && !this.peutProjeter(cle, i))) { this.oublier(i); continue; }
      if (!this.peutBatir(F.JOUEUR, cle, i)) continue;
      if (or < SALLES[cle].cout) { court++; continue; } or -= SALLES[cle].cout; if (!lots.has(cle)) lots.set(cle, []); lots.get(cle).push(i);
    }
    for (const [cle, l] of lots) { for (const i of l) this.projet[i] = 0; this.batir(F.JOUEUR, cle, l); }
    if (court && this.t - (this.drap.projetCourt ?? -99) > 80) { this.drap.projetCourt = this.t; this.emet('projetCourt', { n: court }); }
  }
  // ---------------------------------------------------------------- creusement
  peutMarquer(i) { return this.type[i] >= T.TERRE && this.type[i] <= T.GEMME; }
  // le joueur peut tracer dans l'inconnu : le plan s'efface de lui-même si la case révélée ne se creuse pas
  marquable(i) { const x = i % this.w, y = (i / this.w) | 0; return this.vu[i] ? this.peutMarquer(i) : x > 0 && y > 0 && x < this.w - 1 && y < this.h - 1; }
  marquer(f, i, on = true) {
    const b = 1 << f; if (f === F.JOUEUR && !this.dj[1].ia ? !this.marquable(i) : !this.peutMarquer(i)) return false;
    const avant = this.marque[i] & b; this.marque[i] = on ? this.marque[i] | b : this.marque[i] & ~b;
    if (!on && f === F.JOUEUR) this.projet[i] = 0;
    if (!!avant !== on) { this.touche(i); return true; } return false;
  }
  entamer(i, force, f, c) { // un coup de pioche ; renvoie l'or arraché
    const t = this.type[i]; if (!this.solide(i) || t === T.ROC) return 0;
    let dur = this.proprio[i] && this.proprio[i] !== f ? .3 : 1; let or = 0;
    if (t === T.GEMME) { this.emet('pioche', { i, or: 1, c: c?.id }); return Math.round(force * .32); }
    if (t === T.OR) { or = Math.min(this.filon[i], Math.round(force * .9)); this.filon[i] -= or; }
    this.sante[i] -= force * dur; if (t === T.OR && this.filon[i] > 0 && this.sante[i] < 5) this.sante[i] = 5; if (t === T.OR && this.filon[i] <= 0) this.sante[i] = 0;
    this.emet('pioche', { i, or: t === T.OR ? 1 : 0, c: c?.id });
    if (this.sante[i] <= 0) this.percer(i, f);
    return or;
  }
  percer(i, f) {
    this.type[i] = T.SOL; this.proprio[i] = 0; this.marque[i] = 0; this.sante[i] = 100; this.touche(i); for (const j of this.voisins4(i)) this.touche(j);
    if (f === F.JOUEUR) this.stats.creuse++; this.emet('perce', { i, f }); this.saleSalles = true; this.saleVue = true;
  }
  // ---------------------------------------------------------------- pièges et portes
  peutPiege(f, cle, i) {
    if (this.type[i] !== T.SOL || this.proprio[i] !== f || this.salle[i] || this.bloc[i] || this.portes.has(i) || this.pieges.has(i)) return false;
    if (!MACHINES[cle].porte) return true;
    const w = this.w, h = this.solide(i - 1) && this.solide(i + 1), v = this.solide(i - w) && this.solide(i + w); return h !== v;
  }
  planifier(f, cle, i) {
    const d = MACHINES[cle]; if (!this.dj[f].machines.includes(cle) || !this.peutPiege(f, cle, i)) return false;
    if (!this.depenser(f, d.cout)) { this.emet('fauche', { f }); return false; }
    const m = { cle, f, i, etat: 'plan', prog: 0, cd: 0, porte: !!d.porte, secrete: !!d.secrete, pv: d.pv || 1, pvMax: d.pv || 1, verrou: false, axe: d.porte && this.solide(i - 1) ? 0 : 1, tirs: 0 };
    (d.porte ? this.portes : this.pieges).set(i, m); this.touche(i); this.emet('plan', { f, cle, i }); return true;
  }
  // ---------------------------------------------------------------- monuments
  peutMonument(f, cle, i) { // jamais en travers du passage : les cases libres autour doivent rester reliées entre elles
    if (this.type[i] !== T.SOL || this.proprio[i] !== f || this.salle[i] || this.bloc[i] || this.portes.has(i) || this.pieges.has(i)) return false;
    const V = this.voisins4(i).filter(j => this.type[j] === T.SOL && !this.bloc[j] || this.salle[j] === 15); if (V.some(j => this.portes.has(j))) return false; if (V.length < 2) return true;
    const reste = new Set(V.slice(1)); this.bloc[i] = 1; this.chemins.parcourir(V[0], { f, vol: false, perce: true, sait: true }, 16, j => { reste.delete(j); return !reste.size; }); this.bloc[i] = 0; return !reste.size;
  }
  eriger(f, cle, i) {
    const d = this.dj[f]; if (!(d.monuments || []).includes(cle) || !this.peutMonument(f, cle, i)) return false; if (this.ents.some(c => c.etat !== 'main' && this.idx(c.x, c.y) === i) || this.objets.some(o => this.idx(o.x, o.y) === i)) return false;
    if (!this.depenser(f, MONUMENTS[cle].cout)) { this.emet('fauche', { f }); return false; }
    this.monuments.set(i, { i, cle, f }); this.bloc[i] = 1; this.projet[i] = 0; this.touche(i); if (f === F.JOUEUR) this.stats.monuments = (this.stats.monuments || 0) + 1; this.emet('monument', { f, cle, i }); return true;
  }
  monumentsSeconde() {
    for (const o of this.monuments.values()) { const r = MONUMENTS[o.cle].rayon, x = this.cx(o.i), y = this.cy(o.i); let n = 0;
      for (const c of this.ents) { if (c.prison || c.ko || c.etat === 'main' || Math.abs(c.x - x) > r || Math.hypot(c.x - x, c.y - y) > r) continue; const ami = c.f === o.f;
        if (o.cle === 'totem') { if (!ami) { c.effets.effroi = 1.6; n++; } } else if (!ami) continue;
        else if (o.cle === 'fontaine') { if (c.pv < c.pvMax) { c.pv = Math.min(c.pvMax, c.pv + 3 + c.pvMax * .01); n++; } } else if (c.k !== 'larbin' && c.humeur < 90) c.humeur += o.cle === 'statue' ? .6 : .25; }
      if (n && this.tick % 20 === 0) this.emet('aura', { cle: o.cle, x, y }); }
  }
  // ---------------------------------------------------------------- main du joueur
  peutPrendre(c) { return this.main.length < 8 && !c.mort && c.etat !== 'main' && c.etat !== 'arrive' && c.k !== 'huissier' && ((c.f === F.JOUEUR && !c.ko) || c.prison === F.JOUEUR); }
  prendre(c) {
    if (!this.peutPrendre(c)) return false;
    liberer(this, c); libererTache(this, c); c.etat = 'main'; c.chemin = null; c.cible = 0; this.main.push(c.id); this.emet('prendre', { id: c.id }); return true;
  }
  peutDeposer(c, i) {
    if (this.solide(i) || this.bloc[i]) return false;
    if (c.prison) return this.proprio[i] === F.JOUEUR && (this.salle[i] === 10 || this.salle[i] === 11);
    return this.proprio[i] === F.JOUEUR && (this.type[i] === T.SOL || this.salle[i] === 15);
  }
  deposer(x, y) {
    if (!this.dans(x, y)) return false; const i = this.idx(x, y), c = this.parId.get(this.main[this.main.length - 1]); if (!c || !this.peutDeposer(c, i)) { this.emet('refus', { x, y }); return false; }
    this.main.pop(); c.x = c.px = x; c.y = c.py = y; c.t = .5; c.vic = 0; const s = SALLE_PAR_ID[this.salle[i]];
    if (c.prison) { c.etat = 'prison'; c.t = 0; if (this.salle[i] === 11) { c.persuade = c.persuade || 0; } }
    else {
      c.etat = 'pose'; const trav = CREATURES[c.k].travail;
      if (c.k !== 'larbin') c.poste = s && trav && (trav.includes(s.cle) || s.cle === 'arene' && trav.includes('cogne')) ? s.cle : s && ['limaciere', 'dortoir', 'tripot', 'autel'].includes(s.cle) ? c.poste : null;
      c.envie = s ? s.cle : null; c.ordre = this.t;
    }
    this.emet('deposer', { id: c.id, x, y }); return true;
  }
  gifler(c) {
    if (c.f !== F.JOUEUR && c.prison !== F.JOUEUR) return false; if (c.etat === 'main' || c.k === 'huissier') return false;
    this.stats.gifles++; c.gifle = 14; c.humeur = Math.max(0, c.humeur - (c.k === 'larbin' ? 0 : 4)); this.emet('gifle', { id: c.id, x: c.x, y: c.y, k: c.k });
    if (c.prison) { if (this.salle[this.idx(c.x, c.y)] === 11) c.persuade = (c.persuade || 0) + 3; c.pv -= 2; return true; }
    if (['dort', 'mange', 'flane'].includes(c.etat)) { liberer(this, c); c.etat = 'libre'; c.t = 0; c.fatigue = Math.max(0, c.fatigue - 6); }
    blesser(this, c, c.k === 'larbin' ? 2 : 4, null, true); return true;
  }
  // ---------------------------------------------------------------- sorts
  coutSort(f, k) { const s = SORTS[k]; if (k === 'larbin') return s.cout + Math.max(0, this.larbins(f).length - 3) * 45; return s.cout; }
  peutLancer(f, k, x, y) {
    if (!this.dans(x, y)) return false; const i = this.idx(x, y), c = SORTS[k].cible, d = this.dj[f]; if (!d.sorts.includes(k)) return false;
    if (c === 'partout') return true; if (f === F.JOUEUR && !this.vu[i]) return false;
    if (this.solide(i) || this.bloc[i]) return false;
    if (k === 'larbin' || k === 'huissier') return this.proprio[i] === f && this.type[i] === T.SOL;
    return true;
  }
  lancer(f, k, x, y) {
    const d = this.dj[f], s = SORTS[k];
    if (k === 'ralliement' && d.ralliement && Math.hypot(d.ralliement.x - x, d.ralliement.y - y) < 1.6) { d.ralliement = null; this.emet('ralliementFin', { f }); return true; }
    if (!this.peutLancer(f, k, x, y)) { this.emet('refus', { x, y }); return false; }
    const cout = this.coutSort(f, k); if (d.braise < cout) { this.emet('sansBraise', { f }); return false; }
    d.braise -= cout; const amis = c => c.f === f && !c.prison && !c.ko && c.etat !== 'main', zone = (r, fn) => { for (const c of [...this.ents]) if (Math.hypot(c.x - x, c.y - y) <= r) fn(c); };
    this.emet('sort', { f, k, x, y });
    if (k === 'larbin') this.creer('larbin', f, x, y);
    else if (k === 'huissier') this.creer('huissier', f, x, y, 5);
    else if (k === 'ralliement') { d.ralliement = { x, y, t: this.t }; for (const c of this.monstres(f)) if (['dort', 'mange', 'travail', 'flane', 'va'].includes(c.etat) && c.pv > c.pvMax * .3) { liberer(this, c); c.etat = 'libre'; c.t = 0; } }
    else if (k === 'soin') zone(s.rayon, c => amis(c) && soigner(this, c, s.val + c.pvMax * .25));
    else if (k === 'eclair') zone(s.rayon, c => { if (c.f !== f && !c.prison) { c.effets.etourdi = Math.max(c.effets.etourdi || 0, .8); blesser(this, c, s.val, { f }); } });
    else if (k === 'celerite') zone(s.rayon, c => { if (amis(c)) c.effets.hate = 20; });
    else if (k === 'terreur') zone(s.rayon, c => { if (c.f !== f && !c.prison && !c.ko && !CREATURES[c.k].chef) { c.effets.peur = 7; c.chemin = null; } });
    else if (k === 'oeil') this.reveler(x, y, s.rayon);
    return true;
  }
  reveler(x, y, r) { for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(this.h - 1, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(this.w - 1, x + r); i++) if (Math.hypot(i + .5 - x, j + .5 - y) <= r) { const k = j * this.w + i; if (!this.vu[k]) { this.vu[k] = 1; this.touche(k); if (this.marque[k] & 2 && !this.peutMarquer(k)) this.marque[k] &= ~2; } } this.yeux = this.yeux || []; this.yeux.push({ x, y, r, fin: this.t + 12 }); }
  majVue() {
    const { vu, w, h } = this; this.saleVue = false; const vis = this._vis || (this._vis = new Uint8Array(this.n)); vis.fill(0);
    const voir = (x, y, r) => {
      const a = this.idx(x, y); if (!this.dans(x, y)) return;
      this.chemins.parcourir(a, { f: 1, vol: true, perce: false }, r, i => {
        const cx = i % w, cy = (i / w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h) vis[ny * w + nx] = 1; }
      });
    };
    for (const c of this.ents) if (c.f === F.JOUEUR && !c.prison && c.etat !== 'main') voir(c.x, c.y, c.k === 'pyrelle' ? 7 : 5);
    for (let i = 0; i < this.n; i++) if (this.proprio[i] === F.JOUEUR) { vis[i] = 1; if (!this.solide(i)) { const x = i % w, y = (i / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.dans(x + dx, y + dy)) vis[i + dy * w + dx] = 1; } }
    if (this.yeux) { this.yeux = this.yeux.filter(e => e.fin > this.t); for (const e of this.yeux) for (let i = 0; i < this.n; i++) if (Math.hypot(this.cx(i) - e.x, this.cy(i) - e.y) <= e.r) vis[i] = 1; }
    let ch = false;
    for (let i = 0; i < this.n; i++) { const v = vis[i] ? 2 : vu[i] ? 1 : 0; if (v !== vu[i]) { if (!vu[i]) { this.touche(i); if (this.marque[i] & 2 && !this.peutMarquer(i)) this.marque[i] &= ~2; const s = this.salle[i]; if (s === 2 && this.proprio[i] !== 1 && !this.drap['gueule' + i]) { this.drap['gueule' + i] = 1; this.emet('gueuleVue', { i }); } } vu[i] = v; ch = true; } }
    if (ch) this.verVue = (this.verVue || 0) + 1;
  }
  visible(c) { return this.vu[this.idx(c.x, c.y)] === 2; }

  // ---------------------------------------------------------------- boucle
  pas() {
    if (this.fini) return; const dt = 1 / TPS; this.t += dt; this.tick++;
    if (this.saleSalles) this.recalculerSalles();
    if (this.tick % 5 === 1 || this.saleVue) this.majVue();
    if (this.tick % 5 === 3) this.projetsTick();
    for (const c of this.ents) { c.px = c.x; c.py = c.y; }
    for (const f of [F.JOUEUR, F.RIVAL]) if (this.dj[f]) this.economie(f, dt);
    vaguesTick(this, dt);
    for (const c of [...this.ents]) {
      if (c.mort || c.etat === 'main') continue;
      if (c.k === 'larbin' && !c.prison) larbinTick(this, c, dt); else if (c.f === F.HEROS) herosTick(this, c, dt); else iaTick(this, c, dt);
    }
    machinesTick(this, dt); lancerProjectiles(this, dt); rivalTick(this, dt);
    if (this.tick % TPS === 0) this.seconde();
  }
  economie(f, dt) {
    const d = this.dj[f]; let terr = 0; if (this.tick % 10 === 0 || d.terr === undefined) { for (let i = 0; i < this.n; i++) if (this.proprio[i] === f && !this.solide(i)) terr++; d.terr = terr; }
    d.gen = Math.max(.5, 3 + d.terr * .028 - this.larbins(f).length * .12); d.braise = Math.min(d.braiseMax, d.braise + d.gen * dt);
    if (d.ralliement) { d.braise -= 1.5 * dt; if (d.braise <= 0) { d.braise = 0; d.ralliement = null; this.emet('ralliementFin', { f }); }
        else if (this.tick % 10 === 0) { // l'étendard tombe quand sa troupe est morte : sans cela, chaque recrue irait y mourir seule
          const r = d.ralliement, l = this.monstres(f), D = l.reduce((s, c) => Math.min(s, Math.hypot(c.x - r.x, c.y - r.y)), 1e9);
          if (D < 7) r.tenu = true; else if (r.tenu && D > 13 && l.length < 6) { d.ralliement = null; this.emet('ralliementSeul', { f, x: r.x, y: r.y }); }
        } }
    if (d.coeur.pv < d.coeur.max && this.t - (d.coeur.touche || -99) > 12) d.coeur.pv = Math.min(d.coeur.max, d.coeur.pv + 3 * dt);
    // limaces
    for (const c of this.compos) if (c.f === f && c.type === 5) for (const i of c.cases) if (this.limaces[i] < 1.99) this.limaces[i] = Math.min(1.99, this.limaces[i] + dt * .022 * c.eff);
    // paie
    d.paie -= dt; if (d.paie <= 0) { d.paie = d.periodePaie; let tot = 0; for (const c of this.monstres(f)) { const s = CREATURES[c.k].solde; if (s) { const p = Math.round(s * (1 + .25 * (c.niv - 1))); c.du += p; tot += p; } } if (tot) this.emet('paie', { f, tot }); }
    // recherche
    if (!d.enCours && d.recherche.length) d.enCours = d.recherche[0];
    // recrutement
    for (const g of this.gueules) { const i = this.idx(g.x, g.y); g.f = this.proprio[i]; if (g.f !== f) continue; g.t -= dt; if (g.t <= 0) { g.t = 16 + this.rng() * 8; this.recruter(f, g); } }
  }
  popMax(f) { return this.dj[f].popMax; }
  recruter(f, g) {
    const d = this.dj[f], pop = this.monstres(f), lits = this.cases(f, 'dortoir'), dorm = pop.filter(c => c.k !== 'osselet').length;
    const voulu = f === F.JOUEUR && this.niveau?.objectifs?.find(o => o.type === 'pop' && o.k && !o.fait && CREATURES[o.k].attire && Object.entries(CREATURES[o.k].attire).every(([s, n]) => this.cases(f, s) >= n))?.k; // un objectif d'embauche passe avant tout, même effectif complet
    if (pop.length >= d.popMax && !voulu) { if (f === 1 && !this.drap.popMax) { this.drap.popMax = 1; this.emet('complet', {}); } return; }
    if (dorm >= lits) { if (f === 1 && this.t - (d.avisLit || -99) > 60) { d.avisLit = this.t; this.emet('manqueLits', {}); } return; }
    const cand = []; let tot = 0; const permis = this.niveau?.creatures;
    for (const k in CREATURES) { const c = CREATURES[k]; if (!c.attire || (permis && !permis.includes(k))) continue; if (!Object.entries(c.attire).every(([s, n]) => this.cases(f, s) >= n)) continue; const deja = pop.filter(p => p.k === k).length, p = c.poids / (1 + deja * .7); cand.push([k, p]); tot += p; }
    if (voulu) { cand.length = 0; cand.push([voulu, 1]); tot = 1; }
    if (!cand.length) return; let r = this.rng() * tot, k = cand[0][0]; for (const [kk, p] of cand) { r -= p; if (r <= 0) { k = kk; break; } }
    const c = this.creer(k, f, g.x, g.y); c.etat = 'arrive'; c.t = 1.4; this.emet('recrue', { f, id: c.id, k, x: g.x, y: g.y, neuf: f === 1 && !this.drap['vu_' + k] }); if (f === 1) this.drap['vu_' + k] = 1;
  }
  avancerRecherche(f, pts) {
    const d = this.dj[f]; if (!d.enCours) return; d.points += pts; const but = RECHERCHE[d.enCours] || 200;
    if (d.points >= but) { d.points -= but; const k = d.enCours; d.recherche = d.recherche.filter(x => x !== k); d.enCours = d.recherche[0] || null; this.debloquer(f, k); this.emet('decouverte', { f, k }); }
  }
  debloquer(f, k) { const [t, c] = k.split(':'), l = this.dj[f][t === 'salle' ? 'salles' : t === 'sort' ? 'sorts' : 'machines']; if (!l.includes(c)) l.push(c); }
  gagnerXp(c, n) {
    if (c.niv >= 10 || c.k === 'huissier') return; c.xp += n;
    while (c.niv < 10 && c.xp >= xpPour(c.niv)) { c.xp -= xpPour(c.niv); c.niv++; const d = CREATURES[c.k], r = c.pv / c.pvMax; c.pvMax = Math.round(d.pv * multPv(c.niv) * (c.dur || 1)); c.pv = Math.min(c.pvMax, c.pvMax * r + c.pvMax * .15); this.emet('niveau', { id: c.id, niv: c.niv }); }
  }
  frapperCoeur(f, n, src) {
    const c = this.dj[f].coeur; if (c.pv <= 0) return; c.pv -= n; if (this.t - (c.touche || -99) > 8) this.emet('coeurAttaque', { f }); c.touche = this.t; this.emet('coupCoeur', { f, x: c.x, y: c.y });
    if (c.pv <= 0) {
      c.pv = 0; this.emet('coeurMort', { f, x: c.x, y: c.y });
      if (f === F.JOUEUR) this.terminer(false);
      else { for (const e of [...this.ents]) if (e.f === f) { e.pv = 0; blesser(this, e, 9999, null, true); } this.dj[f].vaincu = true; for (let i = 0; i < this.n; i++) if (this.proprio[i] === f) { this.proprio[i] = 0; if (this.salle[i] > 2 && this.salle[i] !== 15) this.salle[i] = 0; this.touche(i); } this.saleSalles = true; }
    }
  }
  terminer(gagne) { if (!this.fini) { this.fini = gagne ? 'gagne' : 'perdu'; this.emet('fin', { gagne }); } }
  seconde() {
    courrierTick(this); vestigesTick(this); this.monumentsSeconde(); const L = this.niveau; if (!L) return;
    if (L.objectifs?.length) { let tout = true; for (const o of L.objectifs) { const e = this.etatObjectif(o); if (e.ok && !o.fait) { o.fait = true; this.emet('objectif', { o }); } if (!o.fait) tout = false; } if (tout) this.terminer(true); }
    if (L.script) L.script(this);
  }
  etatObjectif(o) {
    const f = F.JOUEUR, d = this.dj[f]; let v = 0, n = o.n || 1;
    switch (o.type) {
      case 'salle': v = this.cases(f, o.salle); break; case 'or': v = this.orTotal(f); break;
      case 'pop': v = this.monstres(f).filter(c => !o.k || c.k === o.k).length; break;
      case 'niveau': v = this.monstres(f).filter(c => c.niv >= o.niv).length; break;
      case 'gueule': v = this.gueules.filter(g => g.f === f).length; break;
      case 'tuer': v = this.stats.tues; break; case 'chef': v = this.stats.chef; break; case 'convertir': v = this.stats.convertis; break; case 'comte': v = this.stats.comtes; break;
      case 'osselet': v = this.stats.squelettes; break; case 'recherche': n = o.n; v = o.n - d.recherche.length; break; case 'pieges': v = [...this.pieges.values(), ...this.portes.values()].filter(m => m.f === f && m.etat === 'pret').length; break;
      case 'vagues': n = this.vaguesTotal || 1; v = n - this.vagues.length - (this.ents.some(c => c.f === F.HEROS && !c.garnison && !c.prison) ? 1 : 0); if (this.drap.vaguesAVenir) v = 0; break;
      case 'garnison': { const r = this.ents.filter(c => c.f === F.HEROS && c.garnison && !c.prison).length; n = this.garnisonTotal || 1; v = n - r; break; }
      case 'rival': v = this.dj[2]?.vaincu ? 1 : 0; break; case 'survivre': v = Math.floor(this.t); break;
    }
    return { v: Math.max(0, Math.min(v, n)), n, ok: v >= n };
  }
  // ---------------------------------------------------------------- sauvegarde
  sauver() {
    const b = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
    const o = { v: 1, w: this.w, h: this.h, g: this.graine, t: this.t, tick: this.tick, id: this.id, A: {} };
    for (const k of ['type', 'proprio', 'salle', 'sante', 'filon', 'marque', 'projet', 'vu', 'bloc', 'stock', 'limaces']) o.A[k] = b(this[k]);
    o.ents = this.ents.map(c => { const r = { ...c }; delete r.chemin; delete r.tache; return r; }); o.objets = this.objets; o.portes = [...this.portes.values()]; o.pieges = [...this.pieges.values()]; o.monuments = [...this.monuments.values()];
    o.dj = this.dj; o.main = this.main; o.entrees = this.entrees; o.gueules = this.gueules; o.drap = this.drap; o.vagues = this.vagues; o.vaguesTotal = this.vaguesTotal; o.garnisonTotal = this.garnisonTotal; o.stats = this.stats; o.niveau = this.niveau?.cle; o.obj = this.niveau?.objectifs?.map(x => !!x.fait); o.opts = this.opts; o.infini = this.infini; o.diff = this.diff; o.courrier = this.courrier; o.coffrets = this.coffrets; o.vestiges = this.vestiges; return o;
  }
  static charger(o, niveau) {
    const m = new Monde(o.w, o.h, o.g), lire = (s, a) => { const x = atob(s), u = new Uint8Array(a.buffer); for (let i = 0; i < x.length; i++) u[i] = x.charCodeAt(i); };
    for (const k in o.A) lire(o.A[k], m[k]); m.t = o.t; m.tick = o.tick; m.id = o.id; m.objets = o.objets || [];
    for (const c of o.ents) { c.tache = null; c.chemin = null; c.porteur = 0; if (c.etat === 'main') { c.etat = 'libre'; const d = o.dj[1].coeur; c.x = d.x + 1.9; c.y = d.y + 1.9; if (c.prison) { c.etat = 'prison'; } } else if (!['prison', 'ko', 'mission', 'garnison', 'fuit'].includes(c.etat)) c.etat = c.f === F.HEROS ? (c.garnison ? 'garnison' : 'mission') : 'libre'; c.lit = -1; m.ents.push(c); m.parId.set(c.id, c); }
    for (const x of m.objets) x.porteur = 0;
    for (const p of o.portes) m.portes.set(p.i, p); for (const p of o.pieges) m.pieges.set(p.i, p); for (const p of o.monuments || []) m.monuments.set(p.i, p); o.dj[1].monuments ||= niveau ? monumentsDe(niveau.cle) : [];
    Object.assign(m, { dj: o.dj, entrees: o.entrees, gueules: o.gueules, drap: o.drap, vagues: o.vagues, vaguesTotal: o.vaguesTotal, garnisonTotal: o.garnisonTotal, stats: o.stats, opts: o.opts, infini: o.infini, diff: o.diff || 1, courrier: o.courrier, coffrets: o.coffrets, vestiges: o.vestiges, main: [], niveau });
    niveau?.objectifs?.forEach((x, i) => { x.fait = o.obj?.[i]; }); m.recalculerSalles(); m.evts = []; m.ver = 2; m.verTuiles.fill(2); return m;
  }
}
