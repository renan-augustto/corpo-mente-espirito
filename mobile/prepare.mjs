import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const mobile = dirname(fileURLToPath(import.meta.url));
const root = resolve(mobile, '..');
const output = resolve(mobile, 'dist');

// Explicit allowlist: no backups, secrets, repository metadata or remote web URL.
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const name of ['index.html', 'style.css', 'manifest.webmanifest', 'src', 'icons']) {
  await cp(resolve(root, name), resolve(output, name), { recursive: true });
}
await build({
  entryPoints: [resolve(mobile, 'entry.mjs')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  outfile: resolve(output, 'app.js'),
});
