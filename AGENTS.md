# GANOPOLY

Jeu de **Monopoly Belgique** revisité sur le thème de **Ganesh**, illustré dans un style dessin/aquarelle doux et chaleureux **façon Babar**. Application **100 % frontend** (sans backend) avec données du plateau et cartes stockées en JSON.
Le jeux est disponible en anglais et en français.

## Stack & contraintes

* **Backend** : Aucun. Toute la logique de jeu, la gestion des tours, des transactions et de l'IA tournent côté client (avec sauvegarde optionnelle en `localStorage`).
* **Frontend** : Framework moderne au choix (ex. Angular 22 standalone / Vue) faire des composants avec TypeScript strict et CSS pur (ou Tailwind léger, **pas de grosse librairie de composants lourds**).
* **Données** : Stockées dans des fichiers statiques JSON (`board.json`, `chance.json`, `community.json`, `config.json`).
* **Simplicité** : Pas de mockups inutiles ni de sur-architecture ; garder le code court, modulaire et lisible.

## Règles du jeu (strictes — Monopoly Belgique)

* Respecter toutes les règles officielles du **Monopoly Belgique** (40 cases : Rue Neuve, Avenue Louise, Grand-Place, gares belges, services publics, etc., adaptées visuellement à l'univers GANOPOLY).
* **Déplacement & dés** : 2 dés, règle des doubles (rejouer ; 3 doubles consécutifs = direction la Prison).
* **Achat & enchères** : Possibilité d'acheter une propriété libre ou de la refuser (mise aux enchères entre joueurs).
* **Loyers & constructions** : Groupes de couleurs, doublement du loyer si monopole, achat/vente de maisons (jusqu'à 4) et d'hôtels, hypothèque / levée d'hypothèque.
* **Échanges** : Négociation simple entre joueurs (argent et propriétés).
* **Cartes** : Pioches *Chance* et *Caisse de Communauté* (effets monétaires, déplacements, sorties de prison).
* **Modes supportés** :
  1. **Local multijoueur (Pass & Play)** : 2 à 4 joueurs humains sur le même écran.
  2. **Solo vs IA** : 1 joueur humain + 1 à 3 ordinateurs (IA simple côté frontend qui gère l'achat, la construction et les loyers).
* **Fin de partie** : Faillite progressive des joueurs ; le dernier joueur solvable gagne. Afficher une petite animation de félicitation en cas de victoire et une animation douce de défaite sinon.

## Structure des données JSON (frontend)

* `src/data/board.json` : Les 40 cases du plateau belge (id, nom, type, groupe de couleur, prix d'achat, loyers nu/1-4 maisons/hôtel, coût de construction, valeur d'hypothèque, illustration).
* `src/data/chance.json` : Liste des cartes Chance (id, titre, texte, action, montant/destination).
* `src/data/community.json` : Liste des cartes Caisse de Communauté.

## Testing (simple & économe)

* **Unitaires** (`npm run test:ci` minimal) : Tester uniquement la logique critique du moteur de jeu :
  * Lancer de dés et gestion des 3 doubles.
  * Calcul des loyers (terrain nu, monopole, maisons/hôtels).
  * Transactions, achats, hypothèques et détection de faillite.
  * Effets des cartes Chance et Caisse de Communauté.
* Ne pas générer de gros jeux de tests E2E ni de mocks complexes.