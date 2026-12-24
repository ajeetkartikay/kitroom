import { MongoMemoryServer } from 'mongodb-memory-server';

/**
 * Runs once, before the test files start in parallel. It makes sure MongoDB is downloaded,
 * because two files downloading it at the same time can break each other.
 */
export default async function globalSetup() {
  const mongo = await MongoMemoryServer.create();
  await mongo.stop();
}
