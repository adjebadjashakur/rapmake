<div align="center">

# ⚡ rapMake

**Votre journal de stage, transformé en rapports professionnels.**

Saisissez votre journée en quelques minutes, retrouvez-la dans un calendrier et générez vos rapports journaliers et hebdomadaires en PDF, prêts à être déposés.

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![TanStack Start](https://img.shields.io/badge/TanStack_Start-1.168-FF4154)](https://tanstack.com/start)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Nitro](https://img.shields.io/badge/Nitro-3-00DC82)](https://nitro.build)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.45-C5F74F)](https://orm.drizzle.team)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522.12-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org)

</div>

---

## Sommaire

- [Aperçu](#aperçu)
- [Stack technique](#stack-technique)
- [Prérequis](#prérequis)
- [Démarrage rapide](#démarrage-rapide)
- [Configuration](#configuration)
- [Scripts disponibles](#scripts-disponibles)
- [Structure du projet](#structure-du-projet)
- [Routes de l'application](#routes-de-lapplication)
- [API REST](#api-rest)
- [Build et déploiement](#build-et-déploiement)
- [Qualité et tests](#qualité-et-tests)
- [Dépannage](#dépannage)

---

## Aperçu

**rapMake** est une application web personnelle de suivi de stage. Elle permet de saisir
son rapport journalier, de le retrouver dans un calendrier et de générer des **rapports
PDF** (journaliers et hebdomadaires) prêts à être déposés. L'outil ne demande **aucun
compte ni inscription** : le profil du stagiaire est enregistré en base et réutilisé
dans chaque document.

### Fonctionnalités

- 📝 **Rapport journalier** — date, horaires, actualité clé, résumé, tâches, technologies,
  difficultés/solutions, plan du lendemain, besoin d'aide, commentaires et statut
  (`brouillon`, `terminé`, `archivé`). Sauvegarde automatique des modifications.
- ⚡ **Modèles rapides** — enregistrez vos tâches et technologies récurrentes dans le
  navigateur pour préremplir un rapport en un clic.
- 📎 **Pièces jointes** — ajout de fichiers (10 Mo max par défaut), aperçu intégré des
  images et PDF, téléchargement, suppression et recherche par nom de fichier.
- 🗓️ **Calendrier et tableau de bord** — progression du stage, jours documentés, semaines
  couvertes, brouillons en attente et accès rapide aux rapports.
- 📄 **PDF soignés** — rapport journalier (avec annexes des pièces jointes) et rapport
  hebdomadaire générés côté serveur avec jsPDF.
- 🔔 **Rappels de saisie** — notification navigateur ou toast à l'heure et les jours
  ouvrés de votre choix.
- 💾 **Sauvegarde** — export JSON complet (profil, rapports et pièces jointes encodées
  en base64).
- 📱 **Interface responsive** — navigation latérale sur desktop, barre inférieure sur
  mobile, polices Fraunces & Manrope.

### Flux d'architecture

```text
Navigateur (React 19 + TanStack Start)
   │  /api/*  (proxy Vite en développement)
   ▼
Nitro (server/api/**)  ──►  services.ts  ──►  PostgreSQL  (Drizzle ORM)
                                 │
                                 ├──►  uploads/  (pièces jointes sur disque)
                                 └──►  jsPDF  (rapports PDF)
```

---

## Stack technique

| Couche       | Technologie                                                      | Rôle                                      |
| ------------ | ---------------------------------------------------------------- | ----------------------------------------- |
| **Front**    | React 19, TanStack Start, TanStack Router, TanStack Query        | UI, routage par fichiers, SSR, cache      |
| **Styles**   | Tailwind CSS v4, shadcn/ui (`new-york`), lucide-react, sonner    | Design system, composants, icônes, toasts |
| **API**      | Nitro 3 + h3                                                     | Routes REST `/api/**`, upload multipart   |
| **Base**     | PostgreSQL 16, Drizzle ORM, `pg`                                 | Schéma typé, requêtes, pool de connexions |
| **PDF**      | jsPDF                                                            | Rapports journaliers et hebdomadaires     |
| **Fichiers** | Stockage disque local (`uploads/`)                               | Pièces jointes servies par l'API          |
| **Qualité**  | TypeScript strict, ESLint 9, Prettier, Vitest 4, Testing Library | Vérification statique et tests            |

---

## Prérequis

| Outil          | Version minimale | Note                                                       |
| -------------- | ---------------- | ---------------------------------------------------------- |
| **Node.js**    | `>= 22.12`       | Requis par `@tanstack/react-start` (LTS 22 ou plus récent) |
| **npm**        | `>= 10`          | Fourni avec Node.js 22+                                    |
| **Docker**     | Compose v2       | Optionnel — pour PostgreSQL en conteneur (port `5433`)     |
| **PostgreSQL** | 16               | Alternative locale si vous n'utilisez pas Docker           |

Vérifiez votre environnement :

```bash
node -v   # v22.12 ou supérieur
npm -v
docker --version
```

> Les ports **8080** (application), **3001** (API) et **5433** (PostgreSQL Docker)
> doivent être disponibles.

---

## Démarrage rapide

Depuis le clonage jusqu'à l'application en ligne, **5 commandes suffisent** :

```bash
# 1. Cloner le dépôt
git clone https://github.com/adjebadjashakur/rapmake.git
cd rapmake

# 2. Installer les dépendances (installation reproductible depuis package-lock.json)
npm ci

# 3. Créer le fichier d'environnement
cp .env.example .env

# 4. Démarrer PostgreSQL 16 en Docker et attendre qu'il soit prêt
docker compose up -d --wait postgres

# 5. Créer les tables puis lancer l'application et l'API
npm run db:migrate
npm run dev
```

Ouvrez ensuite **[http://localhost:8080](http://localhost:8080)** 🎉

> `npm ci` peut être remplacé par `npm install`. Sur Windows, utilisez WSL ou Git Bash,
> ou lancez les deux serveurs dans deux terminaux séparés : `npm run dev:api` puis
> `npm run dev:app`.

### Services démarrés

`npm run dev` lance **deux serveurs** en parallèle :

| Service                | URL                              | Rôle                                             |
| ---------------------- | -------------------------------- | ------------------------------------------------ |
| **Application** (Vite) | http://localhost:8080            | Interface, HMR, proxy `/api` → `:3001`           |
| **API** (Nitro)        | http://localhost:3001            | REST, PDF et pièces jointes                      |
| **Healthcheck**        | http://localhost:3001/api/health | État de l'API et de la base (`"database": "up"`) |
| **PostgreSQL**         | `localhost:5433`                 | Conteneur `rapmaker-db` (volume `postgres_data`) |

Au démarrage, le log `[db] schema ready` confirme la connexion à la base. Les tables sont
également créées automatiquement par `ensureSchema()` (filet de sécurité idempotent) si
vous omettez `npm run db:migrate` — cette commande reste néanmoins recommandée pour
suivre les migrations.

### Alternative : PostgreSQL local (sans Docker)

1. Créez la base et l'utilisateur dans votre PostgreSQL local :

   ```sql
   CREATE DATABASE rapmaker;
   ```

2. Adaptez la connexion dans `.env` (port `5432` par défaut d'une installation locale) :

   ```dotenv
   DATABASE_URL=postgresql://utilisateur:motdepasse@localhost:5432/rapmaker
   ```

3. Appliquez les migrations puis démarrez :

   ```bash
   npm run db:migrate
   npm run dev
   ```

---

## Configuration

Toute la configuration serveur passe par le fichier `.env` à la racine
(voir `.env.example`). Ce fichier est **ignoré par Git** : ne versionnez jamais vos
secrets.

| Variable        | Obligatoire | Valeur par défaut (`.env.example`)                       | Description                               |
| --------------- | :---------: | -------------------------------------------------------- | ----------------------------------------- |
| `DATABASE_URL`  |     ✅      | `postgresql://postgres:postgres@localhost:5433/rapmaker` | Chaîne de connexion PostgreSQL            |
| `UPLOAD_DIR`    |     ❌      | `./uploads`                                              | Dossier disque des pièces jointes         |
| `MAX_FILE_SIZE` |     ❌      | `10485760`                                               | Taille max d'un fichier en octets (10 Mo) |

> Les identifiants `postgres`/`postgres` du `docker-compose.yml` sont réservés au
> développement local. En production, utilisez un utilisateur et un mot de passe dédiés.

Le serveur de production reconnaît aussi `PORT` (ou `NITRO_PORT`, défaut `3000`) et
`HOST` (ou `NITRO_HOST`).

---

## Scripts disponibles

| Script                | Description                                            |
| --------------------- | ------------------------------------------------------ |
| `npm run dev`         | App + API en développement (`vite` + `nitro`)          |
| `npm run dev:app`     | Application seule (Vite, port 8080)                    |
| `npm run dev:api`     | API seule (Nitro, port 3001)                           |
| `npm run build`       | Build de production (`.output/`)                       |
| `npm run build:dev`   | Build en mode développement                            |
| `npm run preview`     | Prévisualisation du build                              |
| `npm run lint`        | Analyse ESLint                                         |
| `npm run format`      | Formatage Prettier (`--write`)                         |
| `npm run typecheck`   | Vérification TypeScript (`tsc --noEmit`)               |
| `npm test`            | Tests Vitest (exécution unique)                        |
| `npm run test:watch`  | Tests Vitest en mode surveillance                      |
| `npm run db:migrate`  | Applique les migrations SQL de `server/db/migrations/` |
| `npm run db:generate` | Génère une migration à partir de `server/db/schema.ts` |
| `npm run db:push`     | Pousse directement le schéma vers la base (dev)        |
| `npm run db:studio`   | Ouvre Drizzle Studio                                   |

---

## Structure du projet

```text
rapmake/
├── docker-compose.yml          # PostgreSQL 16 (port 5433, healthcheck, volume)
├── drizzle.config.ts           # Configuration Drizzle Kit
├── nitro.config.ts             # Configuration de l'API Nitro (preset node-server)
├── vite.config.ts              # TanStack Start + proxy /api → localhost:3001
├── eslint.config.js            # Règles ESLint
├── vitest.config.ts            # Configuration des tests
├── server/
│   ├── api/                    # Routes REST (un fichier = une route)
│   │   ├── health.get.ts
│   │   ├── profile.get.ts
│   │   ├── profile.post.ts
│   │   ├── reports.get.ts
│   │   ├── reports.post.ts
│   │   ├── reports/[id].get.ts
│   │   ├── reports/[id].put.ts
│   │   ├── reports/[id].delete.ts
│   │   ├── reports/by-date/[date].get.ts
│   │   ├── reports/[id]/attachments.get.ts
│   │   ├── reports/[id]/attachments.post.ts
│   │   ├── attachments/[id].delete.ts
│   │   ├── attachments/[id]/download.get.ts
│   │   ├── attachments/[id]/preview.get.ts
│   │   ├── attachments/search.get.ts
│   │   ├── pdf/daily/[id].get.ts
│   │   ├── pdf/weekly.get.ts
│   │   └── backup.get.ts
│   ├── services.ts             # Logique métier (profil, rapports, PJ, PDF, sauvegarde)
│   ├── db/
│   │   ├── client.ts           # Pool pg + client Drizzle
│   │   ├── schema.ts           # Tables profiles, reports, attachments + types
│   │   ├── ensureSchema.ts     # Création idempotente des tables au démarrage
│   │   ├── migrate.ts          # Runner de migrations Drizzle
│   │   └── migrations/         # SQL + métadonnées Drizzle (journal, snapshot)
│   ├── plugins/db.ts           # Initialisation du schéma au démarrage Nitro
│   ├── storage/fileStorage.ts  # Écriture / lecture / suppression des fichiers
│   └── utils/pdfGenerator.ts   # Génération PDF journalière et hebdomadaire (jsPDF)
├── src/
│   ├── routes/                 # Pages TanStack Start (routing par fichiers)
│   │   ├── __root.tsx          # Shell HTML, QueryClient, Toaster
│   │   ├── index.tsx           # Page d'accueil
│   │   ├── _authenticated.tsx  # Layout applicatif (sidebar + navigation mobile)
│   │   ├── _authenticated.dashboard.tsx
│   │   ├── _authenticated.reports.index.tsx
│   │   ├── _authenticated.reports.new.tsx
│   │   ├── _authenticated.reports.$id.tsx
│   │   ├── _authenticated.weekly.tsx
│   │   ├── _authenticated.calendar.tsx
│   │   └── _authenticated.settings.tsx
│   ├── components/             # ReportForm, BrandMark, Loader, ui/ (shadcn)
│   ├── lib/                    # api.ts, dates.ts, format.ts, reminders.ts, ...
│   ├── test/                   # Tests Vitest (environnement jsdom)
│   ├── routeTree.gen.ts        # Arbre de routes généré automatiquement
│   └── styles.css              # Design system Tailwind v4 (tokens oklch)
├── public/                     # favicon.svg, robots.txt
├── uploads/                    # Pièces jointes (créé à l'usage, non versionné)
├── .env.example                # Modèle de configuration d'environnement
└── package.json
```

> `src/routes/routeTree.gen.ts` est généré par TanStack Router : ne le modifiez pas à la
> main. Le préfixe `_authenticated` désigne un **layout** de routage, pas un contrôle
> d'accès — l'application est mono-utilisateur et sans authentification.

---

## Routes de l'application

| URL            | Page                                                                |
| -------------- | ------------------------------------------------------------------- |
| `/`            | Accueil et lancement vers le tableau de bord                        |
| `/dashboard`   | Tableau de bord (progression, statistiques, rappels)                |
| `/reports`     | Liste des rapports journaliers (filtres, recherche, pièces jointes) |
| `/reports/new` | Création d'un rapport journalier                                    |
| `/reports/:id` | Édition d'un rapport, pièces jointes et export PDF                  |
| `/weekly`      | Rapports hebdomadaires et génération du PDF de la semaine           |
| `/calendar`    | Calendrier mensuel des journées renseignées                         |
| `/settings`    | Profil du stage, rappels de saisie et sauvegarde JSON               |

---

## API REST

Toutes les réponses sont en **JSON** avec des clés en **camelCase** (`reportDate`,
`keyUpdate`, `needsHelp`, …). Les erreurs utilisent le format standard h3
(`statusCode`, `statusMessage`).

| Méthode  | Route                               | Description                                                                             |
| -------- | ----------------------------------- | --------------------------------------------------------------------------------------- |
| `GET`    | `/api/health`                       | État de l'API et de la base (`status`, `database`, `timestamp`)                         |
| `GET`    | `/api/profile`                      | Profil du stagiaire (créé vide au premier démarrage)                                    |
| `POST`   | `/api/profile`                      | Crée ou met à jour le profil                                                            |
| `GET`    | `/api/reports`                      | Liste des rapports, triés par date décroissante                                         |
| `POST`   | `/api/reports`                      | Crée un rapport — `reportDate` obligatoire (`YYYY-MM-DD`), `409` si la date existe déjà |
| `GET`    | `/api/reports/:id`                  | Détail d'un rapport (`404` si introuvable)                                              |
| `PUT`    | `/api/reports/:id`                  | Met à jour un rapport — vérifie l'unicité de la date (`409`)                            |
| `DELETE` | `/api/reports/:id`                  | Supprime le rapport, ses pièces jointes (base + fichiers)                               |
| `GET`    | `/api/reports/by-date/:date`        | Rapport correspondant à une date (`400` si format invalide)                             |
| `GET`    | `/api/reports/:id/attachments`      | Liste des pièces jointes d'un rapport                                                   |
| `POST`   | `/api/reports/:id/attachments`      | Ajoute une pièce jointe (`multipart/form-data`, champ `file`)                           |
| `GET`    | `/api/attachments/:id/download`     | Télécharge le fichier original                                                          |
| `GET`    | `/api/attachments/:id/preview`      | Aperçu `inline` (images, PDF) — `415` pour les autres types                             |
| `GET`    | `/api/attachments/search?q=...`     | Recherche par nom de fichier → identifiants de rapports                                 |
| `DELETE` | `/api/attachments/:id`              | Supprime la pièce jointe (base + fichier)                                               |
| `GET`    | `/api/pdf/daily/:id`                | PDF du rapport journalier (`?preview=true` pour l'affichage inline)                     |
| `GET`    | `/api/pdf/weekly?from=&to=&weekNo=` | PDF hebdomadaire — `from` et `to` obligatoires, `weekNo` optionnel                      |
| `GET`    | `/api/backup`                       | Export JSON complet (profil, rapports, pièces jointes en base64)                        |

### Exemples

```bash
# Vérifier la santé de l'API et de la base
curl http://localhost:3001/api/health

# Lister les rapports
curl http://localhost:3001/api/reports

# Télécharger le PDF d'un rapport journalier
curl -OJ "http://localhost:3001/api/pdf/daily/<report-id>"

# Télécharger le PDF hebdomadaire d'une semaine
curl -OJ "http://localhost:3001/api/pdf/weekly?from=2026-10-05&to=2026-10-09&weekNo=1"
```

> **Statuts des rapports** : `brouillon` (valeur par défaut), `termine`, `archive`.
> Un seul rapport peut exister par date : les doublons renvoient `409` avec l'identifiant
> du rapport existant dans `data.reportId`.

---

## Build et déploiement

```bash
# Construire le serveur de production (front + API dans .output/)
npm run build

# Démarrer le serveur Node (port 3000 par défaut, surchargeable via PORT)
node --env-file=.env .output/server/index.mjs
```

Le serveur de production sert **l'application et l'API** sur le même port. Vérifiez
ensuite `http://localhost:3000/api/health`.

### Checklist de mise en production

- Node.js **≥ 22.12** installé sur le serveur.
- `DATABASE_URL` pointant vers une base PostgreSQL accessible et sauvegardée.
- Migrations appliquées : `npm run db:migrate`.
- Répertoire `UPLOAD_DIR` **persistant et inscriptible** (les pièces jointes y sont
  stockées sur disque).
- Variables d'environnement définies dans l'environnement du processus (ou via
  `--env-file`).
- Reverse proxy HTTPS (Nginx, Caddy…) recommandé devant le port applicatif.
- **Sécurité** : l'application n'embarque pas d'authentification. Elle est conçue pour un
  usage personnel/local ; avant une exposition publique, ajoutez une protection d'accès.
- **Serverless** : un système de fichiers éphémère ne convient pas aux pièces jointes.
  Remplacez `server/storage/fileStorage.ts` par un stockage objet (S3, R2, …) avant
  d'y déployer l'application.

---

## Qualité et tests

```bash
npm run typecheck   # TypeScript strict — 0 erreur
npm run lint        # ESLint — 0 erreur
npm test            # Vitest — tests de routage
npm run build       # Build de production — .output/
```

| Vérification        | Commande            | Résultat attendu             |
| ------------------- | ------------------- | ---------------------------- |
| Types               | `npm run typecheck` | Aucune erreur                |
| Lint                | `npm run lint`      | Aucun avertissement bloquant |
| Tests               | `npm test`          | Tests de routage au vert     |
| Build de production | `npm run build`     | Dossier `.output/` généré    |

Le test fourni vérifie que la route `/` correspond bien à une page de l'application et
ne tombe pas sur la page « introuvable ».

---

## Dépannage

| Symptôme                                                     | Cause probable                          | Solution                                                                                                          |
| ------------------------------------------------------------ | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL environment variable is not set`               | Fichier `.env` absent                   | `cp .env.example .env` puis relancer                                                                              |
| `/api/health` renvoie `"database": "down"` ou `ECONNREFUSED` | PostgreSQL pas démarré ou mauvaise URL  | `docker compose up -d --wait postgres` ; sinon vérifiez le port dans `DATABASE_URL` (`5433` Docker, `5432` local) |
| Port `5433` déjà utilisé                                     | Un autre PostgreSQL écoute sur ce port  | Modifiez le mapping dans `docker-compose.yml` **et** `DATABASE_URL` en conséquence                                |
| Port `8080` ou `3001` déjà utilisé                           | Processus précédent encore actif        | Arrêtez-le, ou lancez `npm run dev:api` et `npm run dev:app` séparément                                           |
| `Can't find meta/_journal.json file`                         | Métadonnées de migration manquantes     | Mettez à jour le dépôt puis `npm ci` ; sinon `npm run db:push`                                                    |
| `409 — Un rapport existe déjà pour cette date`               | Un rapport existe déjà pour ce jour     | Ouvrez le rapport existant (`data.reportId`) ou choisissez une autre date                                         |
| `400 — Le champ reportDate est obligatoire`                  | Date absente de la requête              | Fournissez `reportDate` au format `YYYY-MM-DD`                                                                    |
| `415 — Aperçu indisponible pour ce type de fichier`          | Type non prévisualisable                | Utilisez `/api/attachments/:id/download`                                                                          |
| `Fichier trop volumineux`                                    | Dépassement de `MAX_FILE_SIZE`          | Ajustez `MAX_FILE_SIZE` dans `.env` puis redémarrez                                                               |
| `npm run dev` ne démarre qu'un seul serveur                  | `&` non supporté par le shell (Windows) | Utilisez WSL/Git Bash ou deux terminaux                                                                           |
| Les pièces jointes disparaissent après redéploiement         | Disque non persistant                   | Configurez un volume persistant pour `UPLOAD_DIR`                                                                 |

Pour repartir d'une base propre avec Docker :

```bash
docker compose down -v          # supprime le conteneur et le volume de données
docker compose up -d --wait postgres
npm run db:migrate
```

---

<div align="center">

**rapMake** — suivi de stage simple, rapports PDF prêts à déposer.

Réalisé par [@adjebadjashakur](https://github.com/adjebadjashakur) · [Signaler un problème](https://github.com/adjebadjashakur/rapmake/issues)

</div>
