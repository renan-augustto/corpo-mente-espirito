import { readFile, writeFile } from 'node:fs/promises';

const path = new URL('./android/app/src/main/AndroidManifest.xml', import.meta.url);
const source = await readFile(path, 'utf8');
const updated = source.replace(/android:allowBackup="true"/, 'android:allowBackup="false"');
if (!updated.includes('android:allowBackup="false"')) {
  throw Error('Verify Android manifest backup configuration.');
}
await writeFile(path, updated);
