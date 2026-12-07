import { createFileRoute, Link } from '@tanstack/react-router';

export const Route = createFileRoute('/')({
  component: HomePage,
});

function HomePage() {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">TypeScript Monorepo Starter</h1>
      <p className="text-slate-600">
        Turborepo + pnpm + NestJS 12 + Drizzle ORM + TanStack Start + Zod v4.
      </p>
      <div>
        <Link
          to="/todos"
          className="inline-block rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white no-underline hover:bg-slate-800"
        >
          Open Todos
        </Link>
      </div>
    </section>
  );
}
