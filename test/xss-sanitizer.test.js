import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HtmlSanitizer, escapeHtml, safeHtml } from '../src/domain/utils/HtmlSanitizer.js';
import { SettingsViewController } from '../src/ui/controllers/SettingsViewController.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walkJs(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkJs(full));
    else if (e.name.endsWith('.js')) out.push(full);
  }
  return out;
}

test('HtmlSanitizer neutraliza tags HTML, aspas e URLs javascript:', () => {
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(safeHtml`<b>${'"test"'}</b>`, '<b>&quot;test&quot;</b>');
  assert.equal(HtmlSanitizer.safeUrl('javascript:void(0)'), '#');
});

test('Backup do Fit Smart remove campos de segurança ao exportar e preserva ao importar', () => {
  const clean = SettingsViewController.stripSecurityFields({ perfil: { nome: 'Ana' }, pin: 'hash', bio: 'cred', seedWords: ['a'], seedHash: 'h' });
  assert.equal(clean.pin, undefined);
  assert.equal(clean.bio, undefined);
  assert.equal(clean.seedWords, undefined);
  const kept = SettingsViewController.keepLocalSecurity({ perfil: { nome: 'Novo' }, pin: 'atacante' }, { pin: 'meu-pin', pinLen: 4 });
  assert.equal(kept.pin, 'meu-pin');
  assert.equal(kept.perfil.nome, 'Novo');
});

test('Análise estática: nenhum template em src/ui usa on*= inline ou javascript:', () => {
  const uiDir = path.join(ROOT, 'src', 'ui');
  const violations = [];
  for (const file of walkJs(uiDir)) {
    const rel = path.relative(ROOT, file);
    const src = fs.readFileSync(file, 'utf8');
    if (/\son(?:click|error|load|mouseover|focus)\s*=\s*["']/i.test(src)) {
      violations.push(`${rel}: handler inline em atributo HTML`);
    }
    if (/(?:href|src)\s*=\s*["']\s*javascript:/i.test(src)) {
      violations.push(`${rel}: URL javascript: detectada`);
    }
  }
  assert.deepEqual(violations, []);
});

test('AppController refatorado mantém tamanho modular (< 500 linhas)', () => {
  const appLines = fs.readFileSync(path.join(ROOT, 'src/ui/controllers/AppController.js'), 'utf8').split('\n').length;
  assert.ok(appLines < 500, `AppController.js tem ${appLines} linhas`);
});
