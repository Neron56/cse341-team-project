import { MongoMemoryServer } from 'mongodb-memory-server';

const setup = async (project) => {
  const mongoServer = await MongoMemoryServer.create({
    binary: {
      version: '8.0.12',
    },
    instance: {
      dbName: 'kizuna-rail-test',
      launchTimeout: 60000,
    },
  });

  project.provide('MONGODB_TEST_URI', mongoServer.getUri());

  return async () => {
    await mongoServer.stop();
  };
};

export default setup;
