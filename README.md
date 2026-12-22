# GANOPOLY 🐘

Jeu de **Monopoly Belgique** revisité sur le thème de **Ganesh**, dans un style aquarelle doux inspiré de l’univers *Babar*.  
Application **100% frontend** (sans backend) : logique de jeu, IA et données embarquées en JSON.

## Fonctionnalités

- **Plateau Monopoly Belgique** (40 cases) : rues belges, gares, compagnies, taxes, Chance/Caisse de Communauté.
- **Règles principales** : dés (3 doubles = prison), achat/enchères, loyers (monopole, maisons/hôtels), construction équilibrée, hypothèque, échanges simples, faillite.
- **Modes de jeu** :
  - **Pass & Play** : 2 à 4 joueurs humains sur le même écran.
  - **Solo vs IA** : 1 humain contre 1 à 3 IA (décisions simples côté client).
- **Interface** : écran d’accueil, plateau, journal d’actions, cartes, enchères, écran de fin.
- **Données** : `src/data/board.json`, `src/data/chance.json`, `src/data/community.json`, `src/data/config.json`.

## Stack

- [Vue 3](https://vuejs.org/) + [TypeScript](https://www.typescriptlang.org/) (strict)
- [Vite](https://vitejs.dev/)
- [Vitest](https://vitest.dev/) pour les tests unitaires
- CSS pur (sans librairie UI lourde)

## Prérequis

- Node.js 20+ (recommandé)
- npm

## Installation & lancement

```bash
npm install
npm run dev
```

Puis ouvrir l’URL affichée par Vite (par défaut `http://localhost:5173`).

## Build production

```bash
npm run build
npm run preview
```

## Tests

```bash
npm run test:ci
```

Les tests couvrent la logique critique : dés, loyers/monopole, construction, achats, faillite.

## Docker

### Build de l’image

```bash
docker build -t ganopoly .
```

### Lancer le conteneur

```bash
docker run --rm -p 8080:80 ganopoly
```

Puis ouvrir [http://localhost:8080](http://localhost:8080).

## Structure du projet

```text
.
├── src/
│   ├── components/      # UI (accueil, plateau, fin de partie)
│   ├── data/            # Données JSON du jeu
│   ├── engine/          # Règles et moteur de jeu + tests
│   ├── App.vue
│   ├── main.ts
│   ├── style.css
│   └── types.ts
├── Dockerfile
├── index.html
├── package.json
└── vite.config.ts
```

## Notes

- Jeu local uniquement (pas de backend). L’état n’est pas persisté entre rechargements.
- Projet pédagogique / démo : règles Monopoly Belgique implémentées dans une version compacte et jouable.

## Licence

Projet de formation / démonstration.
