// Données du jeu : terrains, salles, créatures, héros, pièges, portes, sorts.
// Aucune dépendance au rendu : ce fichier est aussi chargé par les tests Node.

export const T = { ROC: 0, TERRE: 1, OR: 2, GEMME: 3, SOL: 4, EAU: 5, LAVE: 6 };
export const F = { NEUTRE: 0, JOUEUR: 1, RIVAL: 2, HEROS: 3 };
export const TPS = 10; // pas de simulation par seconde

// ---------------------------------------------------------------- SALLES
export const SALLES = {
  coeur: { id: 1, nom: 'La Chaudière', fixe: true, desc: "Elle ronfle, elle fume, elle vous aime. Si elle s'éteint, vous aussi." },
  gueule: { id: 2, nom: 'La Gueule', fixe: true, desc: "Un trou qui recrute. Revendiquez-la et les candidats en sortiront tout seuls." },
  coffre: { id: 3, nom: 'Coffre-fort', cout: 40, couleur: '#e8b23a', desc: "Stocke 250 pièces par case. Sans lui, votre fortune traîne par terre, comme chez les gens simples.", touche: 'Stocke l’or' },
  dortoir: { id: 4, nom: 'Dortoir', cout: 60, couleur: '#a5643c', desc: 'Un lit par monstre. Ils y ronflent, y guérissent et y cachent des choses.', touche: 'Repos et guérison' },
  limaciere: { id: 5, nom: 'Limacière', cout: 70, couleur: '#93b34a', desc: "Élevage de limaces dodues, en plein air vicié. Un monstre nourri est un monstre qui ne vous regarde pas comme ça.", touche: 'Nourriture' },
  cogne: { id: 6, nom: 'Salle de cogne', cout: 100, couleur: '#c2452d', desc: "On y tape sur des mannequins jusqu'au niveau 5. L'entraînement coûte de l'or ; l'ignorance coûte des dents.", touche: 'Entraînement' },
  archives: { id: 7, nom: 'Archives interdites', cout: 110, couleur: '#5b63c9', desc: 'Les Scribouillards y découvrent salles, pièges et sorts, surtout si on ne les dérange pas.', touche: 'Recherche' },
  atelier: { id: 8, nom: 'Atelier', cout: 120, couleur: '#c27a32', desc: "Fabrique pièges et portes. Le bruit est normal. Les cris aussi.", touche: 'Pièges et portes' },
  garde: { id: 9, nom: 'Poste de garde', cout: 80, couleur: '#6d8596', desc: "Des sentinelles y veillent et sonnent l'alerte. Placez-le là où arrivent les ennuis.", touche: 'Sentinelles' },
  oubliettes: { id: 10, nom: 'Oubliettes', cout: 130, couleur: '#7d8a80', desc: 'Loge les héros assommés. La pension est incomplète : ceux qui meurent de faim se relèvent en Osselets.', touche: 'Prisonniers, Osselets' },
  persuasion: { id: 11, nom: 'Salon de persuasion', cout: 180, couleur: '#b0488f', desc: "Plumes, chatouilles et réunions interminables. Les prisonniers finissent toujours par signer chez vous.", touche: 'Convertit les héros' },
  fosse: { id: 12, nom: 'Fosse commune', cout: 150, couleur: '#5c7a5a', desc: "On y jette les morts. Quatre bien tassés, et un Comte Blafard s'en extirpe, vexé.", touche: 'Cadavres, Comtes' },
  autel: { id: 13, nom: 'Autel des plaintes', cout: 200, couleur: '#8a3fd1', desc: "Les monstres s'y lamentent en chœur : cela produit de la braise et leur fait un bien fou.", touche: 'Braise et moral' },
  tripot: { id: 14, nom: 'Tripot', cout: 160, couleur: '#2f9e79', desc: 'Remonte le moral et récupère une partie des salaires. La maison gagne toujours : la maison, c’est vous.', touche: 'Moral et recettes' },
  arene: { id: 16, nom: 'Cirque', cout: 170, couleur: '#d9822b', desc: "Dès le niveau 3, vos monstres s'y affrontent deux par deux, jusqu'au niveau 8. Le public paie sa place et repart heureux.", touche: 'Duels et public' },
  pont: { id: 15, nom: 'Pont', cout: 45, couleur: '#8d6b45', desc: "Se pose sur l'eau ou la lave, à partir d'une rive à vous. Garanti sans garde-corps.", touche: 'Franchit eau et lave' },
};
export const SALLE_PAR_ID = [];
for (const k in SALLES) { SALLES[k].cle = k; SALLE_PAR_ID[SALLES[k].id] = SALLES[k]; }
export const estPiece = id => id > 2 && id !== 15; // une vraie salle : ni la Chaudière, ni la Gueule, ni un pont
export const code = id => id === 16 ? 2 : id; // numéro sur 4 bits pour les textures de repérage
export const OR_PAR_CASE = 250;

