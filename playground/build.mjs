/**
 * Builds the playground into site/. There is no bundler: tsc compiles the page
 * and the library in src/ to ES modules that the browser loads as they are.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
rmSync('site', { recursive: true, force: true });

const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
execFileSync(process.execPath, [tsc, '-p', 'playground'], { stdio: 'inherit' });

for (const file of ['index.html', 'style.css']) copyFileSync(`playground/${file}`, `site/${file}`);
