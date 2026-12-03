import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SettingsModel } from '../src/domain/models/SettingsModel.js';
import { OnboardingModel } from '../src/domain/models/OnboardingModel.js';
import { LocalStorageFitSmartAdapter } from '../src/infrastructure/storage/LocalStorageFitSmartAdapter.js';

function fakeStorage(initial = {}) {
  const data = { ...initial };
  globalThis.localStorage = {
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: k => { delete data[k]; }
  };
  return data;
}

test('SettingsModel - tema e tela inicial sempre válidos', () => {
  assert.equal(SettingsModel.normalizeMode('dark'), 'dark');
  assert.equal(SettingsModel.normalizeMode('azul'), 'auto');
  assert.equal(SettingsModel.normalizeHome('treino'), 'treino');
  assert.equal(SettingsModel.normalizeHome('config'), 'inicio');
  assert.equal(SettingsModel.resolveTheme('auto', true), 'dark');
  assert.equal(SettingsModel.resolveTheme('auto', false), 'light');
  assert.equal(SettingsModel.resolveTheme('light', true), 'light');
});

test('Onboarding - bloqueia menores de 18 (calendário exato) e datas absurdas', () => {
  const hoje = '2026-11-25';
  const v = nasc => OnboardingModel.validateAbout({ nasc, alt: '175' }, hoje);
  assert.equal(v('2008-11-25').ok, true);   // faz 18 hoje
  assert.equal(v('2008-11-26').ok, false);  // faltam 1 dia
  assert.match(v('2010-01-01').error, /18 anos/);
  assert.equal(v('').ok, false);
  assert.equal(v('2027-01-01').ok, false);
  assert.equal(v('1890-01-01').ok, false);
  assert.equal(OnboardingModel.validateAbout({ nasc: '1985-05-05', alt: '119' }, hoje).ok, false);
  assert.equal(OnboardingModel.validateAbout({ nasc: '1985-05-05', alt: '231' }, hoje).ok, false);
});

test('Onboarding - meta precisa ser menor e não pode levar o IMC abaixo de 18,5', () => {
  const g = (peso, meta, alt = '175') => OnboardingModel.validateGoal({ peso, meta, alt });
  assert.equal(g('90', '75').ok, true);
  assert.equal(g('90', '90').ok, false);
  assert.equal(g('90', '95').ok, false);
  assert.equal(g('34', '30').ok, false);
  // 175 cm: IMC 18,5 = 56,7 kg
  assert.equal(g('90', '56').ok, false);
  assert.match(g('90', '56').error, /18,5/);
  assert.equal(g('90', '57').ok, true);
  assert.equal(g('360', '80').ok, false);
});

test('Onboarding - plano (gasto, meta kcal, data prevista)', () => {
  const p = OnboardingModel.plan({ nasc: '1990-01-01', sexo: 'm', alt: '175', peso: '90', meta: '80', ritmo: '0.5', ativ: '1.2' }, '2026-11-25');
  assert.ok(p.tdee > 1500 && p.targetKcal >= 1500);
  assert.equal(p.weeks, 20);
  assert.ok(p.eta instanceof Date);
});

test('Onboarding - apply grava perfil/pesos/flags, preserva o resto e nunca guarda PIN em claro', () => {
  const st = { fichas: { A: { nome: 'X' } }, mode: 'dark', pesos: [], perfil: { alt: 170 } };
  const draft = { nome: ' Ana ', sexo: 'f', nasc: '1990-02-02', alt: '165', peso: '80,5', meta: '70', ritmo: '0.5', ativ: '1.375' };
  OnboardingModel.apply(st, draft, { todayIso: '2026-11-25', pinHash: 'abc123hash', pinLen: 4, bio: 'credB64' });
  assert.equal(st.onb, true);
  assert.equal(st.perfil.nome, 'Ana');
  assert.equal(st.perfil.sexo, 'f');
  assert.equal(st.perfil.ini, 80.5);
  assert.equal(st.perfil.ativ, 1.375);
  assert.deepEqual(st.pesos, [{ id: 'p0', d: '2026-11-25', kg: 80.5 }]);
  assert.deepEqual(st.mkOk, []);
  assert.equal(st.mode, 'dark');
  assert.deepEqual(st.fichas, { A: { nome: 'X' } });
  assert.equal(st.pin, 'abc123hash');
  assert.equal(st.pinLen, 4);
  assert.equal(st.bio, 'credB64');
  assert.equal(st.consentimento.politica, true);
  const semPin = OnboardingModel.apply({}, draft, { todayIso: '2026-11-25' });
  assert.equal(semPin.pin, undefined);
  assert.equal(semPin.onb, true);
});

test('Cadastro só em aparelho novo: qualquer estado salvo pula o cadastro', () => {
  // aparelho novo
  fakeStorage();
  const novo = new LocalStorageFitSmartAdapter().loadState();
  assert.equal(OnboardingModel.shouldRun(novo), true);

  // estado antigo SEM a flag onb (versões antigas) e sem dados: existe chave => não é novo
  fakeStorage({ 'fit-systekna-v1': JSON.stringify({ perfil: { nome: '' }, pesos: [] }) });
  assert.equal(OnboardingModel.shouldRun(new LocalStorageFitSmartAdapter().loadState()), false);

  // quem abriu o app sem cadastrar (onb=true gravado pelo código antigo)
  fakeStorage({ 'fit-systekna-v1': JSON.stringify({ onb: true, perfil: {}, pesos: [] }) });
  assert.equal(OnboardingModel.shouldRun(new LocalStorageFitSmartAdapter().loadState()), false);

  // onb=false mas com dados reais: nunca passa pelo cadastro
  for (const dados of [{ pesos: [{ id: 'x', d: '2026-01-01', kg: 80 }] }, { perfil: { nome: 'Zé' } }, { treinos: [{ id: 't' }] }, { pin: 'h' }, { agua: { '2026-01-01': 3 } }, { hcarga: { a: [] }, cargas: { a: 5 } }, { medidas: [{ d: 'x' }] }]) {
    fakeStorage({ 'fit-systekna-v1': JSON.stringify({ onb: false, ...dados }) });
    assert.equal(OnboardingModel.shouldRun(new LocalStorageFitSmartAdapter().loadState()), false, JSON.stringify(dados));
  }

  // JSON corrompido: existe algo salvo => não é aparelho novo, e uma cópia é preservada
  const d = fakeStorage({ 'fit-systekna-v1': '{quebrado' });
  const st = new LocalStorageFitSmartAdapter().loadState();
  assert.equal(st.onb, true);
  assert.equal(d['fit-systekna-v1.corrompido'], '{quebrado');
});

test('Compatibilidade com dados do bkp: abre sem perder campos', () => {
  const bkp = JSON.parse(fs.readFileSync(new URL('./fixtures/bkp-state.json', import.meta.url), 'utf8'));
  fakeStorage({ 'fit-systekna-v1': JSON.stringify(bkp) });
  const st = new LocalStorageFitSmartAdapter().loadState();
  assert.equal(OnboardingModel.shouldRun(st), false);
  for (const k of ['medidas', 'pressao', 'exames', 'sono', 'favs', 'mkOk', 'hcarga', 'pesos', 'comidas', 'treinos', 'fichas', 'pin', 'pinLen', 'mode']) {
    assert.deepEqual(st[k], bkp[k], k);
  }
  assert.deepEqual(st.perfil, bkp.perfil);
});
