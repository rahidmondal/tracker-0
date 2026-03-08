import crypto from 'node:crypto';

export function hashKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

export function generateRawKey(): string {
  return `tr0_${crypto.randomBytes(20).toString('hex')}`;
}
