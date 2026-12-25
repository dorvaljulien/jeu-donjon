// Distinctions honorifiques. c + n : compteur cumulé sur toutes les parties ; si(m, fin, P) : condition ponctuelle.
import { NIVEAUX } from '../sim/niveaux.js';
const etoiles = P => NIVEAUX.reduce((a, l) => a + (P[l.cle]?.e || 0), 0);
export const DISTINCTIONS = [
  { cle: 'pelle', ic: 'larbin', nom: 'Première pelletée', but: 'Creuser 50 blocs', desc: 'Le trou est une idée simple. Vous en avez eu cinquante.', c: 'creuse', n: 50 },
  { cle: 'taupe', ic: 'larbin', nom: 'Taupe émérite', but: 'Creuser 2 000 blocs', desc: 'Le sous-sol vous remercie d’exister, avec moins de sous-sol.', c: 'creuse', n: 2000 },
  { cle: 'gifle', ic: 'main', nom: 'Management direct', but: 'Donner 100 gifles', desc: 'Votre main a sa propre réputation.', c: 'gifles', n: 100 },
  { cle: 'velours', ic: 'main', nom: 'Main de velours', but: 'Finir une mission sans une gifle', desc: 'Vos monstres s’inquiètent. Tout va bien, chez vous ?', si: (m, f) => f?.g && f.e && !m.stats.gifles },
  { cle: 'bourse', ic: 'or3', nom: 'Fonds propres', but: 'Posséder 10 000 pièces', desc: 'Propres, disons rincés.', si: m => m.orTotal(1) >= 10000 && m.t > 120 },
  { cle: 'fortune', ic: 'or3', nom: 'Fortune mal acquise', but: 'Encaisser 100 000 pièces', desc: 'Cent mille pièces, aucune facture.', c: 'or', n: 100000 },
  { cle: 'hote', ic: 'stagiaire', nom: 'Sens de l’accueil', but: 'Occire 100 héros', desc: 'Cent visiteurs, aucun retour négatif. Aucun retour, en fait.', c: 'tues', n: 100 },
  { cle: 'drh', ic: 'tentaclerc', nom: 'Recrutement externe', but: 'Convertir 10 héros', desc: 'Ils avaient des principes. Vous aviez des plumes.', c: 'convertis', n: 10 },
  { cle: 'comte', ic: 'comte', nom: 'Particule élémentaire', but: 'Faire lever un Comte Blafard', desc: 'Il vous tutoie, vous le vouvoyez. L’ordre des choses.', c: 'comtes', n: 1 },
  { cle: 'os', ic: 'osselet', nom: 'Seconde carrière', but: 'Obtenir 5 Osselets', desc: 'Aucun n’a négocié son salaire.', c: 'squelettes', n: 5 },
  { cle: 'coffret', ic: 'mage', nom: 'Curiosité déplacée', but: 'Ouvrir 10 coffrets scellés', desc: 'Le sceau disait « ne pas ouvrir ». Dix fois.', c: 'coffrets', n: 10 },
  { cle: 'lettres', ic: 'scribouillard', nom: 'Courrier du cœur', but: 'Répondre à 15 plis', desc: 'La Chancellerie apprécie votre écriture, pas vos réponses.', c: 'lettres', n: 15 },
  { cle: 'dix', ic: 'cabochard', nom: 'Élevage au grain', but: 'Mener un monstre au niveau 10', desc: 'Il passe les portes de profil, à cause des médailles.', si: m => m.ents.some(c => c.f === 1 && c.niv >= 10 && c.k !== 'huissier') },
  { cle: 'foule', ic: 'goinfre', nom: 'Surpopulation', but: 'Diriger 25 monstres', desc: 'La queue aux Limaces fait le tour du donjon.', si: m => m.monstres(1).length >= 25 },
  { cle: 'poignee', ic: 'main', nom: 'Poignée de monstres', but: 'Tenir 8 créatures à la fois', desc: 'Ils se sont plaints de l’odeur. La vôtre.', si: m => m.main.length >= 8 },
  { cle: 'justesse', ic: 'chaudiere', nom: 'Il restait une braise', but: 'Gagner avec une Chaudière tombée sous 15 %', desc: 'Elle ne vous parle plus, mais elle chauffe.', si: (m, f) => f?.g && f.e && (m.drap.minCoeur ?? 1) < .15 },
  { cle: 'voisin', ic: 'grognard', nom: 'Trouble du voisinage', but: 'Éteindre la Chaudière d’un rival', desc: 'La haie mitoyenne est à vous, désormais.', si: m => m.dj[2]?.vaincu },
  { cle: 'vagues', ic: 'paladin', nom: 'Complet jusqu’à nouvel ordre', but: 'Tenir 15 vagues en bac à sable', desc: 'Les héros ont créé un groupe de soutien.', si: m => m.infini && m.niveau?.cle === 'bac' && m.infini.n > 15 },
  { cle: 'campagne', ic: 'seigneur', nom: 'Régisseur titulaire', but: 'Terminer les dix dossiers', desc: 'Votre nom est gravé dans le marbre. Avec une faute.', si: (m, f, P) => NIVEAUX.every(l => P[l.cle]) },
  { cle: 'parfait', ic: 'chaudiere', nom: 'Élève insupportable', but: 'Réunir les 30 étoiles', desc: 'Maître Fiel a souri. Il a fallu consulter.', si: (m, f, P) => etoiles(P) >= 30 },
];
const CUMUL = ['creuse', 'gifles', 'or', 'tues', 'convertis', 'comtes', 'squelettes', 'coffrets', 'lettres'];
export function noter(P, m, fin) { // met à jour les compteurs et renvoie les distinctions obtenues à l'instant
  const Q = P._ ||= {}; Q.c ||= {}; Q.d ||= {}; const vu = m.drap.compte ||= {}, r = []; for (const k of CUMUL) { const v = m.stats[k] || 0; if (v > (vu[k] || 0)) { Q.c[k] = (Q.c[k] || 0) + v - (vu[k] || 0); vu[k] = v; } }
  for (const d of DISTINCTIONS) if (!Q.d[d.cle] && (d.c ? (Q.c[d.c] || 0) >= d.n : d.si(m, fin, P))) { Q.d[d.cle] = Date.now(); r.push(d); } return r;
}
