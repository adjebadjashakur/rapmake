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
  (`brouillon`, `terminé`, `archivé`). Projet associé, champs personnalisés, signature
  électronique et sauvegarde automatique des modifications.
- 📁 **Suivi de projets** — suivez **un ou deux projets en parallèle** (ou plus) depuis la
  page **Configuration** : nom unique, code, description, couleur et archivage. Chaque
  rapport est rattaché à un projet (ou reste général), les tableaux de bord, le
  calendrier, les listes, les filtres et les PDF distinguent les projets, et plusieurs
  rapports peuvent être rédigés le même jour pour des projets différents.
- 🧩 **Chapitres dynamiques** — personnalisez l'ordre, les titres, l'affichage et le type
  (`texte court`, `texte long`, `liste`) des 10 chapitres intégrés et ajoutez vos propres
  champs `custom_*` depuis le **menu de configuration**. Les champs sont enregistrés par
  rapport et repris dans le formulaire, les PDF, le Markdown et le CSV.
- ✍️ **Double signature électronique** — importez jusqu'à deux images PNG/JPEG (2 Mo
  max), l'une pour **le stagiaire** et l'autre pour **le maître de stage**, avec le nom
  et la fonction de chacun dans la configuration. Chaque rapport peut inclure
  séparément l'une, l'autre ou les deux signatures avec des informations
  personnalisables ; dans le PDF, chaque signature incluse est apposée directement dans
  le bloc **Visas** (zone Date renseignée et zone Signature avec l'image, le nom et la
  fonction). Les exports Markdown et CSV reprennent les deux signatures.
- ⚡ **Modèles rapides** — enregistrez vos tâches et technologies récurrentes en base
  pour préremplir un rapport en un clic, puis supprimez-les depuis le formulaire via une
  modale de confirmation maison.
- 📎 **Pièces jointes sécurisées** — ajout de fichiers (10 Mo max par défaut), aperçu
  intégré des images et PDF, téléchargement, suppression et recherche par nom de fichier.
  Les pièces jointes s'ajoutent **après l'enregistrement du rapport** (mention sur la
  page « Rapport journalier »). Les extensions et types MIME sont filtrés, les fichiers
  servis avec `nosniff`.
- 🗓️ **Calendrier et tableau de bord** — progression du stage, jours documentés, semaines
  couvertes, brouillons en attente, suivi par projet (nombre de rapports, heures, dernier
  rapport) et accès rapide aux rapports, y compris plusieurs rapports le même jour.
- 🎓 **Dossier de stage** — documents administratifs et check-list (statut, échéance,
  notes, pièce jointe), jalons et livrables avec progression, et cadre du stage
  (établissement, formation, tuteur pédagogique, maître de stage, durée hebdomadaire,
  objectif d'heures, politique de télétravail).
- ⏱️ **Relevé mensuel d'heures** — jours ouvrés calculés depuis les rapports, télétravail,
  absences, congés et jours fériés, totaux mensuels et relevé PDF signable.
- 📄 **PDF soignés et personnalisables** — rapports journalier (avec annexes) et
  hebdomadaire, relevé mensuel et **bilan de stage** générés côté serveur avec jsPDF : page de garde, sommaire paginé, en-têtes avec logos, pied de page, mention
  de confidentialité et blocs de visa. Chaque page porte la mention obligatoire
  « **Document généré avec rapMake.** ». Les pièces jointes occupent une page dédiée :
  les images sont présentées en pleine page dans un cadre « **Aperçu de l'image** » avec
  un en-tête de page (date et nom du fichier), sans la carte « Fichier inclus dans le
  rapport » ; les autres fichiers affichent une carte « **Document joint** » avec leurs
  métadonnées. Les signatures électroniques incluses du stagiaire et/ou du maître de
  stage sont apposées dans les cases Date et Signature du bloc Visas.
  Une page dédiée **Apparence des PDF** dans la
  navigation propose **5 styles** dont un modèle **IFNTI** inspiré du logo de
  l'établissement (bleu, orange, gris et motifs géométriques), une palette principale
  et secondaire personnalisable, le choix de la police (sans serif, serif, monospace),
  l'alignement du texte (gauche, centré, justifié), la disposition (standard, compact,
  éditorial), l'ambiance de la page de garde, la taille des logos, un filigrane, un
  texte de pied de page et le masquage sélectif des informations (page de garde,
  sommaire, logos, informations du stage, coordonnées, confidentialité, visas, pied de
  page, numéros de page), avec un aperçu en direct réaliste et paginé.
- 📦 **Exports complets** — journal Markdown, rapports CSV (UTF-8, `;`, compatible Excel)
  et archive ZIP (sauvegarde JSON, PDF journaliers et pièces jointes, relevés mensuels,
  bilan, dossier de stage, Markdown et CSV).
- 🔔 **Rappels de saisie** — notification navigateur ou toast à l'heure et les jours
  ouvrés de votre choix, y compris via le service worker.
- 💾 **Sauvegarde et restauration** — export JSON v5 complet (projet, profil et
  configuration des chapitres, signatures électroniques du stagiaire et du maître de
  stage, logos, rapports avec champs personnalisés et les deux signatures, pièces
  jointes, modèles, documents, jalons et journées de stage) et restauration
  transactionnelle depuis les réglages. Les sauvegardes v1 à v4 restent importables.
- 🪟 **Modales maison** — confirmations de suppression, restaurations et actions
  sensibles utilisent des modales accessibles conçues dans le style de l'application
  (portail, piège de focus, touche Échap, verrouillage du défilement), sans
  `window.confirm`/`alert` natif.