// ---------------------------------------------------------------- CRÉATURES
// att: dégâts, cad: secondes entre deux coups, por: portée (cases), arm: réduction de dégâts
export const CREATURES = {
  larbin: { nom: 'Larbin', role: 'Ouvrier', pv: 60, att: 3, cad: 1.2, por: 0.9, arm: 0, vit: 2.5, taille: .62, ouvrier: true, solde: 0,
    desc: "Creuse, porte, nettoie, encaisse. N'a jamais demandé d'augmentation : il ignore que ça existe." },
  grognard: { nom: 'Grognard', role: 'Bagarreur', pv: 150, att: 14, cad: 1.1, por: 1, arm: .1, vit: 1.9, taille: .85, solde: 35, travail: ['cogne', 'garde'],
    attire: { dortoir: 1, limaciere: 1 }, poids: 5, special: 'cri', desc: 'Tape d’abord, puis tape ensuite. Pilier de toute organisation sérieuse.' },
  pyrelle: { nom: 'Pyrelle', role: 'Éclaireuse', pv: 80, att: 9, cad: 1, por: 3.2, arm: 0, vit: 3.2, taille: .6, vol: true, solde: 25, travail: ['garde', 'cogne'], proj: 'feu',
    attire: { dortoir: 1 }, poids: 3, special: 'eclat', desc: 'Petite flamme volante et susceptible. Voit tout, brûle le reste.' },
  scribouillard: { nom: 'Scribouillard', role: 'Chercheur', pv: 95, att: 13, cad: 1.6, por: 4, arm: 0, vit: 1.6, taille: .85, solde: 45, travail: ['archives', 'autel'], proj: 'encre',
    attire: { archives: 4, limaciere: 1 }, poids: 4, special: 'soin', desc: 'A lu tous les livres, y compris ceux qui mordent. Crache de l’encre quand on l’interrompt.' },
  ferrailleur: { nom: 'Ferrailleur', role: 'Artisan', pv: 190, att: 13, cad: 1.4, por: 1, arm: .2, vit: 1.4, taille: .95, solde: 45, travail: ['atelier', 'cogne'],
    attire: { atelier: 4, limaciere: 1 }, poids: 4, special: 'etourdit', desc: 'Un marteau, des bras, aucune norme de sécurité.' },
  goinfre: { nom: 'Goinfre', role: 'Rempart', pv: 340, att: 16, cad: 1.7, por: 1.1, arm: .2, vit: 1.1, taille: 1.15, solde: 60, travail: ['cogne', 'garde'], appetit: 3,
    attire: { limaciere: 9, dortoir: 6 }, poids: 2, special: 'gaz', desc: 'Il bloque le couloir, au sens propre. Au sens sale aussi.' },
  filandiere: { nom: 'Filandière', role: 'Embusquée', pv: 170, att: 18, cad: 1.2, por: 1.2, arm: .1, vit: 2.3, taille: .9, solde: 50, travail: ['garde', 'cogne'],
    attire: { garde: 4, dortoir: 4 }, poids: 3, special: 'toile', desc: 'Huit pattes, huit yeux, aucune patience. Tricote des écharpes pour ses victimes.' },
  tentaclerc: { nom: 'Tentaclerc', role: 'Persuadeur', pv: 170, att: 12, cad: .8, por: 1.6, arm: .1, vit: 1.6, taille: .95, solde: 65, travail: ['persuasion', 'autel'],
    attire: { persuasion: 4, limaciere: 6 }, poids: 3, special: 'terreur', desc: 'Notaire abyssal. Huit tentacules, huit plumes, et vous finirez par signer.' },
  cabochard: { nom: 'Cabochard', role: 'Brute d’élite', pv: 300, att: 28, cad: 1.5, por: 1.2, arm: .25, vit: 1.8, taille: 1.2, solde: 90, travail: ['cogne', 'garde'],
    attire: { cogne: 9, tripot: 4, dortoir: 10 }, poids: 1.5, special: 'charge', desc: 'Fonce, puis réfléchit, puis ne réfléchit pas. Exige un tripot et le respect.' },
  osselet: { nom: 'Osselet', role: 'Increvable', pv: 130, att: 14, cad: 1, por: 1, arm: .15, vit: 1.9, taille: .85, solde: 0, sansFaim: true, travail: ['garde', 'cogne'],
    special: null, desc: 'Ancien héros, nouveau contrat. Ni faim, ni salaire, ni muscles.' },
  comte: { nom: 'Comte Blafard', role: 'Noble défunt', pv: 280, att: 24, cad: 1.2, por: 1.1, arm: .15, vit: 2, taille: 1, solde: 70, sansFaim: true, travail: ['archives', 'autel', 'cogne'],
    special: 'drain', desc: "Mort depuis trois siècles, en colère depuis quatre. Mord pour se remettre d'aplomb." },
  huissier: { nom: "L'Huissier", role: 'Exécution forcée', pv: 1200, att: 70, cad: 1, por: 1.6, arm: .4, vit: 2.2, taille: 1.6, solde: 0, sansFaim: true, ephemere: 45,
    special: 'saisie', desc: 'Il vient saisir. Tout. Ne lui parlez pas, ne lui signez rien.' },

  // ---- Les héros
  stagiaire: { nom: 'Héros stagiaire', role: 'Stagiaire', heros: true, pv: 80, att: 8, cad: 1.2, por: 1, arm: 0, vit: 1.8, taille: .8, solde: 20, travail: ['cogne', 'garde'], desc: 'Convention de stage signée, testament aussi.' },
  ecuyer: { nom: 'Écuyer', role: 'Piétaille', heros: true, pv: 160, att: 14, cad: 1.1, por: 1, arm: .15, vit: 1.7, taille: .88, solde: 35, travail: ['garde', 'cogne'], special: 'cri', desc: 'Porte l’épée, le bouclier et les valises.' },
  arbaletrier: { nom: 'Arbalétrier', role: 'Tireur', heros: true, pv: 100, att: 15, cad: 1.6, por: 4.2, arm: 0, vit: 1.8, taille: .85, solde: 40, travail: ['garde', 'cogne'], proj: 'carreau', desc: 'Vise très bien. Surtout ses collègues.' },
  nain: { nom: 'Nain de chantier', role: 'Tunnelier', heros: true, pv: 170, att: 13, cad: 1.1, por: 1, arm: .15, vit: 1.6, taille: .68, solde: 40, travail: ['atelier', 'cogne'], creuse: 34, desc: 'Traverse vos murs avec un permis de construire périmé.' },
  clerc: { nom: 'Clerc', role: 'Soigneur', heros: true, pv: 130, att: 9, cad: 1.4, por: 3, arm: .05, vit: 1.6, taille: .86, solde: 50, travail: ['archives', 'autel'], proj: 'lumiere', special: 'soin', desc: 'Soigne les corps, sermonne les âmes, encaisse la quête.' },
  mage: { nom: 'Mage diplômé', role: 'Artilleur', heros: true, pv: 120, att: 22, cad: 2, por: 4.4, arm: 0, vit: 1.5, taille: .9, solde: 65, travail: ['archives', 'autel'], proj: 'givre', special: 'boule', desc: 'Bac plus douze. Vous le rappelle à chaque sort.' },
  cambrioleur: { nom: 'Cambrioleur', role: 'Voleur', heros: true, pv: 110, att: 16, cad: .8, por: .9, arm: 0, vit: 2.6, taille: .8, solde: 45, travail: ['garde', 'cogne'], voleur: true, desc: 'N’est pas là pour l’héroïsme, mais pour votre coffre.' },
  paladin: { nom: 'Paladin certifié', role: 'Champion', heros: true, pv: 330, att: 26, cad: 1.3, por: 1.1, arm: .35, vit: 1.6, taille: 1, solde: 90, travail: ['cogne', 'garde'], special: 'charge', desc: 'Armure brillante, morale étanche. Certifié conforme par lui-même.' },
  seigneur: { nom: 'Seigneur', role: 'Seigneur du coin', heros: true, pv: 620, att: 34, cad: 1.3, por: 1.3, arm: .35, vit: 1.6, taille: 1.15, solde: 120, travail: ['cogne', 'garde'], special: 'cri', chef: true, desc: 'Possède la surface. Réclame le sous-sol.' },
};
for (const k in CREATURES) CREATURES[k].cle = k;

