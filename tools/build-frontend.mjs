// Bundles the React frontend with esbuild: frontend/src -> frontend/dist
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'frontend/src'), DIST = path.join(ROOT, 'frontend/dist'), PUB = path.join(ROOT, 'frontend/public');
const watch = process.argv.includes('--watch');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
fs.cpSync(PUB, DIST, { recursive: true });
const version = Date.now().toString(36);
fs.writeFileSync(path.join(DIST, 'index.html'), fs.readFileSync(path.join(SRC, 'index.html'), 'utf8').replaceAll('%V%', version));

const options = {
  entryPoints: { app: path.join(SRC, 'main.jsx') },
  external: ['/network-art.png', '/media/*'], bundle: true, outdir: path.join(DIST, 'assets'), format: 'esm', splitting: true, chunkNames: 'chunks/[name]-[hash]',
  minify: !watch, sourcemap: watch ? 'inline' : false, target: ['es2020'], jsx: 'automatic',
  loader: { '.svg': 'text', '.png': 'file' }, define: { 'process.env.NODE_ENV': watch ? '"development"' : '"production"' },
  logLevel: 'info',
};
if (watch) { const ctx = await esbuild.context(options); await ctx.watch(); console.log('Watching frontend/src ...'); }
else { const r = await esbuild.build({ ...options, metafile: true }); const out = Object.entries(r.metafile.outputs).map(([f, o]) => `${path.relative(ROOT, f)} ${(o.bytes / 1024).toFixed(0)} KB`); console.log(out.join('\n')); }
