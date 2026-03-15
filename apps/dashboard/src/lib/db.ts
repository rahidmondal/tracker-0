import type { Bug } from '@tracker-0/shared';
import Dexie, { type EntityTable } from 'dexie';

export class TrackerDb extends Dexie {
  bugs!: EntityTable<Bug<string>, 'bugId'>;

  constructor() {
    super('tracker-0-db');
    this.version(1).stores({
      // Index by bugId (primary compound-ish) and _id
      bugs: 'bugId, _id, status, createdAt',
    });
  }
}

export const db = new TrackerDb();
