// Le gardien rival : il creuse, bâtit, recrute et attaque avec les mêmes règles que le joueur.
import { T, F, SALLES } from './data.js';

export function initRival(m, o = {}, f = 2) { const d = m.dj[f]; d.ia = { t: 3, etape: 0, attaque: o.attaque ?? 420, periode: o.periode ?? 260, force: o.force ?? 5, vit: o.vit ?? 1, noyau: [] }; }
const PLAN = ['coffre', 'dortoir', 'limaciere', 'cogne', 'archives', 'dortoir', 'garde', 'atelier', 'limaciere', 'dortoir', 'autel', 'cogne'];

export function rivalTick(m, dt) { for (const f of [1, 2]) if (m.dj[f]?.ia && !m.dj[f].vaincu) jouer(m, f, dt); }
function jouer(m, f, dt) {
  const d = m.dj[f], bit = 1 << f; const ia = d.ia; ia.t -= dt * ia.vit; ia.attaque -= dt; if (ia.t > 0) return; ia.t = 2.5;
  const cx = Math.floor(d.coeur.x), cy = Math.floor(d.coeur.y);
  if (m.larbins(f).length < 5 && d.braise > m.coutSort(f, 'larbin')) m.lancer(f, 'larbin', cx + 2.5, cy + .5);
  // pièces rectangulaires autour du cœur, choisies dans la terre
  if (ia.piece) { const p = ia.piece; if (p.cases.every(i => !m.solide(i) && m.proprio[i] === f)) { if (m.orTotal(f) > SALLES[p.cle].cout * p.cases.length + 100) { m.batir(f, p.cle, p.cases); ia.piece = null; ia.etape++; } } else { for (const i of [...p.cases, ...p.acces]) if (m.solide(i)) m.marquer(f, i); if (++p.age > 120) ia.piece = null; } }
  else if (ia.etape < (ia.plan || PLAN).length) ia.piece = choisir(m, f, (ia.plan || PLAN)[ia.etape], cx, cy);
  else if (m.monstres(f).length + 1 >= m.cases(f, 'dortoir')) ia.piece = choisir(m, f, 'dortoir', cx, cy);
  // or
  if (m.orTotal(f) < 2500 && m.tick % 50 < 25) { let b = -1, bd = 26; for (let i = 0; i < m.n; i++) if ((m.type[i] === T.OR || m.type[i] === T.GEMME) && !(m.marque[i] & bit)) { const D = Math.abs(i % m.w - cx) + Math.abs((i / m.w | 0) - cy); if (D < bd) { bd = D; b = i; } } let n = 0; for (let i = 0; i < m.n; i++) if (m.marque[i] & bit && m.type[i] === T.OR) n++; if (b >= 0 && n < 5) tunnel(m, f, b, cx, cy); }
  // Gueule la plus proche
  if (!m.gueules.some(g => g.f === f)) { let g = null, bd = 1e9; for (const q of m.gueules) if (!q.f) { const D = Math.hypot(q.x - cx, q.y - cy); if (D < bd) { bd = D; g = q; } } if (g) tunnel(m, f, m.idx(g.x, g.y), cx, cy); }
  // guerre
  const armee = m.monstres(f).filter(c => c.pv > c.pvMax * .5); const h = m.dj[3 - f]?.coeur;
  if (d.ralliement) { if (m.t - d.ralliement.t > 90 || armee.length < 2) { d.ralliement = null; ia.attaque = ia.periode; } else if (m.t - d.ralliement.t > 8 && h) { const g = d.ralliement; g.x = h.x + 1.9; g.y = h.y + 1.9; } }
  else if (ia.attaque <= 0 && h && armee.length >= ia.force) { const a = m.idx(cx + 2.5, cy + .5), ch = m.chemins.trouver(a, m.idx(h.x + 2, h.y + 2), { f, perce: true, creuse: true }); if (ch) { let mur = false; for (const i of ch) if (m.solide(i)) { mur = true; m.marquer(f, i); } if (!mur) { m.emet('rivalAttaque', { n: armee.length }); d.ralliement = { x: cx + 2.5, y: cy + .5, t: m.t }; ia.force++; } } }
  if (d.coeur.touche && m.t - d.coeur.touche < 3 && d.braise > 150 && d.sorts.includes('eclair')) { const e = m.ents.find(c => c.f !== f && !c.prison && !c.ko && Math.hypot(c.x - d.coeur.x, c.y - d.coeur.y) < 4); if (e) m.lancer(f, 'eclair', e.x, e.y); }
}
function tunnel(m, f, but, cx, cy) { const ch = m.chemins.trouver(m.idx(cx + 2.5, cy + .5), but, { f, creuse: true }, m.solide(but)); if (!ch) return; for (const i of ch) if (m.solide(i)) m.marquer(f, i); if (m.solide(but)) m.marquer(f, but); }
function choisir(m, f, cle, cx, cy) {
  const L = cle === 'dortoir' || cle === 'cogne' ? 4 : 3, H = 3; let best = null, bs = 1e9;
  for (let y = 2; y < m.h - H - 2; y++) for (let x = 2; x < m.w - L - 2; x++) {
    const D = Math.abs(x + L / 2 - cx) + Math.abs(y + H / 2 - cy); if (D > 16 || D < 4 || D + 0 >= bs) continue; let ok = true;
    for (let b = -1; b <= H && ok; b++) for (let a = -1; a <= L && ok; a++) { const i = (y + b) * m.w + x + a; if (m.type[i] !== T.TERRE && !(a < 0 || b < 0 || a === L || b === H) || m.type[i] === T.ROC && a >= 0 && b >= 0 && a < L && b < H || m.salle[i] || m.type[i] === T.EAU || m.type[i] === T.LAVE) ok = false; }
    if (ok) { bs = D; best = [x, y]; }
  }
  if (!best) return null; const cases = []; for (let b = 0; b < H; b++) for (let a = 0; a < L; a++) cases.push((best[1] + b) * m.w + best[0] + a);
  const but = cases[L + 1], ch = m.chemins.trouver(m.idx(cx + 2.5, cy + .5), but, { f, creuse: true }) || []; return { cle, cases, acces: ch, age: 0 };
}
