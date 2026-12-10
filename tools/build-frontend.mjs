// Bundles the React frontend with esbuild: frontend/src -> frontend/dist
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const brotli = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'frontend/src'), DIST = path.join(ROOT, 'frontend/dist'), PUB = path.join(ROOT, 'frontend/public');
const watch = process.argv.includes('--watch');
const COMPRESS_EXTS = new Set(['.js', '.css', '.html', '.json', '.svg', '.txt']);

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
fs.cpSync(PUB, DIST, { recursive: true });

function writeHtmlFromMeta(metafile) {
  const mainEntry = path.resolve(SRC, 'main.jsx');
  let jsFile = '', cssFile = '', fontPreload = '';
  for (const [outPath, info] of Object.entries(metafile.outputs)) {
    const rel = '/' + path.relative(DIST, path.resolve(outPath)).replaceAll(path.sep, '/');
    if (info.entryPoint && path.resolve(info.entryPoint) === mainEntry && rel.endsWith('.js')) {
      jsFile = rel;
      if (info.cssBundle) cssFile = '/' + path.relative(DIST, path.resolve(info.cssBundle)).replaceAll(path.sep, '/');
    } else if (!cssFile && /^\/assets\/app-[^/]+\.css$/.test(rel)) {
      cssFile = rel;
    } else if (!fontPreload && /^\/assets\/noto-sans-latin-400-normal-[^/]+\.woff2$/.test(rel)) {
      fontPreload = rel;
    }
  }
  if (!jsFile || !cssFile || !fontPreload) throw new Error(`Missing entry output in metafile (js=${jsFile}, css=${cssFile}, font=${fontPreload})`);
  const htmlTpl = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  const html = htmlTpl
    .replaceAll('%FONT_PRELOAD%', fontPreload)
    .replaceAll('%CSS%', cssFile)
    .replaceAll('%JS%', jsFile);
  fs.writeFileSync(path.join(DIST, 'index.html'), html);
  return { jsFile, cssFile, fontPreload };
}

async function compressDist(dir) {
  const files = [];
  const walk = (d) => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (COMPRESS_EXTS.has(path.extname(ent.name).toLowerCase())) files.push(p);
    }
  };
  walk(dir);

  await Promise.all(files.map(async (file) => {
    const buf = await fs.promises.readFile(file);
    if (buf.length < 1024) return;
    const [br, gz] = await Promise.all([
      brotli(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }),
      gzip(buf, { level: 9 }),
    ]);
    await Promise.all([
      fs.promises.writeFile(file + '.br', br),
      fs.promises.writeFile(file + '.gz', gz),
    ]);
  }));
}

const htmlPlugin = {
  name: 'write-index-html',
  setup(build) {
    build.onEnd((result) => {
      if (!result.errors.length && result.metafile) writeHtmlFromMeta(result.metafile);
    });
  },
};

const options = {
  entryPoints: { app: path.join(SRC, 'main.jsx') },
  external: ['/network-art.webp', '/media/*'],
  bundle: true,
  outdir: path.join(DIST, 'assets'),
  format: 'esm',
  splitting: true,
  entryNames: '[name]-[hash]',
  chunkNames: 'chunks/[name]-[hash]',
  publicPath: '/assets/',
  metafile: true,
  minify: !watch,
  sourcemap: watch ? 'inline' : false,
  target: ['es2020'],
  jsx: 'automatic',
  loader: { '.svg': 'text', '.png': 'file', '.woff2': 'file', '.woff': 'file' },
  define: { 'process.env.NODE_ENV': watch ? '"development"' : '"production"' },
  plugins: [htmlPlugin],
  logLevel: 'info',
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.rebuild();
  await ctx.watch();
  console.log('Watching frontend/src ...');
} else {
  const r = await esbuild.build(options);
  await compressDist(DIST);
  const out = Object.entries(r.metafile.outputs).map(([f, o]) => `${path.relative(ROOT, f)} ${(o.bytes / 1024).toFixed(0)} KB`);
  console.log(out.join('\n'));
}
