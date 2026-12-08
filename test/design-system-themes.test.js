import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SettingsModel } from '../src/domain/models/SettingsModel.js';
import { DesignSystemThemeCatalog } from '../src/domain/models/DesignSystemThemeCatalog.js';
import { ThemePickerRenderer } from '../src/ui/components/ThemePickerRenderer.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('SettingsModel (Fit Smart) normaliza e aplica os 11 Design Systems em modo claro e escuro', () => {
  assert.equal(SettingsModel.normalizeDsTheme(undefined), '00-original');
  assert.equal(SettingsModel.normalizeDsTheme('invalido'), '00-original');
  assert.equal(SettingsModel.normalizeDsTheme('06-macro-precision'), '06-macro-precision');

  const meta = { content: '' };
  const stops = [
    { c: '', setAttribute(k, v) { if (k === 'stop-color') this.c = v; } },
    { c: '', setAttribute(k, v) { if (k === 'stop-color') this.c = v; } }
  ];
  const fakeDoc = {
    documentElement: { dataset: {} },
    querySelector: sel => (sel === 'meta[name=theme-color]' ? meta : null),
    querySelectorAll: sel => (sel === '#gRing stop' ? stops : [])
  };

  SettingsModel.applyDsTheme('06-macro-precision', 'dark', fakeDoc);
  assert.equal(fakeDoc.documentElement.dataset.dsTheme, '06-macro-precision');
  assert.equal(meta.content, '#0E1115');
  assert.equal(stops[1].c, '#2EE0A2');

  SettingsModel.applyDsTheme('06-macro-precision', 'light', fakeDoc);
  assert.equal(meta.content, '#F5F7FA');
  assert.equal(stops[1].c, '#0E7A56');
});

test('Fit Smart index.html carrega design-system-themes.css e expõe #dsThemeGalleryHost em Aparência', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('src/ui/styles/design-system-themes.css'));
  assert.ok(html.includes('id="dsThemeGalleryHost"'));

  const gallery = ThemePickerRenderer.renderGalleryMarkup('10-spectrum-aero-stk', 'light');
  for (const t of DesignSystemThemeCatalog.THEMES) {
    assert.ok(gallery.includes(`data-ds-pick="${t.id}"`));
  }
});
