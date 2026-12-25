// Chef d'orchestre : chargement, boucle, sauvegarde, liaison entre simulation, rendu, sons et interface.
import { T, F, TPS, SALLE_PAR_ID, CREATURES, OR_PAR_CASE, MONUMENTS } from './sim/data.js'; import { Monde } from './sim/monde.js'; import { NIVEAUX, ouvrirNiveau, ouvrirBac, retrouver } from './sim/niveaux.js'; import { initRival } from './sim/rival.js'; import { ouvrirCoffret, lettre } from './sim/courrier.js'; import { DISTINCTIONS, noter } from './ui/distinctions.js';
import { chargerModeles } from './render/modeles.js'; import { texturesTableau, U } from './render/materiaux.js'; import { Scene } from './render/scene.js';
import { Audio, sonPour } from './audio.js'; import { Greffier } from './ui/greffier.js'; import { Hud } from './ui/hud.js'; import { Ecrans } from './ui/ecrans.js'; import { Gestes } from './ui/gestes.js';

const memoire = {}; const stock = { lire(k) { try { return JSON.parse(localStorage.getItem(k)) ?? memoire[k] ?? null; } catch { return memoire[k] ?? null; } }, ecrire(k, v) { memoire[k] = v; try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
// Copie des progrès hors du navigateur, quand la page est ouverte dans Claude ; sans effet ailleurs.
const nuage = {
  doc: {}, att: {},
  async ouvrir(vu) { try { const c = window.claude; if (!c?.use) return; const [db, us] = await Promise.all([c.use('db'), c.use('user')]), id = await us?.id?.(); if (!db || !id) return; for (const k of ['progres', 'partie']) this.doc[k] = db.doc(`data/users/${id}/${k}`); for (const k of ['progres', 'partie']) { const s = await this.doc[k].get(); if (s.exists) vu(k, JSON.parse(s.data().json), s.data().date || 0); } this.pret = true; } catch (e) { console.warn('sauvegarde en ligne indisponible', e); } },
  ecrire(k, v) { if (!this.pret || this.occupe?.[k]) { this.att[k] = v; return; } this.occupe = { ...this.occupe, [k]: 1 }; const j = JSON.stringify(v); (j.length > 700000 ? Promise.resolve() : this.doc[k].set({ json: j, date: Date.now() })).catch(e => console.warn(e)).finally(() => { this.occupe[k] = 0; if (k in this.att) { const w = this.att[k]; delete this.att[k]; this.ecrire(k, w); } }); }
};
// Par fetch plutôt que <img> : dans un cadre isolé, une image ordinaire interdirait la lecture des pixels.
const image = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); const b = await r.blob(); try { return await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch { return await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error(u)); i.src = URL.createObjectURL(b); }); } };

