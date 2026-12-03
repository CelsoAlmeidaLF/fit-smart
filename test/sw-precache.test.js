import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Service Worker (sw.js) pré-cacheia 100% dos módulos de src/ e bate com SemVer do package.json', () => {
  const out = execFileSync(process.execPath, [path.join(ROOT, 'tools/sync-sw.mjs'), '--check'], {
    cwd: ROOT,
    encoding: 'utf8'
  });
  assert.match(out, /OK/);
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes(`fit-v${pkg.version}-`), `VERSAO em sw.js deve iniciar com fit-v${pkg.version}-`);
});
