import { afterAll, beforeAll, beforeEach, inject } from 'vitest';
import mongoose from 'mongoose';
import { closeDb, connectToDb, getDb } from '../src/db/connect.js';
import { initializeDatabase } from '../src/db/initialize.js';

const connectionString = inject('MONGODB_TEST_URI');
const databaseName = 'kizuna-rail-test';
const testUri = new URL(connectionString);

if (testUri.protocol !== 'mongodb:' || !['127.0.0.1', 'localhost', '[::1]'].includes(testUri.hostname)) {
  throw new Error('Tests require the injected local MongoDB Memory Server URI.');
}

beforeAll(async () => {
  await connectToDb({
    connectionString,
    databaseName
  });

  if (
    getDb().databaseName !== databaseName
    || mongoose.connection.readyState !== 1
    || mongoose.connection.db.databaseName !== databaseName
  ) {
    throw new Error('Native MongoDB and Mongoose must use the isolated test database.');
  }
});

beforeEach(async () => {
  const db = getDb();
  if (
    db.databaseName !== databaseName
    || mongoose.connection.readyState !== 1
    || mongoose.connection.db.databaseName !== databaseName
  ) {
    throw new Error('Refusing to reset a database outside the isolated test database.');
  }
  await db.dropDatabase();
  await initializeDatabase(db);
});

afterAll(async () => {
  await closeDb();
});
