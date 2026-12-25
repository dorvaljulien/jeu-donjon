// Maître Fiel, greffier infernal : commentaires et répliques en bulles.
import { CREATURES, SALLES, MACHINES, nomRecherche } from '../sim/data.js';
const p = a => a[Math.floor(Math.random() * a.length)];
const D = {
  coeurAttaque: ["On frappe à la Chaudière ! Et pas pour relever le compteur.", "Quelqu'un tape sur la Chaudière. C'est la seule que nous ayons, Régisseur.", "Votre Chaudière prend des coups. Vous aussi, bientôt."],
  impaye: ["Le coffre est vide et le personnel l'a remarqué. Creusez, et vite.", "Salaires impayés. Quelqu'un a prononcé le mot « syndicat ». Je l'ai fait taire.", "Plus d'or pour la paie. Vos monstres commencent à compter sur leurs griffes."],
  coffrePlein: ["L'or déborde ! Agrandissez le Coffre-fort, ou apprenez à marcher sur les pièces.", "Plus de place pour l'or. Un problème de riche, mais un problème."],
  manqueLits: ["Un candidat est reparti : aucun lit de libre. Agrandissez le Dortoir.", "Pas de lit, pas de monstre. Ils sont vils, mais ils ont un dos."],
  faim: ["Vos monstres ont faim. Certains regardent les Larbins avec des yeux de gourmet.", "Il manque des limaces. La cantine affiche « bientôt », et ce depuis hier."],
  complet: ["L'effectif est au complet. La Chancellerie refuse d'imprimer plus de contrats."],
  paie: [e => `Jour de paie : ${e.tot} pièces s'envolent. Je n'ai pas pleuré, c'est la fumée.`, e => `${e.tot} pièces de salaires. Le bénévolat avait ses avantages comptables.`],
  demission: [e => `${e.nom} (${CREATURES[e.k].nom}) démissionne. Rattrapez-le, giflez-le, ou nourrissez-le. Dans le désordre.`],
  parti: [e => `${e.nom} est parti sans rendre son badge.`],
  vagueBientot: [e => `Des héros approchent ! Arrivée prévue dans ${e.dans} secondes, chaussures sales comprises.`, () => "On affûte des épées, là-haut. Mal, mais on affûte.", () => "Mes registres annoncent une visite imminente de gens honnêtes. Quelle horreur."],
  vague: [e => e.boss ? "Un Seigneur en personne ! Sortez les couverts." : `${e.n} héros viennent d'entrer. Aucun n'a essuyé ses pieds.`, e => e.boss ? "Un Seigneur est dans la place. Il a sa propre fanfare, c'est insupportable." : `Les voilà. ${e.n} héros, et pas une once de prudence.`],
  rivalAttaque: ["Gravelot envoie ses monstres chez nous. Le bon voisinage, ça se perd."],
  prisonnier: [e => `${e.nom} a rejoint les Oubliettes. Il a demandé la vue sur cour. Il n'y a pas de cour.`, e => `Nouveau pensionnaire : ${e.nom}. Le petit-déjeuner n'est pas compris. Le dîner non plus.`],
  converti: [e => `${e.nom} a signé ! Il travaille désormais pour nous et prétend que c'était son idée.`],
  osselet: [e => `${e.nom} est mort de faim, puis s'est relevé. Voilà ce que j'appelle de l'implication.`],
  comte: ["Un Comte Blafard sort de la Fosse. Il est de mauvaise humeur, il a trois siècles de courrier en retard."],
  evasion: [e => `${e.nom} s'est évadé ! Qui a construit cette prison ? Ah. Pardon.`],
  volReussi: [e => `${e.nom} s'est enfui avec ${e.n} pièces. Il a laissé un reçu, le goujat.`], larcin: [e => `Au voleur ! ${e.nom} emporte ${e.n} pièces. Rattrapez-le avant le portail !`],
  porteCassee: [e => e.f === 1 ? "Une de vos portes vient de céder. Elle avait pourtant l'air motivée." : "Porte enfoncée ! Nous n'avons même pas eu à sonner."],
  gueulePrise: [e => e.f === 1 ? "La Gueule est à nous. Les entretiens d'embauche peuvent commencer." : "Le voisin s'est emparé d'une Gueule !"], gueuleVue: ["Une Gueule ! Creusez jusqu'à elle et revendiquez-la : c'est par là qu'arrivent les monstres."],
  decouverte: [e => `Découverte : « ${nomRecherche(e.k)} ». Les Scribouillards réclament une médaille. J'ai proposé une médaille en limace.`, e => `« ${nomRecherche(e.k)} » est désormais à votre disposition. Lisez la notice. Non, personne ne lit la notice.`],
  chefMort: ["Le Seigneur est tombé. Son testament vous traite de « malotru ». C'est flatteur."], coeurMortR: ["La Chaudière adverse a explosé ! Félicitations, vous n'avez plus de voisin."],
  larbinPeur: ["Un Larbin fuit en hurlant. C'est le signal d'alarme le moins cher du marché."], sansBraise: ["Pas assez de braise. Patientez, ou étendez votre territoire."], fauche: ["Pas assez d'or. L'enthousiasme n'est pas une monnaie."], ralliementSeul: ["Plus personne sous l'étendard. Je l'ai fait décrocher, pour éviter que les nouvelles recrues aillent y mourir une par une.", "L'étendard flottait seul au milieu des dépouilles. C'était beau, mais coûteux : je l'ai rangé."], ralliementFin: ["Étendard retiré. Chacun retourne à ses mauvaises habitudes."],
  projetCourt: ["Vos plans attendent leur financement. L'architecture sans or, on appelle ça de la poésie.", "Chantier suspendu, faute d'or. Les Larbins contemplent le vide, qu'ils ont d'ailleurs creusé eux-mêmes."],
  vestige: [e => `Sous la terre, une salle oubliée : ${SALLES[e.cle].nom}. Un Régisseur nous a précédés. Revendiquez-la, il ne dira rien.`, e => `Vos Larbins ont percé dans ${SALLES[e.cle].nom.toLowerCase()} d'un autre âge. Le mobilier est à qui balaie le premier.`],
  duelFini: [e => `${e.nom} a gagné au Cirque. ${e.vaincu} aussi, mais de l'expérience.`, e => `Victoire de ${e.nom} ! Le public est debout. Il faut dire que les bancs ont des clous.`, e => `${e.vaincu} demande une revanche, un pansement, et qui est « ${e.nom} ».`],
  prestige: [e => `${SALLES[e.cle].nom} de prestige ! Des murs partout, des courants d'air nulle part. On y travaille mieux.`, e => `Voyez-moi ce travail : ${SALLES[e.cle].nom}, ${e.n} cases bien closes. La Chancellerie va demander qui est l'architecte.`],
  coffretVu: ["Un coffret scellé de la Chancellerie ! Revendiquez la case, puis touchez-le. Le règlement interdit de l'ouvrir ; j'ai égaré le règlement."], courrier: ["Un pli de la Chancellerie vous attend, sous vos objectifs. Il sent le soufre et l'urgence."], dit2: [e => e.txt],
  gifles: ["Vous giflez beaucoup, Régisseur. Je ne juge pas, je tiens le compte.", "Vingt gifles. Le règlement en recommande douze, mais reste vague."], neuf: [e => `${CREATURES[e.k].nom}, ${CREATURES[e.k].role.toLowerCase()} : ${CREATURES[e.k].desc}`],
};
const DELAI = { duelFini: 150, faim: 90, manqueLits: 70, coffrePlein: 60, prestige: 25, paie: 10, larbinPeur: 100, impaye: 60, coeurAttaque: 25, sansBraise: 6, fauche: 6, prisonnier: 40, decouverte: 0, porteCassee: 20, gueuleVue: 5, ralliementFin: 1e9 }, URGENT = { ralliementSeul: 1, coeurAttaque: 2, vague: 1, vagueBientot: 1, demission: 1, impaye: 1, larcin: 1, rivalAttaque: 2, evasion: 1 };
export class Greffier {
  constructor() { this.der = {}; }
  evenement(e, m) { // renvoie {txt, urg, x, y} ou null
    let k = e.t; if (e.f !== undefined && e.f !== 1 && !['porteCassee', 'gueulePrise', 'coeurMort', 'mort'].includes(k)) return null; if (k === 'recrue') { if (!e.neuf) return null; k = 'neuf'; } if (k === 'coeurMort') { if (e.f === 1) return null; k = 'coeurMortR'; } if (k === 'mort') { if (!CREATURES[e.k].chef) return null; k = 'chefMort'; } if (k === 'gifle') { if (m.stats.gifles % 20 !== 0) return null; k = 'gifles'; } if (k === 'porteCassee' && !m.vu[e.i]) return null;
    const l = D[k]; if (!l || (k === 'vagueBientot' && m.t < 30)) return null; if (m.t - (this.der[k] ?? -1e9) < (DELAI[k] ?? 15)) return null; this.der[k] = m.t; const t = p(l); const txt = typeof t === 'function' ? t(e) : t; const i = e.i; return { txt, urg: URGENT[k] || 0, x: e.x ?? (i !== undefined ? m.cx(i) : undefined), y: e.y ?? (i !== undefined ? m.cy(i) : undefined) };
  }
}
// répliques en bulles au-dessus des têtes
const B = {
  heros: ["On m'avait promis une princesse !", "J'ai laissé le gaz allumé.", "Ça sent le renfermé.", "Restez groupés ! Pas si près.", "C'est ma première quête !", "Mon cousin a déjà fait ce donjon.", "Je facture au monstre.", "Qui a la carte ?", "Au nom du bien ! Et de la prime.", "Il est où, le trésor ?", "On rentre à quelle heure ?", "C'est humide, non ?", "Aucun piège. Avancez."],
  piege: ["Aïe ! Le sol mord !", "J'avais dit : aucun piège !", "Mes chausses neuves !", "Qui a marché là ?"], ko: ["Je vois des étoiles…", "Dites à maman… que non."], prison: ["C'est pas une vie !", "Je connais mes droits !", "Y a du réseau, ici ?", "Le service est lamentable."], persu: ["Hi hi ! Arrêtez !", "Pas les pieds !", "Je signe ! Je signe !", "Hou ! Ha ! C'est où ?"],
  gifle: ["Aïe !", "Mais… pourquoi ?", "Merci chef !", "J'en parlerai au syndicat !", "Encore ?!", "Je travaillais !"], main: ["Reposez-moi !", "J'ai le vertige !", "Lâche-moi, la main !"], faim: ["J'ai la dalle.", "Une limace, par pitié."], colere: ["Je vais démissionner !", "C'est inadmissible !", "On n'est pas des chiens !"],
  larbin: ["Je creuse, donc je suis.", "Encore un mur…", "C'est lourd, l'or.", "Oui chef !", "Mon dos !", "On creuse où ?"], monstre: ["Quelle belle humidité.", "Vivement la paie.", "Qui a pris ma chope ?", "Je m'entraîne à rugir.", "On est mardi ?", "Il manque un crâne ici."], dort: ["Rrrr… limaces…"], fuite: ["Fuyons !", "Trop de paperasse !", "Maman !"], paie: ["Enfin !", "C'est tout ?"], miam: ["Croquante !", "Un peu baveuse."], combat: ["À table !", "Viens là, petit !", "Pour la Chaudière !"],
};
export const replique = k => p(B[k] || ['…']);