// spéciaux : délai de recharge et niveau requis
export const SPECIAUX = {
  cri: { nom: 'Cri de guerre', cd: 14, niv: 3 }, eclat: { nom: 'Gerbe de feu', cd: 9, niv: 3 }, soin: { nom: 'Soin', cd: 6, niv: 1 },
  etourdit: { nom: 'Coup de marteau', cd: 9, niv: 2 }, gaz: { nom: 'Vapeurs intimes', cd: 9, niv: 2 }, toile: { nom: 'Toile', cd: 8, niv: 1 },
  terreur: { nom: 'Clause effrayante', cd: 14, niv: 3 }, charge: { nom: 'Charge', cd: 9, niv: 2 }, drain: { nom: 'Morsure', cd: 5, niv: 1 },
  saisie: { nom: 'Saisie', cd: 5, niv: 1 }, boule: { nom: 'Boule de givre', cd: 9, niv: 3 },
};

// ---------------------------------------------------------------- PIÈGES ET PORTES
export const PIEGES = {
  pics: { nom: 'Dalle à pics', cout: 60, travail: 60, cd: 3, deg: 40, rayon: .8, seuil: .5, desc: 'Le classique. Se nettoie à l’eau claire.' },
  alarme: { nom: 'Gargouille délatrice', cout: 40, travail: 40, cd: 12, deg: 0, rayon: 2.6, desc: 'Hurle dès qu’un héros passe et ameute vos monstres.' },
  gaz: { nom: 'Évent putride', cout: 90, travail: 90, cd: 10, deg: 9, rayon: 1.7, seuil: 1, desc: 'Un nuage toxique, longuement mûri par un Goinfre.' },
  gel: { nom: 'Souffle-gel', cout: 100, travail: 100, cd: 9, deg: 14, rayon: 1.6, seuil: .9, desc: 'Fige les intrus. Idéal devant une autre machine.' },
  crachefeu: { nom: 'Crache-feu', cout: 140, travail: 130, cd: 5, deg: 44, rayon: 1.9, seuil: 1.1, desc: 'Une haleine de dragon, sans le dragon ni son loyer.' },
  ressort: { nom: 'Dalle à ressort', cout: 110, travail: 110, cd: 8, deg: 22, rayon: .7, desc: 'Renvoie le visiteur d’où il vient, par la voie des airs.' },
  rocher: { nom: 'Rocher farceur', cout: 160, travail: 150, cd: 40, deg: 130, rayon: .8, desc: 'Roule dans le couloir. N’a pas d’amis, y compris les vôtres.' },
  foudre: { nom: 'Bobine à foudre', cout: 200, travail: 180, cd: 2, deg: 38, rayon: 3.6, desc: 'Tourelle nerveuse. Tire sur tout ce qui brille.' },
};
export const PORTES = {
  bois: { nom: 'Porte en bois', cout: 50, travail: 45, pv: 320, desc: 'Une porte. En bois. Que voulez-vous de plus ?' },
  fer: { nom: 'Porte en fer', cout: 130, travail: 110, pv: 1100, desc: 'Lourde, froide, rancunière.' },
  secrete: { nom: 'Porte dérobée', cout: 180, travail: 140, pv: 500, secrete: true, desc: 'Vue du couloir, c’est un mur. Les héros passent devant en sifflotant.' },
  runique: { nom: 'Porte runique', cout: 240, travail: 200, pv: 1500, foudre: 14, desc: 'Électrocute poliment quiconque frappe avant d’entrer.' },
};
for (const k in PIEGES) PIEGES[k].cle = k;
for (const k in PORTES) { PORTES[k].cle = k; PORTES[k].porte = true; }
// ---------------------------------------------------------------- MONUMENTS : posés d'un geste sur le sol nu, ils occupent leur case
export const MONUMENTS = {
  brasero: { nom: 'Brasero d’apparat', cout: 80, rayon: 2.6, desc: 'Éclaire large et réchauffe le moral de ceux qui passent. Ne pas s’asseoir dessus : le précédent occupant y est encore.' },
  statue: { nom: 'Statue du Régisseur', cout: 250, rayon: 4.2, desc: 'Vos monstres alentour retrouvent le moral. On ne vous connaît qu’une main, le sculpteur a donc fait la main.' },
  totem: { nom: 'Totem de crânes', cout: 300, rayon: 3.6, desc: 'Les ennemis proches frappent 20 % moins fort. Trois anciens visiteurs y donnent leur avis sur le séjour.' },
  fontaine: { nom: 'Fontaine vermeille', cout: 350, rayon: 2.9, desc: 'Soigne vos troupes alentour. C’est de la soupe de betterave. Officiellement.' },
};
for (const k in MONUMENTS) MONUMENTS[k].cle = k;
export const MACHINES = { ...PIEGES, ...PORTES };

