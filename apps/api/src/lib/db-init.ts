import type { Db } from 'mongodb';

interface Counter {
  _id: string;
  seq: number;
}

export async function initializeDatabase(db: Db) {
  console.info('[db-init]: Starting Database Initialization...');

  const user = db.collection('users');
  await user.createIndex({ email: 1 }, { unique: true });
  await user.createIndex({ apiKey: 1 }, { unique: true, sparse: true });

  const bugs = db.collection('bugs');

  await bugs.createIndex({ bugId: 1 }, { unique: true });
  await bugs.createIndex({ reporterId: 1 });
  await bugs.createIndex({ status: 1 });

  const counters = db.collection<Counter>('counters');
  const existingCounter = await counters.findOne({ _id: 'bugId' });
  if (!existingCounter) {
    await counters.insertOne({ _id: 'bugId', seq: 0 });
    console.info('[db-init]: Initialized bugId counter.');
  }

  console.info('[db-init]: Database indexes and Collection initialized successfully.');
}
