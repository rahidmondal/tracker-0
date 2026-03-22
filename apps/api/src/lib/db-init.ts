import type { Db } from 'mongodb';

interface Counter {
  _id: string;
  seq: number;
}

async function safeCreateIndex(
  collection: ReturnType<Db['collection']>,
  keys: Record<string, number>,
  options: Record<string, unknown>,
): Promise<void> {
  try {
    await collection.createIndex(keys, options);
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 86) {
      const indexName = Object.keys(keys)
        .map(k => `${k}_${String(keys[k])}`)
        .join('_');
      console.warn(`[db-init]: Dropping conflicting index "${indexName}" and recreating...`);
      await collection.dropIndex(indexName);
      await collection.createIndex(keys, options);
    } else {
      throw err;
    }
  }
}

export async function initializeDatabase(db: Db) {
  console.info('[db-init]: Starting Database Initialization...');

  const user = db.collection('users');
  await safeCreateIndex(user, { email: 1 }, { unique: true });
  await safeCreateIndex(user, { apiKey: 1 }, { unique: true, sparse: true });

  const projects = db.collection('projects');
  await safeCreateIndex(projects, { ownerId: 1, name: 1 }, { unique: true });

  const memberships = db.collection('memberships');
  await safeCreateIndex(memberships, { projectId: 1, userId: 1 }, {});

  const bugs = db.collection('bugs');
  await safeCreateIndex(bugs, { bugId: 1 }, { unique: true });
  await safeCreateIndex(bugs, { projectId: 1 }, {});
  await safeCreateIndex(bugs, { reporterId: 1 }, {});
  await safeCreateIndex(bugs, { status: 1 }, {});

  const apiKeys = db.collection('api_keys');
  await safeCreateIndex(apiKeys, { key_hash: 1 }, { unique: true });
  await safeCreateIndex(apiKeys, { user_id: 1 }, {});

  const counters = db.collection<Counter>('counters');
  const existingCounter = await counters.findOne({ _id: 'bugId' });
  if (!existingCounter) {
    await counters.insertOne({ _id: 'bugId', seq: 0 });
    console.info('[db-init]: Initialized bugId counter.');
  }

  console.info('[db-init]: Database indexes and Collection initialized successfully.');
}
