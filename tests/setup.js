import { afterAll, beforeAll, beforeEach, inject } from 'vitest';
import { closeDb, connectToDb, getDb } from '../src/db/connect.js';
import { initializeDatabase } from '../src/db/initialize.js';

const connectionString = inject('MONGODB_TEST_URI');
if (!connectionString?.startsWith('mongodb://127.0.0.1:')) {
  throw new Error('Tests require the injected temporary MongoDB URI.');
}
process.env.SESSION_SECRET = 'temporary-test-only-session-secret-over-thirty-two-characters';
process.env.MONGODB_URI = connectionString;
process.env.MONGODB_DB_NAME = 'kizuna-rail-test';
process.env.NODE_ENV = 'test';

beforeAll(async () => {
  await connectToDb({
    connectionString,
    databaseName: 'kizuna-rail-test'
  });
});

beforeEach(async () => {
  const db = getDb();
  await db.dropDatabase();
  await initializeDatabase(db);
});

afterAll(async () => {
  await closeDb();
});
