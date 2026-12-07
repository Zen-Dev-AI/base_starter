# Running Locally

This guide covers everything needed to run, inspect, reset, and troubleshoot the monorepo on your local machine.

## Prerequisites

- **Node.js `>= 22.0.0`** — check with `node -v`
- **pnpm `10.x`** — check with `pnpm -v` (or enable via `corepack enable`)
- **Docker** with Docker Compose v2 — check with `docker compose version`

---

## 1. Environment Files

The monorepo reads `.env` files per workspace. Copy all four templates before starting:

**macOS / Linux:**

```bash
cp .env.example .env
cp packages/db/.env.example packages/db/.env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

**Windows (PowerShell):**

```powershell
Copy-Item .env.example .env
Copy-Item packages/db/.env.example packages/db/.env
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

### Default Local Ports & URLs

| Service                          | Default URL             | Configured By                                       |
| -------------------------------- | ----------------------- | --------------------------------------------------- |
| PostgreSQL                       | `localhost:5432`        | `POSTGRES_PORT`, `DATABASE_URL`                     |
| NestJS API (`@repo/api`)         | `http://localhost:3001` | `API_PORT`                                          |
| TanStack Start Web (`@repo/web`) | `http://localhost:3000` | Vite dev/preview server (`apps/web/vite.config.ts`) |

> **Important:** Keep `CORS_ORIGIN`, `VITE_API_URL`, `API_URL`, and the URL you open in your browser on the same hostname (`localhost`, not mixing `localhost` and `127.0.0.1`), otherwise `SameSite=Lax` auth cookies will not be sent across requests.

---

## 2. Local PostgreSQL (Docker Compose)

Start the PostgreSQL 16 container in the background:

```bash
docker compose up -d
```

Check container status and wait until it reports `(healthy)`:

```bash
docker compose ps
```

### Applying Migrations & Seeding

Run pending Drizzle migrations from the repository root:

```bash
pnpm db:migrate
```

Run the optional seed script:

```bash
pnpm db:seed
```

### Inspecting or Resetting the Database

- **Open Drizzle Studio** (visual DB browser):
  ```bash
  pnpm --filter @repo/db exec drizzle-kit studio
  ```
- **Open `psql` inside the Postgres container:**
  ```bash
  docker compose exec postgres psql -U postgres -d app_db
  ```
- **View Postgres logs:**
  ```bash
  docker compose logs -f postgres
  ```
- **Stop Postgres (keeping data):**
  ```bash
  docker compose stop
  ```
- **Wipe all local data and recreate from scratch:**
  ```bash
  docker compose down -v
  docker compose up -d
  pnpm db:migrate
  ```

---

## 3. Starting Development Servers

### Run Everything Together (Recommended)

```bash
pnpm dev
```

What happens under the hood:

1. Turborepo runs `^build` first, compiling `@repo/contracts` and `@repo/db` to `dist/`.
2. All workspace `dev` tasks start in parallel via Turborepo's TUI:
   - `@repo/contracts` and `@repo/db` run `tsc --watch` so contract/schema changes recompile automatically.
   - `@repo/api` runs `tsx watch src/main.ts` on `http://localhost:3001`.
   - `@repo/web` runs `vite dev --port 3000` on `http://localhost:3000`.

### Run Individual Workspaces

If you prefer separate terminal tabs:

```bash
# 1. Build shared packages once (or run their dev watchers)
pnpm --filter @repo/contracts --filter @repo/db build

# 2. Terminal A — API
pnpm --filter @repo/api dev

# 3. Terminal B — Web
pnpm --filter @repo/web dev
```

### Run Production Builds Locally

To test the exact compiled output used in production and CI:

```bash
pnpm build
```

Then start the built servers in two terminals:

```bash
# Terminal A — Compiled NestJS API (node dist/main.js)
pnpm --filter @repo/api start

# Terminal B — Built TanStack Start preview server
pnpm --filter @repo/web start
```

---

## 4. Verifying Your Local Setup

1. **API health check:**
   ```bash
   curl http://localhost:3001/health
   # Expected: {"status":"ok"}
   ```
2. **Todos CRUD walkthrough in the browser:**
   - Open `http://localhost:3000/todos`.
   - Create a todo, check it off, edit it, reload the page to confirm PostgreSQL persistence, and delete it.

---

## 5. Running Playwright E2E Tests Locally

1. Install Chromium once:
   ```bash
   pnpm --filter @repo/e2e exec playwright install chromium
   ```
2. Ensure Postgres is running and migrated (`docker compose up -d` and `pnpm db:migrate`).
3. Build and run the suite:
   ```bash
   pnpm build
   pnpm test:e2e
   ```

> **Note:** Outside CI, `playwright.config.ts` sets `reuseExistingServer: true`. If `@repo/api` (`:3001`) and `@repo/web` (`:3000`) are already running, Playwright reuses them; otherwise it starts both automatically. Keep in mind that each E2E test truncates `todos`, `refresh_tokens`, and `users` in your local database.

For interactive debugging with Playwright's UI runner:

```bash
pnpm --filter @repo/e2e test:e2e:ui
```

---

## 6. Troubleshooting

| Symptom                                                                         | Cause & Fix                                                                                                                                             |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ECONNREFUSED 127.0.0.1:5432`                                                   | PostgreSQL container is not running. Run `docker compose up -d` and verify `docker compose ps`.                                                         |
| `relation "users" does not exist` or `relation "todos" does not exist`          | Migrations haven't been applied yet. Run `pnpm db:migrate`.                                                                                             |
| Port `3000`, `3001`, or `5432` already in use                                   | Stop the conflicting local process, or change `POSTGRES_PORT` / `API_PORT` in your `.env` files (and update `DATABASE_URL`, `VITE_API_URL`, `API_URL`). |
| Logged out immediately after refresh on `/dashboard`                            | Check that `CORS_ORIGIN=http://localhost:3000` in `apps/api/.env` and that you are visiting `http://localhost:3000` (not `127.0.0.1:3000`).             |
| `argon2` native binding error after changing Node version                       | Rebuild the native module with `pnpm rebuild argon2`.                                                                                                   |
| TypeScript complains about missing exports from `@repo/contracts` or `@repo/db` | Clean and rebuild workspace outputs: `pnpm clean && pnpm build`.                                                                                        |
