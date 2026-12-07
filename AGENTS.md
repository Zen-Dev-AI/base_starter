# AGENTS.md

Guidelines for coding agents and contributors working in this monorepo.

## Workspace Layout

- `packages/typescript-config` (`@repo/typescript-config`): Shared `base.json`, `node.json`, and `react-app.json`.
- `packages/contracts` (`@repo/contracts`): Zod v4 schemas and inferred TypeScript types only. Zero DB or framework dependencies.
- `packages/db` (`@repo/db`): Drizzle ORM schema, client factory, SQL migrations, and seed script.
- `apps/api` (`@repo/api`): NestJS 12 REST API (`nestjs-zod`, `nestjs-pino`, `helmet`, Vitest 4).
- `apps/web` (`@repo/web`): TanStack Start (Vite 8, React 19, TanStack Router, TanStack Query, TanStack Form, Tailwind CSS v4, `ky`).
- `apps/e2e` (`@repo/e2e`): Playwright E2E and API contract test suite.

## Strict Architectural Rules

1. **ESM everywhere:** All workspaces use `"type": "module"`.
2. **`.js` extensions in `NodeNext`:** Always use `.js` extensions on relative imports in `packages/contracts`, `packages/db`, `apps/api`, and `apps/e2e`.
3. **Dependency boundaries:**
   - `apps/web` MUST ONLY import `@repo/contracts` — never `@repo/db` or server-only packages.
   - `packages/contracts` MUST NOT import Drizzle, NestJS, or React.
4. **Contract-first validation:**
   - Define request/response/error schemas in `@repo/contracts` using Zod v4 (`z.uuid()`, `z.iso.datetime()`).
   - Wrap schemas with `createZodDto()` in `apps/api` and decorate handlers with `@ZodSerializerDto(...)`.
   - Use `apiRequest()` in `apps/web/src/lib/api-client.ts` with `@repo/contracts` schemas.
5. **NestJS DI & Testing:**
   - Do NOT use `import type` for classes injected in NestJS constructors (`emitDecoratorMetadata` needs the runtime class reference).
   - Co-locate unit tests (`*.spec.ts`) and test data factories (`*.factory.ts`) inside each feature folder (both are excluded from `dist/` by `tsconfig.build.json`).
6. **TypeScript 7 toolchain:**
   - `apps/api` builds with plain `tsc`. Do NOT add `@nestjs/cli` or `nest build`/`nest start`: the Nest CLI needs the TypeScript JS API, which TypeScript 7 does not ship.
   - `@types/*` are not auto-included. When a workspace needs Node (or other) globals, add them to that workspace's `compilerOptions.types`, not to the shared presets.

## Verification Commands

Run from the repository root before finishing any change:

```bash
pnpm turbo build
pnpm turbo typecheck
pnpm turbo lint
pnpm turbo format:check
pnpm turbo test
```

For schema changes:

```bash
pnpm db:generate
pnpm db:migrate
```