// ---------------------------------------------------------------- SORTS
export const SORTS = {
  larbin: { nom: 'Embaucher un Larbin', court: 'Larbin', cout: 150, cible: 'sol', desc: 'Un Larbin tout neuf. Le prix monte avec l’effectif, comme partout.' },
  ralliement: { nom: 'Ralliement', court: 'Ralliement', cout: 80, cible: 'sol', desc: 'Plante l’étendard : tous vos combattants y accourent. Relancez pour le retirer.' },
  soin: { nom: 'Rafistolage', court: 'Soin', cout: 90, cible: 'zone', rayon: 1.6, val: 90, desc: 'Recoud vos monstres dans la zone. Les organes en trop sont offerts.' },
  eclair: { nom: 'Colère statique', court: 'Éclair', cout: 140, cible: 'zone', rayon: 1.3, val: 95, desc: 'La foudre, sans la météo.' },
  oeil: { nom: 'Œil fureteur', court: 'Œil', cout: 100, cible: 'partout', rayon: 7, desc: 'Révèle une région de la carte. Il cligne, c’est normal.' },
  celerite: { nom: 'Café noir', court: 'Café', cout: 110, cible: 'zone', rayon: 1.8, desc: 'Vos monstres courent et cognent bien plus vite pendant 20 secondes.' },
  terreur: { nom: 'Avis d’imposition', court: 'Terreur', cout: 180, cible: 'zone', rayon: 2.2, desc: 'Les ennemis touchés fuient en hurlant, leur feuille à la main.' },
  huissier: { nom: "Convoquer l'Huissier", court: 'Huissier', cout: 1800, cible: 'sol', desc: 'Pendant 45 secondes, il saisit tout ce qui respire en face.' },
};
for (const k in SORTS) SORTS[k].cle = k;

