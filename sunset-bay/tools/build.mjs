#!/usr/bin/env node
// Builds the single-file game: src/index.html + src/game.js (+ /*@include*/ modules)
// with every "@asset64:path" token replaced by the base64 of assets/<path>.
//
//   node tools/build.mjs [--minify] [--out build/index.html] [--assets dir]...
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};
const assetDirs = [path.join(root, 'assets')];
args.forEach((a, i) => a === '--assets' && assetDirs.unshift(path.resolve(args[i + 1])));
const out = path.resolve(opt('--out', path.join(root, 'build/index.html')));

function include(file, seen = new Set()) {
  if (seen.has(file)) throw new Error('include cycle: ' + file);
  seen.add(file);
  const text = fs.readFileSync(file, 'utf8');
  return text.replace(/\/\*@include ([^*]+)\*\//g, (m, rel) => {
    const f = path.join(path.dirname(file), rel.trim());
    return `\n// ---- ${rel.trim()} ----\n` + include(f, new Set(seen)) + '\n';
  });
}

function asset(rel) {
  for (const dir of assetDirs) {
    const f = path.join(dir, rel);
    if (fs.existsSync(f)) return fs.readFileSync(f).toString('base64');
  }
  throw new Error('missing asset ' + rel);
}
const inline = (text) => text.replace(/@asset64:([A-Za-z0-9_\-./]+)/g, (m, rel) => asset(rel));

let js = include(path.join(root, 'src/game.js'));
if (flag('--minify')) {
  const esbuild = await import('esbuild');
  js = (await esbuild.transform(js, { minify: true, target: 'es2020', charset: 'utf8', legalComments: 'none' })).code;
}
// Escape a stray "</script" so the inline script cannot close early.
js = js.replace(/<\/script/gi, '<\\/script');
let html = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
const marker = '/*@game*/';
if (!html.includes(marker)) throw new Error('template has no ' + marker);
html = html.replace(marker, () => js);
html = inline(html);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`built ${path.relative(process.cwd(), out)} (${(html.length / 1048576).toFixed(2)} MB)`);
