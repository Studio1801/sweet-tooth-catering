// Files under .st-data when the site runs on a computer. On Vercel, content lives in Vercel Blob (see site.js).
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const folder = resolve(process.env.ST_DATA_DIR || '.st-data');

export async function get(name) {
  try { return JSON.parse(await readFile(join(folder, name + '.json'), 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

export async function put(name, value) {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const temporary = join(folder, name + '.json.' + randomUUID());
  await writeFile(temporary, JSON.stringify(value), { mode: 0o600 });
  await rename(temporary, join(folder, name + '.json'));
}

// A small in-memory counter that slows down password guessing.
const counters = new Map();
export function limit(name, seconds, maximum) {
  const now = Date.now();
  if (counters.size > 250) for (const [id, entry] of counters) if (entry.until < now) counters.delete(id);
  const previous = counters.get(name);
  const entry = previous?.until > now ? previous : { count: 0, until: now + seconds * 1000 };
  entry.count += 1;
  counters.set(name, entry);
  return entry.count <= maximum;
}
