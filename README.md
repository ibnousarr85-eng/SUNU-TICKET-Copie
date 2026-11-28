# SUNU TICKET

Projet pédagogique Node.js réalisé dans le cadre du module MEAN à BEM Tech.

## Présentation

Sunu Ticket est une application pédagogique de billetterie permettant de gérer des lignes de transport, calculer les tarifs, générer des billets, produire des rapports de ventes et exposer une API HTTP.

## Technologies utilisées

- Node.js
- JavaScript ES Modules
- npm
- MongoDB
- API HTTP native Node.js
- node:test

## Installation

Installer les dépendances :

```bash
npm install
```

Créer le fichier `.env` à partir de `.env.example` :

Sous Windows PowerShell :

```powershell
Copy-Item .env.example .env
```

Générer les données :

```bash
npm run donnees
```

## Commandes disponibles

```bash
node 01-ordre.js
node 02-blocage.js

npm run billet -- --ligne A --de Dakar --a Rufisque --heure 07:10

npm run rapport -- --du 2026-10-19 --au 2026-10-25

npm run quai
npm run flux
node 06b-tout-charger.js

npm run serveur
npm run dev

npm run import
npm run surveiller

npm test
```

## Base de données

Le projet utilise MongoDB avec une base nommée `billetterie`.

La connexion est configurée dans le fichier `.env`.

## API HTTP

Le serveur fonctionne sur le port 4000.

Principales routes :

- GET `/lignes`
- GET `/lignes/A`
- GET `/lignes/A/passages?gare=Hann&apres=07:00`
- POST `/billets`

## Tests

Les tests automatiques sont exécutés avec :

```bash
npm test
```

## Résultat attendu

Le rapport JavaScript et l'agrégation MongoDB doivent produire le même chiffre d'affaires :

**2 190 000 FCFA**

Projet réalisé dans le cadre du TD Node.js – Sunu Ticket.