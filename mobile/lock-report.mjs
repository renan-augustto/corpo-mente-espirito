import { readFile } from 'node:fs/promises';

// Print only public package resolution metadata, never application data or environment variables.
const lock = JSON.parse(await readFile(new URL('./package-lock.json', import.meta.url), 'utf8'));
for (const entry of Object.values(lock.packages ?? {})) {
  if (entry.resolved && !entry.resolved.startsWith('https://registry.npmjs.org/')) {
    throw Error('Unexpected package registry; review the lock artifact instead.');
  }
}
const data = JSON.stringify(lock);
for (let i = 0; i < data.length; i += 1200) {
  console.log('CME_LOCK_CHUNK ' + data.slice(i, i + 1200));
}
console.log('CME_LOCK_END ' + data.length);
