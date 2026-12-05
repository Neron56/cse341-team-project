import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectToDb, closeDb } from '../src/db/connect.js';
import { initializeDatabase } from '../src/db/initialize.js';
import seeds from '../src/db/seeds/trains.json' with { type: 'json' };
import app from '../app.js';

const port = Number(process.argv[2] || 3401);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('Use a port between 1024 and 65535.');
}
const mongo = await MongoMemoryServer.create();
const demoSeeds = structuredClone(seeds);
let server;
const stop = async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await closeDb();
  await mongo.stop();
};
try {
  const db = await connectToDb({ connectionString: mongo.getUri(), databaseName: 'kizuna-trains-demo' });
  await initializeDatabase(db);
  await db.collection('trains').deleteMany({});
  await db.collection('trains').insertMany(Array.from({ length: 25 }, (_, index) => ({
    ...demoSeeds[index % demoSeeds.length],
    id: `demo-${index + 1}`,
    name: `Demo Train ${String(index + 1).padStart(2, '0')}`,
    description: index < 18 ? 'Panorama mountain sightseeing service.' : 'Heritage coastal railway service.',
    powerSource: index < 12 ? 'Electric' : index < 18 ? 'Diesel' : 'Steam',
    capacity: 100 + index * 10,
    maxSpeedKmh: 60 + index * 5
  })));
  await new Promise((resolve, reject) => {
    server = app.listen(port, '127.0.0.1', resolve);
    server.once('error', reject);
  });
  console.log(`Temporary demo: http://127.0.0.1:${port}/trains (25 fictional trains)`);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop);
} catch (error) {
  await stop();
  throw error;
}