// Recherche : points nécessaires
export const RECHERCHE = {
  'salle:garde': 140, 'salle:atelier': 180, 'salle:cogne': 140, 'salle:oubliettes': 220, 'salle:persuasion': 320, 'salle:fosse': 260, 'salle:autel': 340, 'salle:tripot': 260, 'salle:arene': 300, 'salle:pont': 120,
  'sort:ralliement': 120, 'sort:soin': 160, 'sort:eclair': 220, 'sort:oeil': 140, 'sort:celerite': 200, 'sort:terreur': 260, 'sort:huissier': 700,
  'machine:alarme': 100, 'machine:gaz': 180, 'machine:gel': 200, 'machine:crachefeu': 260, 'machine:ressort': 220, 'machine:rocher': 280, 'machine:foudre': 380, 'machine:fer': 180, 'machine:secrete': 240, 'machine:runique': 340,
};
export function nomRecherche(k) {
  const [t, c] = k.split(':');
  return (t === 'salle' ? SALLES : t === 'sort' ? SORTS : MACHINES)[c].nom;
}

export const xpPour = n => Math.round(70 * Math.pow(n, 1.45)); // xp pour passer du niveau n à n+1
export const multPv = n => 1 + .2 * (n - 1);
export const multAtt = n => 1 + .16 * (n - 1);

