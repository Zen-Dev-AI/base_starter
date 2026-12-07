import { fileURLToPath } from 'node:url';
import { createDb } from './client.js';
import { todos } from './schema.js';

export async function seedDatabase(connectionString?: string): Promise<void> {
  const { db, close } = createDb(connectionString);
  try {
    const existingTodos = await db
      .select({ id: todos.id })
      .from(todos)
      .limit(1);
    console.log(
      `[db:seed] Connected successfully. Existing todos count sample: ${existingTodos.length}`,
    );
  } finally {
    await close();
  }
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectExecution) {
  seedDatabase().catch((err) => {
    console.error('[db:seed] Failed:', err);
    process.exit(1);
  });
}
