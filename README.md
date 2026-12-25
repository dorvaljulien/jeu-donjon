# Malfosse

Jeu de gestion de donjon en 3D pour téléphone, dans l'esprit des classiques du genre, avec un univers et des graphismes originaux. Vous êtes Régisseur : creusez, bâtissez, recrutez des monstres, giflez-les si nécessaire, et recevez les héros.

- Campagne de dix missions, bac à sable paramétrable (terrain, héros, voisin rival, numéro de parcelle).
- 13 salles, 12 créatures, 9 héros, 8 pièges, 4 portes, 8 sorts, un arbre de recherche, une Chaudière.
- Tout est fabriqué ici : modèles sculptés par le code, textures, sons et musique synthétisés.

## Lancer
`npx http-server web` puis ouvrir la page, ou installer l'APK construit par `android/construire.sh`.

## Organisation
| Dossier | Rôle |
|---|---|
| `web/js/sim/` | Simulation pure (10 pas par seconde, déterministe, sans rendu) : monde, IA, larbins, héros, rival, niveaux |
| `web/js/render/` | Rendu Three.js : terrain, lumière précalculée, acteurs articulés, effets |
| `web/js/ui/` | Gestes, interface, écrans, répliques de Maître Fiel |
| `web/js/audio.js` | Sons et musique générés |
| `tools/` | Fabrication des modèles (`generer.mjs`), textures (`textures.py`), icônes, bancs d'essai |
| `tests/` | Tests Node, parties automatiques (`partie.mjs`), joueur automatique de campagne (`campagne.mjs`) |
| `android/` | Enveloppe Android minimale et script de construction |

`npm test` vérifie les missions, les sauvegardes et le bac à sable. `node tests/campagne.mjs n4 1 2000 v` fait jouer la mission 4 par un robot.

Polices : Grenze Gotisch et Alegreya Sans (OFL). Rendu : three.js (MIT).