class Jeu {
  constructor() {
    this.cv = document.getElementById('vue'); this.reglages = { sons: .8, musique: .45, qualite: 0, vibre: 1, tout: 0, diff: 1, ...stock.lire('malfosse-reglages') }; this.progres = stock.lire('malfosse-progres') || {}; this.A = new Audio(); this.X = new Ecrans(this); this.mode = 'charge'; this.vitesse = 1; this.pause = false; this.gele = false; this.acc = 0; this.sel = null; this.outil = null; this.suivi = 0; this.auto = 1;
  }
  async demarrer() {
    this.X.chargement(.02); try {
      this.S = new Scene(this.cv, { aa: (devicePixelRatio || 1) < 2.5 }); const TOT = 2.96e6; const [, a, b] = await Promise.all([chargerModeles('assets/modeles.json', n => this.X.chargement(Math.min(.75, .05 + n / TOT * .7))), image('assets/sols.webp'), image('assets/reliefs.webp')]); this.X.chargement(.82); const [s, r] = texturesTableau([a, b], 384); U.sols.value = s; U.reliefs.value = r;
    } catch (e) { console.error(e); this.X.erreur(this.S ? 'Le chargement a échoué. La connexion a dû tomber dans un trou.' : 'Votre navigateur refuse la 3D (WebGL 2). Essayez avec Chrome à jour.'); return; }
    this.H = new Hud(this); this.D = new Gestes(this, this.cv); this.appliquerReglages(); this.taille(); addEventListener('resize', () => this.taille()); this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.sauver(); if (this.mode !== 'mort') this.avantPerte = this.mode; this.X.erreur('La carte graphique a rendu l’âme. Votre partie est sauvée.'); this.mode = 'mort'; });
    this.cv.addEventListener('webglcontextrestored', () => setTimeout(() => { // retour de veille : on reprend où l'on en était, en pause
      if (this.mode !== 'mort' || !this.avantPerte) return; const fin = this.m.fini; this.mode = this.avantPerte; this.avantPerte = null; this.der = 0; this.S.lumiere.mt.needsUpdate = this.S.lumiere.bt.needsUpdate = this.S.lumiere.tex.needsUpdate = true;
      if (this.mode === 'jeu' && !fin) this.X.pause(); else this.titre();
    }, 50));
    for (const t of ['visibilitychange', 'pagehide']) document.addEventListener(t, () => { if (document.hidden) { this.sauver(); this.A.pause(true); } else { this.A.pause(false); this.der = 0; } }); addEventListener('pagehide', () => this.sauver());
    nuage.ouvrir((k, v, date) => this.recevoir(k, v, date)); this.X.chargement(.9); await new Promise(r => setTimeout(r, 30)); this.titre(); requestAnimationFrame(t => this.boucle(t));
  }
  taille() { const w = innerWidth, h = innerHeight; if (w && h) this.S.taille(w, h); }
  appliquerReglages() { const R = this.reglages; this.A.regler('sons', R.sons); this.A.regler('musique', R.musique); const q = [this.auto, .55, .8, 1][R.qualite]; if (this.S && this.S.scale !== q) { this.S.scale = q; this.S.qualite = q < .6 ? .5 : 1; this.S.anisotropie?.(q < .6 ? 1 : 4); if (this.S.effets) this.S.effets.qualite = this.S.qualite; this.taille(); } stock.ecrire('malfosse-reglages', R); }
  vibrer(n) { if (this.reglages.vibre) try { navigator.vibrate?.(n); } catch { } }
  pleinEcran() { if (navigator.userAgent.includes('Malfosse/')) return; const e = document.documentElement; try { const p = document.fullscreenElement ? document.exitFullscreen() : e.requestFullscreen?.({ navigationUI: 'hide' }); p?.then?.(() => screen.orientation?.lock?.('landscape')).catch(() => { }); } catch { } }
  // ---------------------------------------------------------------- parties
  titre(muet) {
    this.mode = 'titre'; this.H.montrer(false); this.outil = null; this.sel = null; this.G = new Greffier(); if (!this.decorTitre) { const m = ouvrirBac({ graine: 5, taille: 44, or: 1.8, heros: 60, force: 9, depart: 1, bourse: 5000, rival: 0 }); initRival(m, {}, 1); m.niveau = null; for (let i = 0; i < 2600; i++) { m.pas(); m.evts.length = 0; } this.decorTitre = m; }
    this.m = this.decorTitre; this.S.charger(this.m); this.cam0 = 0; this.cible = null; this.S.c.d = this.S.c.td = 9; this.pause = this.gele = false; if (!muet) this.X.titre();
  }
  lancer(m, cam) { this.m = m; this.G = new Greffier(); this.S.c.tyaw = this.S.c.yaw = 0; this.S.c.d = 17; this.S.c.td = 10.5; this.S.charger(m); if (cam) { Object.assign(this.S.c, { x: cam[0], y: cam[1], tx: cam[0], ty: cam[1], td: cam[2] || 10.5 }); } this.mode = 'jeu'; this.pause = this.gele = false; this.acc = 0; this.finT = 0; this.suivi = 0; this.outil = null; this.sel = null; this.X.vide(); this.H.montrer(true); this.pauser(false); this.nSauve = 20; this.A.demarrer(); if (!document.fullscreenElement && !this.plein && matchMedia('(pointer: coarse)').matches) { this.plein = 1; this.pleinEcran(); } }
  mission(k) { this.lancer(ouvrirNiveau(k, [.7, 1, 1.35][this.reglages.diff])); }
  bac(o) { this.lancer(ouvrirBac(o)); }
  recommencer() { const m = this.m; this.garder(null); m.niveau.cle === 'bac' ? this.bac(m.opts) : this.mission(m.niveau.cle); }
  partie() { const s = stock.lire('malfosse-partie'); return s?.m?.v === 1 ? s : null; }
  continuer() { const s = this.partie(); if (!s) return this.X.titre(); try { const o = JSON.parse(JSON.stringify(s.m)); this.lancer(Monde.charger(o, retrouver(o)), s.c); } catch (e) { console.error(e); this.garder(null); this.titre(); } }
  recevoir(k, v, date) {
    if (k === 'progres') { for (const c in v) { if (c === '_') { const a = this.progres._ ||= {}, b = v._; a.d = { ...b.d, ...a.d }; a.c ||= {}; for (const k in b.c) a.c[k] = Math.max(a.c[k] || 0, b.c[k]); continue; } const a = this.progres[c], b = v[c]; this.progres[c] = { e: Math.max(a?.e || 0, b.e), t: Math.min(a?.t || 1e9, b.t) }; } stock.ecrire('malfosse-progres', this.progres); } else { const l = stock.lire('malfosse-partie'), dl = stock.lire('malfosse-date') || 0; if (this.mode === 'jeu' || dl >= date) return; stock.ecrire('malfosse-partie', v); }
    if (this.mode === 'titre' && this.X.e.querySelector('.titre')) this.X.titre();
  }
  garder(p, loin) { stock.ecrire('malfosse-partie', p); stock.ecrire('malfosse-date', Date.now()); if (loin || p === null) nuage.ecrire('partie', p); }
  sauver(loin = true) { if (this.mode !== 'jeu' || this.m.fini) return; const c = this.S.c; try { this.nAuto = (this.nAuto || 0) + 1; this.garder({ nom: this.m.niveau.nom, c: [c.tx, c.ty, c.td], m: this.m.sauver() }, loin || this.nAuto % 5 === 0); } catch (e) { console.error(e); } }
  quitter() { this.sauver(); this.titre(); }
  suspendre() { this.gele = true; } reprendre() { this.gele = false; this.der = 0; }
  pauser(p) { this.pause = p; this.H.r.querySelector('[data-a=pause]').classList.toggle('on', p); }
  verifier(fin) { // distinctions honorifiques
    if (this.mode !== 'jeu') return; const l = noter(this.progres, this.m, fin); for (const d of l) { this.H.dire({ txt: `Distinction : « ${d.nom} ». ${d.desc}`, urg: .4 }); this.A.jouer('decouverte'); } if (l.length || fin) { stock.ecrire('malfosse-progres', this.progres); nuage.ecrire('progres', this.progres); } this.neuves = (this.neuves || []).concat(l.map(d => d.cle)); return l;
  }
  finir() { const m = this.m, g = m.fini === 'gagne'; let e = 0; if (g && m.niveau.par) { e = 1 + ((m.drap.minCoeur ?? 1) >= .7 ? 1 : 0) + (m.t <= m.niveau.par ? 1 : 0); const P = this.progres, a = P[m.niveau.cle]; P[m.niveau.cle] = { e: Math.max(e, a?.e || 0), t: Math.min(m.t, a?.t || 1e9) }; } const D = this.verifier({ g, e }); this.garder(null); this.gele = true; this.H.montrer(false); this.X.fin(g, e, D); this.A.jouer(g ? 'gagne' : 'fini'); }
  // ---------------------------------------------------------------- actions tactiles
  toucher(pt, c, q) {
    const m = this.m, H = this.H; if (this.H.suivie && !c) H.fermerFiche();
    if (c) { if (m.peutPrendre(c) && !(m.main.length && c.etat === 'combat')) { m.prendre(c); this.vibrer(12); return; } if (!m.main.length) { H.fiche(c); return; } } if (!pt) return; const { i, x, y } = pt;
    if (m.main.length && !m.solide(i)) { if (m.deposer(x, y)) this.vibrer(12); else H.avis(m.parId.get(m.main.at(-1))?.prison ? 'Un prisonnier se dépose aux Oubliettes ou au Salon de persuasion.' : 'On ne lâche ses gens que sur son propre sol. C’est écrit dans le bail.'); return; }
    const bo = m.vu[i] && m.objets.find(o => o.type === 'coffret' && Math.hypot(o.x - x, o.y - y) < .9); if (bo) { const r = ouvrirCoffret(m, bo); if (r) { H.avis(`${r.nom}. ${r.txt}`); this.vibrer(50); } else H.avis('Ce coffret est scellé. Il ne s’ouvrira que sur un sol à vous : laissez vos Larbins revendiquer la case.'); return; }
    if (m.marquable(i)) { const on = !(m.marque[i] & 2); if (m.marquer(1, i, on)) { this.S.geste('pointe', m.cx(i), m.cy(i), 1); this.A.jouer('plan'); } return; }
    const p = m.portes.get(i); if (p && p.f === 1) { p.verrou = !p.verrou; m.touche(i); this.A.jouer('porte'); H.avis(p.etat !== 'pret' ? 'Porte en attente : un Ferrailleur doit la fabriquer à l’Atelier.' : p.verrou ? 'Porte verrouillée. Même vos monstres feront le tour.' : 'Porte ouverte à vos monstres, et à eux seuls.'); return; }
    if (m.type[i] === T.ROC) { this.S.geste('non', x, y); H.avis('De la roche pleine. Aucun Larbin n’a jamais survécu à cette ambition.'); return; } if (m.salle[i] || m.pieges.has(i) || m.monuments.has(i)) this.renseigner(pt);
  }
  toutLacher(pt) { const m = this.m; let n = 0; for (let k = 0; k < 8 && m.main.length; k++) { const a = k * 2.4, r = k ? .55 : 0, x = pt.x + Math.cos(a) * r, y = pt.y + Math.sin(a) * r, c = m.parId.get(m.main.at(-1)); if (m.dans(x, y) && m.peutDeposer(c, m.idx(x, y)) ? m.deposer(x, y) : m.deposer(pt.x, pt.y)) n++; else break; } if (n) this.vibrer(20); }
  renseigner({ i }) {
    const m = this.m, H = this.H, p = m.pieges.get(i) || m.portes.get(i), mo = m.monuments.get(i); if (mo) { H.avis(`${MONUMENTS[mo.cle].nom}. ${MONUMENTS[mo.cle].desc}`); return; } if (p) { H.avis(p.etat === 'pret' ? 'En état de marche. Attention aux doigts.' : 'En commande. Un Ferrailleur doit d’abord le fabriquer à l’Atelier.'); return; } const s = m.compo(i); if (!s) return; const S = SALLE_PAR_ID[s.type], n = s.cases.length; if (s.type === 1) { H.avis(s.f === 1 ? `${S.desc} Elle tient à ${Math.ceil(m.dj[1].coeur.pv / m.dj[1].coeur.max * 100)} %.` : 'La Chaudière d’en face. Il suffirait de la débrancher.'); return; } if (s.type === 2) { H.avis(s.f === 1 ? 'Votre Gueule. Un candidat s’y présente toutes les vingt secondes, s’il reste un lit.' : S.desc); return; }
    H.avis(`${S.nom}, ${n} case${n > 1 ? 's' : ''}, efficacité ${Math.round(s.eff * 100)} %. ${s.type === 3 ? `${s.cases.reduce((a, k) => a + m.stock[k], 0)} pièces rangées sur ${n * OR_PAR_CASE}.` : s.prestige ? 'Salle de prestige : trois étoiles, aucun courant d’air.' : n < 9 ? 'À partir de 9 cases bien closes, elle peut devenir une salle de prestige.' : 'Fermez-la davantage, avec des murs renforcés ou des portes : elle deviendra une salle de prestige.'}`);
  }
  clavier(k) { if (this.mode !== 'jeu') return; const H = this.H, o = { 1: 'creuser', 2: 'salles', 3: 'pieges', 4: 'sorts', 5: 'monstres' }[k]; if (o) H.ouvrir(o); if (k === ' ') this.pauser(!this.pause); if (k === 'Escape') { if (this.X.ouvert) this.X.retourJeu(); else if (H.onglet) H.fermer(); else this.X.pause(); } }
  retour() { // bouton retour d'Android ; faux : l'application peut passer en arrière-plan
    const X = this.X, x = X.e.querySelector('[data-a=x]'); if (x) { x.click(); return true; } if (this.mode !== 'jeu' || this.m.fini) return false; const H = this.H; if (H.suivie) H.fermerFiche(); else if (H.onglet) H.fermer(); else X.pause(); return true;
  }
  poser(pt) { const m = this.m, o = this.outil; if (o.t === 'monument') { if (m.eriger(1, o.cle, pt.i)) { this.vibrer(25); this.S.geste('pointe', pt.x, pt.y); } else { this.A.jouer('non'); this.S.geste('non', pt.x, pt.y); } } else if (o.t === 'piege') { if (!m.peutPiege(1, o.cle, pt.i)) { this.A.jouer('non'); this.S.geste('non', pt.x, pt.y); } else if (m.planifier(1, o.cle, pt.i)) { this.S.geste('pointe', pt.x, pt.y); if (!m.cases(1, 'atelier')) this.H.avis('Commande passée. Il ne manque qu’un Atelier, et un Ferrailleur dedans.'); } } else m.lancer(1, o.cle, pt.x, pt.y); }
  // ---------------------------------------------------------------- événements
  evenements() {
    const m = this.m, S = this.S, L = m.evts; if (!L.length) return; m.evts = []; const jeu = this.mode === 'jeu', H = this.H, cam = S.c;
    for (const e of L) {
      S.evenement(e); if (!jeu) continue; const s = sonPour(e, m); if (s) { let x = e.x, y = e.y; if (x === undefined && e.i !== undefined) { x = m.cx(e.i); y = m.cy(e.i); } if (x === undefined && e.id) { const c = m.parId.get(e.id); if (c) { x = c.x; y = c.y; } } const vu = x === undefined || !m.dans(x, y) || m.vu[m.idx(x, y)] === 2; if (vu) this.A.jouer(s, x, y, cam); }
      if (e.t === 'dit') { H.dire({ txt: e.txt, montre: e.montre, lecon: 1 }); continue; } const g = this.G.evenement(e, m); if (g) H.dire(g); const c = e.id && m.parId.get(e.id);
      if (e.t === 'gifle') H.bulle(c, 'gifle'); else if (e.t === 'piege') H.bulle(m.ents.find(q => q.f !== 1 && Math.hypot(q.x - e.x, q.y - e.y) < 1.3), 'piege'); else if (e.t === 'fauche' && e.f === 1) H.fauche(); else if (e.t === 'objectif') { H.dire({ txt: 'Objectif atteint : ' + e.o.txt.charAt(0).toLowerCase() + e.o.txt.slice(1) + '. Je tamponne.', urg: .5 }); this.A.jouer('decouverte'); this.vibrer(40); } else if (e.t === 'coeurAttaque' && e.f === 1) { H.alerte(); this.vibrer(60); } else if (e.t === 'coupCoeur' && e.f === 1) H.alerte(); else if (e.t === 'deposer' || e.t === 'prendre') H.maj(); else if (e.t === 'converti' || e.t === 'niveau' || e.t === 'coffret') this.verifier(); else if (e.t === 'fin') this.finT = e.gagne ? 2.6 : 3.4;
    }
  }
  // ---------------------------------------------------------------- boucle
  boucle(t) {
    requestAnimationFrame(t => this.boucle(t)); if (document.hidden || this.mode === 'mort') return; const reel = (t - (this.der || t)) / 1000; this.der = t; this.image(Math.min(.1, reel)); this.mesurer(reel);
  }
  image(dt) {
    const m = this.m, S = this.S, titre = this.mode === 'titre'; if (titre && this.X.e.firstChild?.className.includes('titre') === false) { this.voilee = (this.voilee || 0) + 1; if (this.voilee % 3) return; }
    if (!this.pause && !this.gele && !m.fini) { this.acc += dt * (titre ? 1 : this.vitesse); let n = 0; while (this.acc >= 1 / TPS) { this.acc -= 1 / TPS; if (n++ < 5) m.pas(); } } else if (m.fini) this.acc = 0; this.evenements();
    if (titre) this.balade(dt); else { this.D.image(dt); const co = m.dj[1].coeur, q = co.pv / co.max; if (q < (m.drap.minCoeur ?? 1)) m.drap.minCoeur = q; if (this.suivi) { const c = m.parId.get(this.suivi); if (c && c.etat !== 'main') { S.c.tx = c.vx ?? c.x; S.c.ty = c.vy ?? c.y; } else this.suivi = 0; }
      this.tm = (this.tm || 0) - dt; if (this.tm <= 0) { this.tm = .2; this.H.maj(); const b = m.ents.some(c => c.f === 3 && !c.garnison && !c.prison && !c.ko) || m.ents.some(c => c.f === 1 && c.etat === 'combat'); this.A.tension += ((b ? 1 : 0) - this.A.tension) * .06; } this.nSauve -= dt; if (this.nSauve < 0 && !this.D.g) { this.nSauve = 25; this.verifier(); this.sauver(false); } if (this.finT > 0) { this.finT -= dt; if (this.finT <= 0) { this.finir(); return; } } }
    this.A.musique(); S.image(this.gele || this.pause ? Math.min(dt, .02) * .25 : dt, Math.min(1, this.acc * TPS), this.sel); if (!titre) { this.H.majBulles(dt); if (this.gele || this.pause) { S.c.x = S.c.tx; S.c.y = S.c.ty; S.c.d = S.c.td; S.c.yaw = S.c.tyaw; } }
  }
  balade(dt) { const c = this.S.c, m = this.m; this.cam0 -= dt; const v = this.cible && m.parId.get(this.cible); if (this.cam0 <= 0 || !v) { this.cam0 = 11; const l = m.ents.filter(e => e.f === 1 && !e.prison && e.etat !== 'main'), b = l.filter(e => e.etat === 'combat'); const e = (b.length ? b : l)[Math.floor(Math.random() * (b.length || l.length))]; this.cible = e?.id; } if (v) { c.tx += (v.x - 1.5 - c.tx) * dt * .5; c.ty += (v.y - c.ty) * dt * .5; } c.tyaw = Math.sin(performance.now() / 21000) * .5; c.td = 7.6; }
  mesurer(dt) { // résolution adaptative
    // Qualité automatique : on mesure les images réelles ; si baisser la finesse n'accélère rien, c'est l'écran qui est bridé (économie d'énergie) et on la remet.
    if (this.reglages.qualite || this.bride || dt <= 0 || dt > .6) return;
    const d = Math.min(dt, .15), regle = v => { this.auto = v; this.cpt = 0; this.moy = 0; this.appliquerReglages(); };
    this.moy = this.moy ? this.moy * .96 + d * .04 : d; this.cpt = (this.cpt || 0) + d; if (this.cpt < 2.5) return;
    const A = this.avant; this.avant = null;
    if (A && this.moy > A.moy * .93 && this.moy < .037) { this.bride = true; regle(A.auto); return; }
    if (this.moy > .026 && this.auto > .5) { this.avant = { moy: this.moy, auto: A ? A.auto : this.auto }; regle(Math.max(.5, this.auto - (this.moy > .05 ? .3 : .14))); this.plafond = this.auto; }
    else if (this.moy < .0175 && this.auto < (this.plafond ?? 1) - .01) { regle(Math.min(1, this.auto + .1)); this.cpt = -5; }
  }
}
const jeu = new Jeu(); window.jeu = jeu; jeu.demarrer();
