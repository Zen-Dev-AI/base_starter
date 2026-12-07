import { test as base } from '@playwright/test';
import { createDb, type Database, sql } from '@repo/db';

export interface DbFixtures {
  db: Database;
  resetDb: () => Promise<void>;
}

export const test = base.extend<DbFixtures>({
  // oxlint-disable-next-line no-empty-pattern
  db: async ({}, use) => {
    const connectionString =
      process.env.DATABASE_URL ??
      'postgresql://postgres:postgres@localhost:5432/app_db';
    const connection = createDb(connectionString);
    try {
      await use(connection.db);
    } finally {
      await connection.close();
    }
  },
  resetDb: async ({ db }, use) => {
    const reset = async () => {
      await db.execute(sql`TRUNCATE TABLE todos RESTART IDENTITY CASCADE`);
    };
    await use(reset);
  },
});

export { expect } from '@playwright/test';