const PRENOMS = 'Godefroy Aldebert Enguerrand Gontran Philibert Barnabé Isaure Cunégonde Hildegarde Mahaut Perceval Tancrède Ysolde Bertrade Fulbert Guenièvre Adhémar Clotilde Hugues Sidonie Archibald Radegonde Théobald Gertrude'.split(' ');
const TITRES = ['le Ponctuel', 'la Terreur des buffets', 'Sans-Peur (sauf des araignées)', 'aux Bonnes Résolutions', 'le Presque Brave', 'du Syndicat', 'Tranche-Beurre', 'le Mal Garé', 'Sept-Orteils', 'le Très Recommandé', 'Main-Moite', 'du Lundi matin', 'le Surclassé', 'Œil-de-Taupe', "l'Inoxydable", 'le Deuxième', 'Casse-Bonbons', 'des Trois Fontaines', 'le Bien Coiffé', 'Pince-Sans-Rire', 'l’Assuré Tous Risques'];
const MONSTRES = 'Grumf Bouzdur Zig Crapotte Glauque Rognon Pustulin Vrak Groin Schlack Moisi Bubon Krotte Fiente Gnouf Ragnard Clafoutis Bourbe Tripette Mandibule Verrue Sanguin Grincheux Boudin Raclure Muqueuse Gloups'.split(' ');
export function nomAleatoire(kind, rng) {
  const d = CREATURES[kind], pick = a => a[Math.floor(rng() * a.length)];
  if (kind === 'huissier') return 'Maître Scellé';
  if (d.heros) return pick(PRENOMS) + ' ' + pick(TITRES);
  if (kind === 'comte') return 'Comte ' + pick(['Anémique', 'Orlok-Durand', 'de Sous-Bois', 'Hémorragie', 'de la Tombe-Neuve']);
  return pick(MONSTRES) + (rng() < .25 ? ' ' + pick(['Junior', 'l’Ancien', 'Deux', 'le Moite', 'le Discret']) : '');
}
