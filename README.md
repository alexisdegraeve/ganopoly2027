# GANOPOLY 🐘 (Angular)

Jeu de **Monopoly Belgique** revisité sur le thème de **Ganesh** (style aquarelle doux façon *Babar*).  
Application **100% frontend** (sans backend), migrée en **Angular standalone** (signals).

## Fonctionnalités

- Plateau Monopoly Belgique (40 cases), données JSON (`src/assets/*.json`)
- Règles : dés (3 doubles = prison), achat/enchères, loyers (monopole/maisons/hôtel), construction équilibrée, hypothèque, échanges simples, prison, faillite
- Modes : **Pass & Play** (2-4) et **Solo vs IA**
- UI : accueil, plateau, HUD joueurs/journal, actions, enchères, propriété, fin de partie

## Stack

- Angular (standalone, `signal/computed/input/output`)
- TypeScript strict
- CSS pur

## Structure

```text
src/app/
  models/        # interfaces (Tile, Player, Card, GameState...)
  services/      # BoardDataService, GameEngineService, règles/logic
  components/    # board, player-hud, dice, modals (.ts/.html/.css)
  pages/game/    # assemblage principal
src/assets/      # board.json, chance.json, community.json, config.json
```

## Démarrage

```bash
npm install
npm start
```

## Build

```bash
npm run build
```

Sortie : `dist/ganopoly/browser/`.
