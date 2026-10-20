# rapMake

Journal de stage : saisie de la journée, historique, calendrier, et génération de
rapports PDF (journaliers et hebdomadaires) avec pièces jointes.

## Stack

| Élément  | Choix                                                                   |
| -------- | ----------------------------------------------------------------------- |
| Front    | React 19 + TanStack Start (routing par fichiers, SSR) + Tailwind CSS v4 |
| UI       | shadcn/ui (button, input, label, textarea, sonner) + lucide-react       |
| API      | Nitro (`server/api/**`), REST JSON sous `/api`                          |
| Base     | PostgreSQL + Drizzle ORM (`server/db`)                                  |
| Fichiers | stockage disque local (`uploads/`, servi par l'API)                     |
| PDF      | jsPDF généré côté serveur (`server/utils/pdfGenerator.ts`)              |

## Prérequis

- Node.js 20.6+ et npm
- PostgreSQL 16

## Installation

```sh
npm install
cp .env.example .env          # adapter DATABASE_URL si besoin
docker compose up -d postgres # démarre PostgreSQL local (port 5433)
npm run db:migrate            # crée les tables (profiles, reports, attachments)
npm run dev
```

`npm run dev` lance **deux** serveurs :

| Serveur | URL                   | Rôle                                             |
| ------- | --------------------- | ------------------------------------------------ |
| `vite`  | http://localhost:8080 | l'application (HMR)                              |
| `nitro` | http://localhost:3001 | l'API + les PDF ; Vite proxifie `/api` vers 3001 |

Les deux peuvent aussi être lancés séparément : `npm run dev:app` et `npm run dev:api`.

## Scripts

| Script                | Description                                       |
| --------------------- | ------------------------------------------------- |
| `npm run dev`         | app + API en mode développement                   |
| `npm run build`       | build de production (serveur Node Nitro)           |
| `npm run preview`     | prévisualisation du build                         |
| `npm run lint`        | ESLint                                            |
| `npm run format`      | Prettier                                          |
| `npm run typecheck`   | `tsc --noEmit`                                    |
| `npm test`            | Vitest                                            |
| `npm run db:migrate`  | applique les migrations SQL                       |
| `npm run db:generate` | génère une migration depuis `server/db/schema.ts` |
| `npm run db:push`     | pousse le schéma sans migration (dev)             |
| `npm run db:studio`   | Drizzle Studio                                    |

## Structure

```
server/
  api/            routes HTTP (une route = un fichier, ex. api/reports/[id].put.ts)
  services.ts     logique métier (profil, rapports, pièces jointes, PDF)
  db/             client Drizzle, schéma, migrations
  storage/        écriture/lecture des pièces jointes sur disque
  utils/          générateur PDF (jsPDF)
src/
  routes/         pages TanStack (__root, index, _authenticated.*)
  components/     ReportForm, Loader, ui/
  lib/            api.ts (client HTTP), dates.ts, format.ts, report.ts
uploads/          pièces jointes (créé à l'usage, non versionné)
```

## API

| Méthode          | Route                            | Description                                  |
| ---------------- | -------------------------------- | -------------------------------------------- |
| `GET`            | `/api/health`                    | état du serveur + de la base                 |
| `GET/POST`       | `/api/profile`                   | lire / enregistrer les informations du stage |
| `GET`            | `/api/reports`                   | tous les rapports (triés du plus récent)     |
| `POST`           | `/api/reports`                   | créer un rapport (`reportDate` obligatoire)  |
| `GET/PUT/DELETE` | `/api/reports/:id`               | lire / modifier / supprimer un rapport       |
| `GET/POST`       | `/api/reports/:id/attachments`   | lister / ajouter une pièce jointe            |
| `GET`            | `/api/attachments/:id/download`  | télécharger une pièce jointe                 |
| `DELETE`         | `/api/attachments/:id`           | supprimer une pièce jointe                   |
| `GET`            | `/api/pdf/daily/:id`             | PDF du rapport journalier                    |
| `GET`            | `/api/pdf/weekly?from&to&weekNo` | PDF du rapport hebdomadaire                  |

Les réponses utilisent le camelCase (`reportDate`, `keyUpdate`, …), identique aux
types de `src/lib/api.ts`.

## Déploiement

```sh
npm run build     # génère .output pour un serveur Node
node .output/server/index.mjs
```

Le serveur de production requiert Node.js 20.6 ou plus récent, une base PostgreSQL
accessible via `DATABASE_URL`, et un répertoire d'écriture persistant pour les
pièces jointes (`UPLOAD_DIR`). Le stockage local requiert un hébergement avec
disque persistant ; un environnement serverless éphémère doit remplacer
`server/storage/fileStorage.ts` par un stockage objet avant déploiement.
