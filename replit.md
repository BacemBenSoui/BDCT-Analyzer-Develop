# BDCT — Baromètre Digital Communal Tunisien

Application SaaS multi-tenant mesurant la maturité digitale des communes et structures tunisiennes via des évaluations PDCA structurées (modèles M1/M2/M3), avec recommandations IA et rapports PDF.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, path /api)
- `pnpm --filter @workspace/bdct run dev` — run the frontend (port 25643, path /)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — JWT signing secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 (port 8080, esbuild bundle CJS via `build.mjs`)
- DB: PostgreSQL + Drizzle ORM (lib/db)
- Frontend: React 18 + Vite, shadcn/ui, Recharts, Zustand, Wouter
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API client: @workspace/api-client-react (lib, source-only, no build step)
- Auth: JWT (jsonwebtoken) + bcrypt, roles: SUPER_ADMIN / STRUCTURE_USER

## Where things live

- `lib/db/src/schema/index.ts` — source of truth for all DB tables (users, structures, sessions, responses)
- `artifacts/api-server/src/routes/` — Express routes: auth, admin, sessions, indicators, dashboard, reports, health
- `artifacts/api-server/src/config/` — indicator JSON configs (indicators-m1/m2/m3.json, maturity-levels.json)
- `artifacts/bdct/src/pages/` — React pages: login, dashboard, tests, tests-new, test-runner, test-results, reports, admin/*
- `artifacts/bdct/src/store/` — Zustand stores: auth.ts (JWT persistence), session.ts (active test session)
- `lib/api-client-react/src/index.ts` — barrel for generated hooks + manual custom hooks

## Architecture decisions

- **Indicator configs as JSON files** read at runtime via `readFileSync` (NOT `import()` with JSON assert — deprecated in Node 24 and unreliable). Files live at `artifacts/api-server/src/config/`.
- **Drizzle query pattern**: always use `db.select().from(T).where(...).limit(1)` instead of `db.query.T.findFirst()` — the latter causes TypeScript errors in this workspace.
- **Express 5 + TypeScript**: `req.params.id` is `string | string[]` — always cast: `const id = req.params.id as string`. Extract `req.query.*` to local variables BEFORE typeof checks for TS narrowing to work.
- **`conditions` array** for drizzle `and()` must be typed as `SQL<unknown>[]`, not `(SQL | undefined)[]`.
- **@workspace/api-client-react** is a source-only lib (no build step). Imports must come from the package root, not from `src/generated/api.schemas` directly.

## Product

Three evaluation models with PDCA methodology (Plan/Do/Check/Act):
- **M1** (9 indicateurs) — Initiation digitale : gouvernance, équipement, compétences de base
- **M2** (25 indicateurs) — Structuration digitale : stratégie, sécurité avancée, données, agilité
- **M3** (49 indicateurs) — Excellence digitale : cloud, IA/ML, Data Economy, résilience avancée

Roles:
- **SUPER_ADMIN** (admin@bdct.tn / BDCTAdmin2025!) — panel admin complet, analytics, gestion structures
- **STRUCTURE_USER** — accès à ses propres tests, résultats, rapports PDF

Structures de test :
- commune.tunis@bdct.tn / Demo2025! — Commune de Tunis
- pme.sfax@bdct.tn / Demo2025! — PME Sfax Innovation
- org.sousse@bdct.tn / Demo2025! — Organisation Sousse

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- **Ne jamais utiliser `dynamic import()` avec `assert: { type: "json" }` pour charger les fichiers JSON** dans le serveur — utiliser `readFileSync` + `JSON.parse` à la place.
- **`python3` n'est pas disponible** dans bash. Utiliser `node -e` pour parser du JSON en shell.
- **Ne pas exécuter `pnpm dev` à la racine** — utiliser `restart_workflow` ou les commandes `--filter` uniquement.
- Les builds esbuild ignorent les erreurs TypeScript à l'exécution — valider avec `typecheck` séparément.
- Le proxy partagé route `/api` → port 8080, `/` → port 25643. Toujours tester via `localhost:80/api/...` (jamais en direct sur le port).

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