- 🌙 **Mode sombre** — thème clair/sombre mémorisé, sans flash au chargement et respect
  de la préférence système.
- 📲 **PWA installable** — manifest, icônes et service worker (cache statique, hors-ligne
  partiel) ; installation depuis le navigateur.
- 🔐 **API validée** — schémas Zod sur toutes les entrées, erreurs JSON homogènes,
  limites de taille et en-têtes de sécurité.
- ♿ **Accessibilité** — lien d'évitement, navigation clavier, focus visible, libellés
  ARIA et contrastes adaptés aux deux thèmes.
- 📱 **Interface responsive** — navigation latérale sur desktop, barre inférieure sur
  mobile, polices Fraunces & Manrope.

### Flux d'architecture

```text
Navigateur (React 19 + TanStack Start)
   │  /api/*  (proxy Vite en développement)
   ▼
Nitro (server/api/**)  ──►  services.ts  ──►  PostgreSQL  (Drizzle ORM)
                                 │
                                 ├──►  uploads/  (pièces jointes, documents et logos)
                                 ├──►  jsPDF  (rapports, relevés et bilan PDF)
                                 └──►  export/  (Markdown, CSV, ZIP)
```

---

## Stack technique

| Couche          | Technologie                                                      | Rôle                                      |
| --------------- | ---------------------------------------------------------------- | ----------------------------------------- |
| **Front**       | React 19, TanStack Start, TanStack Router, TanStack Query        | UI, routage par fichiers, SSR, cache      |
| **Styles**      | Tailwind CSS v4, shadcn/ui (`new-york`), lucide-react, sonner    | Design system, composants, icônes, toasts |
| **API**         | Nitro 3 + h3                                                     | Routes REST `/api/**`, upload multipart   |
| **Base**        | PostgreSQL 16, Drizzle ORM, `pg`                                 | Schéma typé, requêtes, pool de connexions |
| **Validation**  | Zod 4                                                            | Contrôle strict des entrées serveur       |
| **PDF**         | jsPDF                                                            | Rapports, relevés mensuels et bilan       |
| **Fichiers**    | Stockage disque local (`uploads/`)                               | Pièces jointes, documents et logos        |
| **PWA**         | Service worker, manifest, notifications                          | Installation et rappels navigateur        |
| **Qualité**     | TypeScript strict, ESLint 9, Prettier, Vitest 4, Testing Library | Vérification statique et tests            |
| **Déploiement** | Docker multi-stage, GitHub Actions                               | Image de production et CI                 |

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

> Les ports **8080** (application), **3001** (API), **5433** (PostgreSQL Docker)
> et **3000** (image de production) doivent être disponibles.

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

