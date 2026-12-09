/**
 * Build a single self-contained HTML file that runs from file:// (no server).
 *   node build.mjs
 * Requires network only the first time (npx fetches esbuild).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const out = join(tmpdir(), 'neon-bundle.js');

execFileSync('npx', ['--yes', 'esbuild@0.21.5', 'src/main.js',
  '--bundle', '--format=iife', '--alias:three=./vendor/three.module.js',
  `--outfile=${out}`, '--log-level=warning'], { cwd: root, stdio: 'inherit' });

const css = readFileSync(join(root, 'styles.css'), 'utf8');
const js = readFileSync(out, 'utf8').replace(/<\/script/gi, '<\\/script');
const glb = readFileSync(join(root, 'vendor/models/ferrari_lite.glb')).toString('base64');
let html = readFileSync(join(root, 'index.html'), 'utf8');

html = html.replace(/<link rel="stylesheet" href="\.\/styles\.css" \/>/, `<style>\n${css}\n</style>`);
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '');
html = html.replace(/<script type="module" src="\.\/src\/main\.js"><\/script>/,
  `<script>window.__CAR_GLB="${glb}";</script>\n<script>\n${js}\n</script>`);

const distDir = join(root, 'dist');
mkdirSync(distDir, { recursive: true });
writeFileSync(join(distDir, 'index.html'), html);

console.log('built dist/index.html', (html.length / 1024 / 1024).toFixed(2) + ' MB (单文件自包含，双击可玩 / 可直接部署)');
