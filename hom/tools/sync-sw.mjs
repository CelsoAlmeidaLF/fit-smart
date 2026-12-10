#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

/**
 * Gerador e validador automático de pré-cache do Service Worker (`sw.js`) + SemVer.
 * Garante 100% dos módulos JS, CSS e JSON de `src/` no pré-cache offline-first
 * e vincula `VERSAO` do SW ao campo `version` do `package.json`.
 *
 * Uso (na raiz do app):
 *   node tools/sync-sw.mjs         -> atualiza sw.js com lista completa e VERSAO sincronizada
 *   node tools/sync-sw.mjs --check -> valida sem alterar (exit 1 se faltar arquivo ou versão divergir)
 * Fonte canônica: stk-fit-core
 */
const APP_ROOT = process.cwd();
const CHECK_ONLY = process.argv.includes('--check');

const pkgPath = path.join(APP_ROOT, 'package.json');
const swPath = path.join(APP_ROOT, 'sw.js');

if (!fs.existsSync(pkgPath) || !fs.existsSync(swPath)) {
  console.error('[sync-sw] Execute na raiz de um app com package.json e sw.js.');
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const appVersion = pkg.version;
const swSrc = fs.readFileSync(swPath, 'utf8');

const prefixMatch = swSrc.match(/const\s+VERSAO\s*=\s*'([a-z0-9-]+-v)([^']+)'/);
if (!prefixMatch) {
  console.error('[sync-sw] Não foi possível localizar `const VERSAO = ...` em sw.js.');
  process.exit(1);
}
const cachePrefix = prefixMatch[1]; // ex: 'forca-v' ou 'fit-v'
const currentVersionTag = prefixMatch[2];
const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
const expectedPrefix = `${cachePrefix}${appVersion}-`;
const nextVersionFull = currentVersionTag.startsWith(`${appVersion}-`)
  ? `${cachePrefix}${currentVersionTag}`
  : `${cachePrefix}${appVersion}-${dateStamp}`;

function walk(dir, exts, base = APP_ROOT) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full, exts, base));
    } else if (exts.includes(path.extname(entry.name).toLowerCase())) {
      const rel = './' + path.relative(base, full).split(path.sep).join('/');
      out.push(rel);
    }
  }
  return out;
}

const rootStatic = [
  './',
  './index.html',
  './manifest.webmanifest',
  './privacidade.html',
  './catalogo_icones.html'
].filter(p => p === './' || fs.existsSync(path.join(APP_ROOT, p.slice(2))));

const icons = walk(path.join(APP_ROOT, 'icons'), ['.png', '.svg', '.webp']).sort();
const srcFiles = walk(path.join(APP_ROOT, 'src'), ['.js', '.css', '.json']).sort();

// Assets leves essenciais do mapa corporal (SVG/WebP pequenos) para o mapa funcionar offline
const bodyAssets = walk(path.join(APP_ROOT, 'assets', 'corpo'), ['.webp', '.svg']).sort();

const expectedFiles = [...new Set([...rootStatic, ...icons, ...bodyAssets, ...srcFiles])];

const arrayMatch = swSrc.match(/const\s+ARQUIVOS\s*=\s*\[([\s\S]*?)\];/);
if (!arrayMatch) {
  console.error('[sync-sw] Não foi possível localizar `const ARQUIVOS = [...]` em sw.js.');
  process.exit(1);
}

const currentEntries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const currentSet = new Set(currentEntries);
const missing = expectedFiles.filter(f => !currentSet.has(f));
const stale = currentEntries.filter(f => f !== './' && !fs.existsSync(path.join(APP_ROOT, f.replace(/^\.\//, ''))));
const versionOk = `${cachePrefix}${currentVersionTag}`.startsWith(expectedPrefix);

if (CHECK_ONLY) {
  const errors = [];
  if (!versionOk) {
    errors.push(`VERSAO em sw.js (${cachePrefix}${currentVersionTag}) não corresponde ao package.json (${appVersion}).`);
  }
  if (missing.length) {
    errors.push(`Arquivos ausentes do pré-cache (${missing.length}): ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? '...' : ''}`);
  }
  if (stale.length) {
    errors.push(`Arquivos inexistentes listados em sw.js (${stale.length}): ${stale.join(', ')}`);
  }
  if (errors.length) {
    console.error('[sync-sw] Falha na verificação:');
    errors.forEach(e => console.error('  -', e));
    process.exit(1);
  }
  console.log(`[sync-sw] OK — ${pkg.name}@${appVersion} (${expectedFiles.length} arquivos em pré-cache 100% válidos).`);
  process.exit(0);
}

const formattedArray = `const ARQUIVOS = [\n${expectedFiles.map(f => `  '${f}'`).join(',\n')}\n];`;
let updated = swSrc.replace(/const\s+VERSAO\s*=\s*'[^']+';/, `const VERSAO = '${nextVersionFull}';`);
updated = updated.replace(/const\s+ARQUIVOS\s*=\s*\[[\s\S]*?\];/, formattedArray);

fs.writeFileSync(swPath, updated, 'utf8');
console.log(`[sync-sw] Atualizado ${pkg.name}: VERSAO=${nextVersionFull} (${expectedFiles.length} arquivos em pré-cache).`);