> `npm ci` peut être remplacé par `npm install`. `npm run dev` utilise
> [`concurrently`](https://github.com/open-cli-tools/concurrently) et fonctionne donc
> aussi sous Windows ; vous pouvez sinon lancer `npm run dev:api` et `npm run dev:app`
> dans deux terminaux séparés.

### Services démarrés

`npm run dev` lance **deux serveurs** en parallèle (arrêt des deux avec `Ctrl+C`) :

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

### Alternative : tout lancer avec Docker

Le `docker-compose.yml` fournit aussi un service `app` qui construit l'image de
production (voir [Dockerfile](./Dockerfile)) et applique les migrations au démarrage :

```bash
docker compose up --build -d --wait
# Application : http://localhost:3000
# PostgreSQL  : localhost:5433
```

L'application et les pièces jointes sont conservées dans les volumes `postgres_data`
et `uploads_data`. Pour repartir de zéro :

```bash
docker compose down -v
```

> L'image applique `npm run build` puis démarre `.output/server/index.mjs`. Les
> migrations sont appliquées automatiquement au démarrage par `ensureSchema()` (et
> retentées au premier appel API si la base n'était pas encore prête).

---

## Configuration

Toute la configuration serveur passe par le fichier `.env` à la racine
(voir `.env.example`). Ce fichier est **ignoré par Git** : ne versionnez jamais vos
secrets.

| Variable         | Obligatoire | Valeur par défaut (`.env.example`)                       | Description                                       |
| ---------------- | :---------: | -------------------------------------------------------- | ------------------------------------------------- |
| `DATABASE_URL`   |     ✅      | `postgresql://postgres:postgres@localhost:5433/rapmaker` | Chaîne de connexion PostgreSQL                    |
| `UPLOAD_DIR`     |     ❌      | `./uploads`                                              | Dossier disque des pièces jointes                 |
| `MAX_FILE_SIZE`  |     ❌      | `10485760`                                               | Taille max d'un fichier en octets (10 Mo)         |
| `MIGRATIONS_DIR` |     ❌      | `server/db/migrations`                                   | Dossier des migrations SQL (utile en conteneur)   |
| `BACKUP_DIR`     |     ❌      | `backups`                                                | Dossier des sauvegardes SQL (`npm run db:backup`) |
| `BACKUP_KEEP`    |     ❌      | `14`                                                     | Nombre de sauvegardes SQL conservées (rotation)   |

> Les identifiants `postgres`/`postgres` du `docker-compose.yml` sont réservés au
> développement local. En production, utilisez un utilisateur et un mot de passe dédiés.

Le serveur de production reconnaît aussi `PORT` (ou `NITRO_PORT`, défaut `3000`) et
`HOST` (ou `NITRO_HOST`). Les tests d'intégration PostgreSQL s'activent en définissant
`TEST_DATABASE_URL` (voir [Qualité et tests](#qualité-et-tests)).

---

## Scripts disponibles

| Script                     | Description                                                      |
| -------------------------- | ---------------------------------------------------------------- |
| `npm run dev`              | App + API en développement via `concurrently` (`vite` + `nitro`) |
| `npm run dev:app`          | Application seule (Vite, port 8080)                              |
| `npm run dev:api`          | API seule (Nitro, port 3001)                                     |
| `npm run build`            | Build de production (`.output/`)                                 |
| `npm run build:dev`        | Build en mode développement                                      |
| `npm run preview`          | Prévisualisation du build                                        |
| `npm run start`            | Démarre le serveur de production (`.output/server/index.mjs`)    |
| `npm run lint`             | Analyse ESLint                                                   |
| `npm run format`           | Formatage Prettier (`--write`)                                   |
| `npm run typecheck`        | Vérification TypeScript front **et** serveur                     |
| `npm run typecheck:app`    | Vérification TypeScript du front uniquement (`tsconfig.json`)    |
| `npm run typecheck:server` | Vérification TypeScript du serveur (`tsconfig.server.json`)      |
| `npm test`                 | Tests Vitest (unitaires, composants, intégration si configurée)  |
| `npm run test:watch`       | Tests Vitest en mode surveillance                                |
| `npm run db:migrate`       | Applique les migrations SQL de `server/db/migrations/`           |
| `npm run db:generate`      | Génère une migration à partir de `server/db/schema.ts`           |
| `npm run db:backup`        | Sauvegarde PostgreSQL compressée dans `backups/` (rotation auto) |
| `npm run db:push`          | Pousse directement le schéma vers la base (dev)                  |
| `npm run db:studio`        | Ouvre Drizzle Studio                                             |

---

## Structure du projet

```text
rapmake/
├── Dockerfile                  # Build multi-stage : Vite/Nitro puis Node 22 slim
├── docker-compose.yml          # PostgreSQL 16 (port 5433) + service app (port 3000)
├── drizzle.config.ts           # Configuration Drizzle Kit
├── nitro.config.ts             # API Nitro (preset node-server, aliases, gestion d'erreurs)
├── tsconfig.json               # TypeScript front (src strict)
├── tsconfig.server.json        # TypeScript serveur (server strict, aliases #*)
├── vite.config.ts              # TanStack Start + proxy /api → localhost:3001
├── eslint.config.js            # Règles ESLint
├── vitest.config.ts            # Tests front (jsdom) et serveur (node)
├── .github/workflows/ci.yml    # CI : lint, types, migrations, tests, build, Docker
├── scripts/
│   └── backup-db.sh            # pg_dump compressé + rotation des sauvegardes
├── server/
│   ├── api/                    # Routes REST (un fichier = une route)
│   │   ├── health.get.ts
│   │   ├── profile.get.ts
│   │   ├── profile.post.ts
│   │   ├── profile/logo/[kind].get.ts|post.ts|delete.ts  # Logos PNG/JPEG (2 Mo max)
│   │   ├── profile/signature.get.ts|post.ts|delete.ts    # Signature du stagiaire (PNG/JPEG, 2 Mo max)
│   │   ├── profile/supervisor-signature.get.ts|post.ts|delete.ts  # Signature du maître de stage
│   │   ├── projects.get.ts|post.ts                       # Projets suivis
│   │   ├── projects/[id].get.ts|put.ts|delete.ts
│   │   ├── reports.get.ts          # Filtres ?from=&to=&status=&q=&projectId=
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
│   │   ├── templates.get.ts        # Modèles de rapports (base)
│   │   ├── templates.post.ts
│   │   ├── templates/[id].delete.ts
│   │   ├── stage/documents.get.ts|post.ts          # Documents administratifs
│   │   ├── stage/documents/[id].put.ts|delete.ts
│   │   ├── stage/documents/[id]/file.get.ts|post.ts|delete.ts
│   │   ├── stage/milestones.get.ts|post.ts         # Jalons et livrables
│   │   ├── stage/milestones/[id].put.ts|delete.ts
│   │   ├── stage/days.get.ts|post.ts               # Télétravail, absences, congés
│   │   ├── stage/days/[date].delete.ts
│   │   ├── stage/timesheet.get.ts                  # Relevé mensuel (JSON)
│   │   ├── pdf/daily/[id].get.ts
│   │   ├── pdf/weekly.get.ts
│   │   ├── pdf/timesheet.get.ts                    # Relevé mensuel PDF
│   │   ├── pdf/synthesis.get.ts                    # Bilan de stage PDF
│   │   ├── export/markdown.get.ts|csv.get.ts|zip.get.ts
│   │   ├── backup.get.ts           # Export JSON v5 (profil, projets, 2 signatures, rapports, PJ, stage)
│   │   └── backup/restore.post.ts  # Restauration transactionnelle (Zod, 100 Mo max, v1 à v5)
│   ├── services.ts             # Logique métier (profil, projets, signatures, rapports, stage, PDF, exports, backup)
│   ├── validation.ts           # Schémas Zod partagés + messages français
│   ├── error.ts                # Gestionnaire d'erreurs (JSON homogène pour /api/**)
│   ├── db/
│   │   ├── client.ts           # Pool pg + client Drizzle
│   │   ├── schema.ts           # profiles, projects, reports, attachments, templates, stage_*
│   │   ├── ensureSchema.ts     # Applique les migrations au démarrage (cache + retry)
│   │   ├── migrate.ts          # applyMigrations() (utilisé par ensureSchema)
│   │   ├── migrate-cli.ts      # CLI `npm run db:migrate` (hors bundle Nitro)
│   │   └── migrations/         # SQL + métadonnées Drizzle (journal, snapshot)
│   ├── plugins/
│   │   ├── db.ts               # Initialisation du schéma au démarrage Nitro
│   │   └── log.ts              # Journalisation des requêtes API (méthode, statut, durée)
│   ├── storage/
│   │   ├── fileStorage.ts      # Écriture / lecture / suppression sécurisées + logos
│   │   └── fileStorage.test.ts
│   ├── utils/
│   │   ├── request.ts          # parseBody / parseQuery / parseValue (Zod → HTTP 400, 413)
│   │   ├── pdfGenerator.ts     # PDF journaliers, hebdo, relevé et bilan (jsPDF), signatures et images
│   │   ├── reportConfig.ts     # Chapitres intégrés, champs personnalisés et résolution de configuration
│   │   ├── pdfTheme.ts         # Styles, palette, options et résolution des préférences PDF
│   │   ├── pdfGenerator.test.ts
│   │   ├── pdfGenerator.features.test.ts
│   │   ├── pdfGenerator.logo.test.ts
│   │   ├── pdfTheme.test.ts
│   │   ├── stage.ts            # Relevé mensuel, heures, occurrences
│   │   ├── exporters.ts        # Journal Markdown et CSV
│   │   ├── zip.ts              # Archive ZIP sans dépendance externe
│   │   └── *_test.ts
│   ├── validation.test.ts
│   └── services.integration.test.ts # Tests PostgreSQL (si TEST_DATABASE_URL défini)
├── src/
│   ├── routes/                 # Pages TanStack Start (routing par fichiers)
│   │   ├── __root.tsx          # Shell HTML, thème anti-flash, PWA, QueryClient, Toaster
│   │   ├── index.tsx           # Page d'accueil
│   │   ├── _authenticated.tsx  # Layout applicatif (sidebar, mobile, skip link, thème)
│   │   ├── _authenticated.dashboard.tsx
│   │   ├── _authenticated.reports.index.tsx  # Filtres période, recherche, pagination
│   │   ├── _authenticated.reports.new.tsx
│   │   ├── _authenticated.reports.$id.tsx
│   │   ├── _authenticated.config.tsx         # Projets, chapitres dynamiques et double signature
│   │   ├── _authenticated.weekly.tsx
│   │   ├── _authenticated.calendar.tsx
│   │   ├── _authenticated.dossier.tsx        # Documents, jalons, relevé, exports
│   │   ├── _authenticated.appearance.tsx     # Apparence des PDF et aperçu en direct
│   │   └── _authenticated.settings.tsx       # Profil, logos, rappels, sauvegarde
│   ├── components/             # ReportForm, SignatureSettings, Modal/ConfirmDialog, ThemeToggle, PdfAppearanceSettings, PdfPreview…
│   ├── lib/                    # api.ts, dates.ts, format.ts, reportConfig.ts, stage.ts, pdfSettings.ts, reminders.ts…
│   ├── test/                   # Tests Vitest (jsdom) et setup
│   ├── routeTree.gen.ts        # Arbre de routes généré automatiquement
│   └── styles.css              # Design system Tailwind v4 (tokens oklch, dark)
├── public/                     # favicon, robots.txt, manifest, sw.js, icônes PWA
├── uploads/                    # Pièces jointes (créé à l'usage, non versionné)
├── backups/                    # Sauvegardes SQL (créé à l'usage, non versionné)
├── .env.example                # Modèle de configuration d'environnement
├── .dockerignore               # Exclusions du contexte Docker
└── package.json
```

> `src/routes/routeTree.gen.ts` est généré par TanStack Router : ne le modifiez pas à la
> main. Le préfixe `_authenticated` désigne un **layout** de routage, pas un contrôle
> d'accès — l'application est mono-utilisateur et sans authentification.

---

## Routes de l'application

| URL            | Page                                                                                    |
| -------------- | --------------------------------------------------------------------------------------- |
| `/`            | Accueil et lancement vers le tableau de bord                                            |
| `/dashboard`   | Tableau de bord (progression, statistiques, rappels)                                    |
| `/reports`     | Liste des rapports (filtres période, recherche, pagination)                             |
| `/reports/new` | Création d'un rapport journalier (modèles enregistrés)                                  |
| `/reports/:id` | Édition d'un rapport, ajout de pièces jointes après enregistrement et export PDF       |
| `/weekly`      | Rapports hebdomadaires et génération du PDF de la semaine                               |
| `/calendar`    | Calendrier mensuel des journées renseignées                                             |
| `/dossier`     | Dossier de stage : documents, jalons, relevé mensuel et exports                         |
| `/config`      | Configuration : projets suivis, chapitres dynamiques et signatures électroniques       |
| `/appearance`  | Apparence des PDF : styles, couleurs, police, mise en page, options et aperçu en direct |
| `/settings`    | Profil, logos, rappels, export et restauration de sauvegarde JSON                       |

---

## API REST

Toutes les réponses sont en **JSON** avec des clés en **camelCase** (`reportDate`,
`keyUpdate`, `needsHelp`, …). Toutes les entrées (corps, paramètres de requête, UUID de
route) sont validées par **Zod** et les erreurs API partagent un format homogène :

```json
{
  "error": true,
  "statusCode": 400,
  "statusMessage": "Données invalides — from : La date de début doit précéder la date de fin",
  "message": "Données invalides — from : La date de début doit précéder la date de fin",
  "data": { "issues": [{ "path": ["from"], "message": "…" }] }
}
```

Les réponses API sont marquées `Cache-Control: no-store`. Les erreurs `5xx` ne divulguent
pas de détail interne.

| Méthode  | Route                                       | Description                                                                                          |
| -------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/health`                               | État de l'API et de la base (`status`, `database`, `timestamp`)                                      |
| `GET`    | `/api/profile`                              | Profil du stagiaire (créé vide au premier démarrage)                                                 |
| `POST`   | `/api/profile`                              | Met à jour partiellement le profil (identité, stage, `pdfSettings`, `reportConfig`, informations de signature) |
| `GET`    | `/api/profile/logo/:kind`                   | Logo `school` ou `company` (`image/png` ou `image/jpeg`, `404` si absent)                            |
| `POST`   | `/api/profile/logo/:kind`                   | Ajoute ou remplace un logo (`multipart`, champ `file`, PNG/JPEG 2 Mo max, `415`/`413`)               |
| `DELETE` | `/api/profile/logo/:kind`                   | Supprime un logo (base + fichier)                                                                    |
| `GET`    | `/api/profile/signature`                    | Image de signature électronique du stagiaire (`404` si absente, `nosniff`)                            |
| `POST`   | `/api/profile/signature`                    | Ajoute ou remplace la signature du stagiaire (`multipart`, champ `file`, PNG/JPEG 2 Mo max)           |
| `DELETE` | `/api/profile/signature`                    | Supprime la signature du stagiaire (base + fichier)                                                   |
| `GET`    | `/api/profile/supervisor-signature`         | Image de signature électronique du maître de stage (`404` si absente, `nosniff`)                       |
| `POST`   | `/api/profile/supervisor-signature`         | Ajoute ou remplace la signature du maître de stage (`multipart`, champ `file`, PNG/JPEG 2 Mo max)      |
| `DELETE` | `/api/profile/supervisor-signature`         | Supprime la signature du maître de stage (base + fichier)                                              |
| `GET`    | `/api/projects`                             | Liste des projets triés par nom (archivés inclus)                                                    |
| `POST`   | `/api/projects`                             | Crée un projet (`name` unique sans casse, `code`, `description`, `color`, `archived`) — `409` doublon |
| `GET`    | `/api/projects/:id`                         | Détail d'un projet (`404` si introuvable)                                                            |
| `PUT`    | `/api/projects/:id`                         | Met à jour un projet (`409` si le nom existe déjà)                                                    |
| `DELETE` | `/api/projects/:id`                         | Supprime un projet — les rapports liés sont conservés et repassent sans projet                       |
| `GET`    | `/api/reports`                              | Liste triée par date décroissante — filtres optionnels `?from=&to=&status=&q=&projectId=`            |
| `POST`   | `/api/reports`                              | Crée un rapport — `reportDate` obligatoire, `409` si date + projet déjà pris (`data.reportId`)        |
| `GET`    | `/api/reports/:id`                          | Détail d'un rapport (`404` si introuvable)                                                           |
| `PUT`    | `/api/reports/:id`                          | Met à jour un rapport — vérifie l'unicité date + projet (`409` avec `data.reportId`)                 |
| `DELETE` | `/api/reports/:id`                          | Supprime le rapport, ses pièces jointes (base + fichiers)                                            |
| `GET`    | `/api/reports/by-date/:date?projectId=`     | Rapport correspondant à une date, éventuellement filtré par projet (`400` si format invalide)        |
| `GET`    | `/api/reports/:id/attachments`              | Liste des pièces jointes d'un rapport                                                                |
| `POST`   | `/api/reports/:id/attachments`              | Ajoute une pièce jointe (`multipart/form-data`, champ `file`) — `415` type refusé, `413` trop lourd  |
| `GET`    | `/api/attachments/:id/download`             | Télécharge le fichier original                                                                       |
| `GET`    | `/api/attachments/:id/preview`              | Aperçu `inline` (images, PDF) — `415` pour les autres types                                          |
| `GET`    | `/api/attachments/search?q=...`             | Recherche par nom de fichier → identifiants de rapports                                              |
| `DELETE` | `/api/attachments/:id`                      | Supprime la pièce jointe (base + fichier)                                                            |
| `GET`    | `/api/templates`                            | Liste des modèles de rapports enregistrés                                                            |
| `POST`   | `/api/templates`                            | Crée un modèle (`name` obligatoire, `tasks`, `technologies`)                                         |
| `DELETE` | `/api/templates/:id`                        | Supprime un modèle (`404` si introuvable)                                                            |
| `GET`    | `/api/stage/documents`                      | Documents administratifs triés par échéance                                                          |
| `POST`   | `/api/stage/documents`                      | Crée un document (`name` obligatoire, catégorie, statut, échéance, notes)                            |
| `PUT`    | `/api/stage/documents/:id`                  | Met à jour un document (`404` si introuvable)                                                        |
| `DELETE` | `/api/stage/documents/:id`                  | Supprime un document et son fichier éventuel                                                         |
| `GET`    | `/api/stage/documents/:id/file`             | Télécharge le fichier joint (`?preview=true` pour `inline`)                                          |
| `POST`   | `/api/stage/documents/:id/file`             | Joint un fichier (`multipart`, champ `file`, allowlist, 10 Mo max)                                   |
| `DELETE` | `/api/stage/documents/:id/file`             | Détache le fichier d'un document                                                                     |
| `GET`    | `/api/stage/milestones`                     | Jalons et livrables triés par échéance                                                               |
| `POST`   | `/api/stage/milestones`                     | Crée un jalon (`title` obligatoire, échéance, statut, progression 0–100)                             |
| `PUT`    | `/api/stage/milestones/:id`                 | Met à jour un jalon                                                                                  |
| `DELETE` | `/api/stage/milestones/:id`                 | Supprime un jalon                                                                                    |
| `GET`    | `/api/stage/days?from=&to=`                 | Journées particulières (télétravail, absence, congé, férié)                                          |
| `POST`   | `/api/stage/days`                           | Enregistre ou met à jour une journée (`dayDate`, `kind`, `note`)                                     |
| `DELETE` | `/api/stage/days/:date`                     | Supprime une journée particulière                                                                    |
| `GET`    | `/api/stage/timesheet?month=AAAA-MM`        | Relevé mensuel calculé (jours ouvrés, statuts, heures, totaux)                                       |
| `GET`    | `/api/pdf/daily/:id`                        | PDF du rapport journalier (`?preview=true` pour l'affichage inline)                                  |
| `GET`    | `/api/pdf/weekly?from=&to=&weekNo=&projectId=` | PDF hebdomadaire — `from` et `to` obligatoires, `weekNo` et `projectId` optionnels               |
| `GET`    | `/api/pdf/timesheet?month=AAAA-MM`          | Relevé mensuel d'heures PDF (`?preview=true`) — page de garde, tableau, totaux et visas              |
| `GET`    | `/api/pdf/synthesis?from=&to=`              | Bilan de stage PDF (`?preview=true`), période optionnelle                                            |
| `GET`    | `/api/export/markdown?from=&to=&status=&q=&projectId=` | Journal Markdown dynamique (chapitres, projet, signature, mêmes filtres que les rapports)  |
| `GET`    | `/api/export/csv?from=&to=&status=&q=&projectId=` | Rapports CSV dynamiques (UTF-8 BOM, `;`, chapitres, projet et signature)                      |
| `GET`    | `/api/export/zip?from=&to=&status=&q=&projectId=` | Archive ZIP complète (sauvegarde, PDF, pièces jointes, relevés, bilan, MD/CSV)                |
| `GET`    | `/api/backup`                               | Export JSON v5 (profil, projets, 2 signatures, logos, rapports, PJ base64, modèles, stage)              |
| `POST`   | `/api/backup/restore`                       | Restaure une sauvegarde (v1 à v5) de façon transactionnelle (corps max 100 Mo, `413` au-delà)           |

> **Sécurité des fichiers** : seules les extensions usuelles sont acceptées (images sans
> SVG, PDF, bureautique, texte, CSV/JSON/MD, ZIP). Les fichiers HTML/JS/SVG sont refusés
> (`415`), les noms sont assainis et rendus uniques, et les réponses incluent
> `X-Content-Type-Options: nosniff`. Les logos sont limités aux PNG/JPEG (2 Mo max) et
> stockés dans `uploads/logos/`.
>
> **Statuts des rapports** : `brouillon` (valeur par défaut), `termine`, `archive`.
> Un seul rapport peut exister pour une date et un projet donnés (ou pour une date sans
> projet) : les doublons renvoient `409` avec l'identifiant du rapport existant dans
> `data.reportId`. Plusieurs rapports le même jour restent donc possibles pour des projets
> distincts.
>
> **Champs personnalisés et signatures** : les champs `custom_*` (types `text`, `textarea`,
> `list`) sont validés et stockés dans `reports.customFields` ; la configuration des
> chapitres est stockée dans `profiles.reportConfig`. Les signatures électroniques du
> stagiaire et du maître de stage sont optionnelles par rapport
> (`includeSignature`, `signerName`, `signerRole`, `signatureDate` et
> `includeSupervisorSignature`, `supervisorSignerName`, `supervisorSignerRole`,
> `supervisorSignatureDate`), avec repli sur le profil et la date du rapport. La mention
> « Document généré avec rapMake. » figure sur chaque page des PDF, sans date de
> génération.
>

### Exemples

```bash
# Vérifier la santé de l'API et de la base
curl http://localhost:3001/api/health

# Lister les rapports (filtres optionnels : période, statut, recherche)
curl "http://localhost:3001/api/reports?from=2026-10-01&to=2026-10-31&status=termine&q=api"

# Créer un modèle de rapport
curl -X POST http://localhost:3001/api/templates \
  -H "Content-Type: application/json" \
  -d '{"name":"Développement web","tasks":["Intégration"],"technologies":["React"]}'

# Télécharger le PDF d'un rapport journalier
curl -OJ "http://localhost:3001/api/pdf/daily/<report-id>"

# Télécharger le PDF hebdomadaire d'une semaine
curl -OJ "http://localhost:3001/api/pdf/weekly?from=2026-10-05&to=2026-10-09&weekNo=1"

# Consulter le relevé mensuel et télécharger le bilan de stage
curl "http://localhost:3001/api/stage/timesheet?month=2026-10"
curl -OJ "http://localhost:3001/api/pdf/synthesis"
curl -OJ "http://localhost:3001/api/export/zip"

# Envoyer un logo d'entreprise (PNG ou JPEG, 2 Mo max)
curl -X POST http://localhost:3001/api/profile/logo/company \
  -F "file=@logo-entreprise.png"

# Créer un projet et envoyer une signature électronique
curl -X POST http://localhost:3001/api/projects \
  -H "Content-Type: application/json" \
  -d '{"name":"Projet Alpha","code":"ALPHA","color":"#2563eb"}'
curl -X POST http://localhost:3001/api/profile/signature \
  -F "file=@signature.png"
curl -X POST http://localhost:3001/api/profile/supervisor-signature \
  -F "file=@signature-maitre-de-stage.png"

# Exporter puis restaurer une sauvegarde
curl -o sauvegarde.json http://localhost:3001/api/backup
curl -X POST http://localhost:3001/api/backup/restore \
  -H "Content-Type: application/json" \
  --data-binary @sauvegarde.json
```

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

### Déploiement Docker

L'image de production est construite en deux étapes (dépendances + build Vite/Nitro,
puis runtime `node:22-bookworm-slim` non-root) et inclut un `HEALTHCHECK` sur
`/api/health`. Elle embarque `.output/` et `server/db/migrations/`, applique les
migrations au démarrage et stocke les pièces jointes dans `/app/uploads`.

```bash
# Construire et démarrer l'application + PostgreSQL
docker compose up --build -d --wait

# Suivre les journaux / vérifier la santé
docker compose logs -f app
curl http://localhost:3000/api/health

# Arrêter (les volumes sont conservés)
docker compose down
```

Pour une image autonome, fournissez `DATABASE_URL`, `UPLOAD_DIR` et montez un volume
persistant sur `/app/uploads`.

### Sauvegarde de la base

En complément de l'export JSON intégré (`/api/backup`), `npm run db:backup` réalise un
`pg_dump` compressé dans `backups/` avec rotation automatique (`BACKUP_KEEP`, 14 par
défaut) :

```bash
npm run db:backup
# Sauvegarde créée : backups/rapmake-20261221-233000.sql.gz
gunzip -c backups/rapmake-20261221-233000.sql.gz | psql "$DATABASE_URL"
```

Le script lit `.env` sans écraser les variables déjà définies dans l'environnement,
ce qui permet de l'utiliser en cron ou en CI. Ajoutez `backups/` à votre sauvegarde
externe (et jamais dans Git).

### Intégration continue (CI)

Le workflow [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) s'exécute sur les
pushes vers `main` et sur les pull requests, avec un service PostgreSQL 16 :

1. `npm ci`
2. `npm run lint`
3. `npm run typecheck` (front + serveur)
4. `npm run db:migrate`
5. `npm test` (unitaires, composants et intégration PostgreSQL via `TEST_DATABASE_URL`)
6. `npm run build`
7. `docker build -t rapmake:ci .`

### Checklist de mise en production

- Node.js **≥ 22.12** installé sur le serveur (ou image Docker fournie).
- `DATABASE_URL` pointant vers une base PostgreSQL accessible et sauvegardée.
- Migrations appliquées : `npm run db:migrate` (ou automatiquement au démarrage).
- Répertoire `UPLOAD_DIR` **persistant et inscriptible** (les pièces jointes y sont
  stockées sur disque).
- Variables d'environnement définies dans l'environnement du processus (ou via
  `--env-file`).
- Sauvegardes planifiées : `npm run db:backup` (base) + export JSON régulier (données
  applicatives complètes, pièces jointes incluses).
- Reverse proxy HTTPS (Nginx, Caddy…) recommandé devant le port applicatif. Le service
  worker, le mode hors-ligne et les notifications navigateur nécessitent **HTTPS** (ou
  `localhost`) pour être actifs.
- **Sécurité** : l'application n'embarque pas d'authentification. Elle est conçue pour un
  usage personnel/local ; avant une exposition publique, ajoutez une protection d'accès.
- **Serverless** : un système de fichiers éphémère ne convient pas aux pièces jointes.
  Remplacez `server/storage/fileStorage.ts` par un stockage objet (S3, R2, …) avant
  d'y déployer l'application.

---

## Qualité et tests

```bash
npm run typecheck   # TypeScript strict front + serveur — 0 erreur
npm run lint        # ESLint — 0 erreur
npm test            # Vitest — unitaires, composants, intégration
npm run build       # Build de production — .output/
```

| Vérification        | Commande            | Résultat attendu             |
| ------------------- | ------------------- | ---------------------------- |
| Types               | `npm run typecheck` | Aucune erreur                |
| Lint                | `npm run lint`      | Aucun avertissement bloquant |
| Tests               | `npm test`          | Toutes les suites au vert    |
| Build de production | `npm run build`     | Dossier `.output/` généré    |

Les tests sont répartis entre le front (environnement `jsdom`) et le serveur
(environnement `node`, directives `// @vitest-environment node`) :

| Suite                                 | Couverture                                                                                                         |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `src/test/app-routing.test.tsx`       | Routage : `/`, `/dossier`, `/config` et `/appearance` correspondent à des pages valides                              |
| `src/components/ThemeToggle.test.tsx` | Bascule clair/sombre, persistance `localStorage`                                                                   |
| `src/components/Modal.test.tsx`       | Modales maison : portail, Échap, clic sur le voile, état occupé asynchrone                                         |
| `src/lib/reportConfig.test.ts`        | Chapitres par défaut, résolution, complétion et normalisation des chapitres dynamiques                             |
| `src/lib/stage.test.ts`               | Heures, progression, synthèse des documents et jalons, échéances dépassées                                         |
| `server/validation.test.ts`           | Schémas Zod (dates, rapports, projets, chapitres, double signature, profil, sauvegarde v5) et helpers HTTP           |
| `server/storage/fileStorage.test.ts`  | Allowlist extensions/MIME, logos PNG/JPEG, taille, anti-traversée, unicité des noms                                |
| `server/utils/stage.test.ts`          | Relevé mensuel : rapports, télétravail, absences, jours hors mois, totaux                                          |
| `server/utils/zip.test.ts`            | Archive ZIP : en-têtes, noms UTF-8, dédoublonnage, stockage brut/deflate                                           |
| `server/utils/exporters.test.ts`      | Journal Markdown et CSV dynamiques (chapitres, projet, deux signatures, BOM, séparateur `;`, échappement)          |
| `server/utils/pdfGenerator*.test.ts`  | PDF journalier/hebdo/relevé/bilan, chapitres dynamiques, projet, signatures, aperçu d'image et document joint        |
| `server/utils/pdfTheme.test.ts`       | Valeurs par défaut, modèle IFNTI, normalisation, couleurs hexadécimales, contraste et palettes                     |
| `server/services.integration.test.ts` | Services PostgreSQL : profil, projets, double signature, chapitres, rapports multi-projets, exports, sauvegarde/restauration v5 |

La suite d'intégration (`services.integration.test.ts`) est **ignorée par défaut** pour
que `npm test` fonctionne sans base. Pour l'exécuter, créez une base dédiée et définissez
`TEST_DATABASE_URL` :

```bash
createdb rapmaker_test   # ou via psql : CREATE DATABASE rapmaker_test;
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/rapmaker_test npm test
```

> La suite vide les tables (`TRUNCATE`) avant chaque test : ne pointez **jamais**
> `TEST_DATABASE_URL` vers votre base de production ou de développement réelle. Les
> migrations y sont appliquées automatiquement au démarrage de la suite.

---

## Dépannage

| Symptôme                                                     | Cause probable                           | Solution                                                                                                          |
| ------------------------------------------------------------ | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL environment variable is not set`               | Fichier `.env` absent                    | `cp .env.example .env` puis relancer                                                                              |
| `/api/health` renvoie `"database": "down"` ou `ECONNREFUSED` | PostgreSQL pas démarré ou mauvaise URL   | `docker compose up -d --wait postgres` ; sinon vérifiez le port dans `DATABASE_URL` (`5433` Docker, `5432` local) |
| Port `5433` déjà utilisé                                     | Un autre PostgreSQL écoute sur ce port   | Modifiez le mapping dans `docker-compose.yml` **et** `DATABASE_URL` en conséquence                                |
| Port `8080` ou `3001` déjà utilisé                           | Processus précédent encore actif         | Arrêtez-le, ou lancez `npm run dev:api` et `npm run dev:app` séparément                                           |
| `Can't find meta/_journal.json file`                         | Métadonnées de migration manquantes      | Mettez à jour le dépôt puis `npm ci` ; sinon `npm run db:push`                                                    |
| `409 — Un rapport existe déjà pour cette date`               | Date + projet déjà associés              | Ouvrez le rapport existant (`data.reportId`), changez de projet ou de date                                         |
| `409 — Un projet porte déjà ce nom`                          | Nom de projet déjà utilisé               | Choisissez un autre nom (la comparaison ignore la casse)                                                          |
| `Signature trop volumineuse` / `Format de signature non autorisé` | Signature invalide                  | Utilisez une image PNG ou JPEG de 2 Mo maximum                                                                     |
| `Le nombre maximal de chapitres est atteint` (ou erreur de validation des chapitres) | Plus de 40 chapitres ou libellé manquant | Réduisez le nombre de chapitres et renseignez chaque titre (80 caractères maximum)                          |
| `400 — Données invalides — reportDate : Date obligatoire…`   | Date absente ou invalide                 | Fournissez `reportDate` au format `YYYY-MM-DD` valide                                                             |
| `400 — Identifiant invalide`                                 | UUID de route mal formé                  | Utilisez l'identifiant renvoyé par l'API                                                                          |
| `415 — Type de fichier non autorisé`                         | Extension/MIME hors allowlist            | Utilisez une image (sans SVG), un PDF, un document bureautique, un texte ou un ZIP                                |
| `413 — Corps de requête trop volumineux`                     | Fichier ou sauvegarde trop lourd         | Ajustez `MAX_FILE_SIZE` / réduisez la sauvegarde (limite 100 Mo pour la restauration)                             |
| `Fichier trop volumineux`                                    | Dépassement de `MAX_FILE_SIZE`           | Ajustez `MAX_FILE_SIZE` dans `.env` puis redémarrez                                                               |
| Suite `services.integration.test.ts` ignorée                 | `TEST_DATABASE_URL` non défini           | Définissez-le vers une base de test dédiée (jamais la base réelle)                                                |
| `pg_dump est introuvable` lors de `npm run db:backup`        | Client PostgreSQL absent                 | Installez `postgresql-client` ou lancez `pg_dump` depuis un conteneur/une machine équipée                         |
| Docker : l'application redémarre en boucle                   | Base non prête ou `DATABASE_URL` erronée | Vérifiez `docker compose ps` et `docker compose logs app` ; le service attend `postgres` via `service_healthy`    |
| Notifications/PWA indisponibles                              | Contexte non sécurisé (HTTP distant)     | Servez l'application en HTTPS (ou utilisez `localhost`)                                                           |
| Les pièces jointes disparaissent après redéploiement         | Disque non persistant                    | Configurez un volume persistant pour `UPLOAD_DIR`                                                                 |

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
