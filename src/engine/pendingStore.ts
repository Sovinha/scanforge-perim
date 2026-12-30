// Server only: the list of pending cards, read once.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { portugueseOf } from './cardsPt';
import { searchPending, type PendingAnswer, type PendingFile, type PendingQuery } from './pendingCards';

const g = globalThis as unknown as { __pendingCards?: PendingFile };

export function loadPending(): PendingFile {
  g.__pendingCards ??= JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(process.cwd(), 'src', 'data', 'pendingCards.json.gz'))).toString('utf8')) as PendingFile;
  return g.__pendingCards;
}

export const findPending = (query: PendingQuery): PendingAnswer => searchPending(loadPending(), query, (name) => portugueseOf(name)?.text);
