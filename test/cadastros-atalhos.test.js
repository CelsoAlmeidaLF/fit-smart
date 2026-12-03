import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CadastroListModel } from '../src/domain/models/CadastroListModel.js';
import { DiaryShortcutsModel } from '../src/domain/models/DiaryShortcutsModel.js';

const estado = {
  alimentos: [{ id: 'a1', nome: 'Maçã', kcal: 70 }, { id: 'a2', nome: 'Arroz (4 colheres)', kcal: 160 }, { id: 'a3', nome: 'Banana', kcal: 90 }],
  exercicios: [
    { id: 'e1', g: 'Pernas', nome: 'Leg press 45°', sr: '3 × 12' },
    { id: 'e2', g: 'Peito', nome: 'Supino reto', sr: '3 × 12' },
    { id: 'e3', g: 'Pernas', nome: 'Afundo', sr: '3 × 10' }
  ],
  fichas: { A: { nome: 'Ficha A', ex: [] }, B: { nome: 'Ficha B', ex: [] } },
  atividades: [{ id: 'cam', nome: 'Caminhada', met: 3.5, ic: 'walk' }],
  favs: []
};

test('CadastroListModel.list - alimentos em ordem alfabética e busca sem acento', () => {
  const todos = CadastroListModel.list('ali', estado);
  assert.deepEqual(todos.rows.map(a => a.nome), ['Arroz (4 colheres)', 'Banana', 'Maçã']);
  assert.equal(todos.total, 3);
  assert.equal(todos.filtered, false);
  const maca = CadastroListModel.list('ali', estado, { q: ' maca ' });
  assert.deepEqual(maca.rows.map(a => a.nome), ['Maçã']);
  assert.equal(maca.matched, 1);
  assert.equal(maca.total, 3);
  assert.equal(maca.filtered, true);
});

test('CadastroListModel.list - exercícios agrupam por grupo muscular e respeitam o filtro', () => {
  const r = CadastroListModel.list('ex', estado);
  assert.deepEqual(r.groups.map(x => x.g), ['Pernas', 'Peito']);
  assert.deepEqual(r.groups[0].items.map(x => x.nome), ['Afundo', 'Leg press 45°']);
  const so = CadastroListModel.list('ex', estado, { g: 'Peito' });
  assert.equal(so.matched, 1);
  assert.equal(so.filtered, true);
  assert.equal(so.total, 3);
});

test('CadastroListModel.list - fichas, atividades e favoritas vazias não quebram', () => {
  assert.equal(CadastroListModel.list('fic', estado, { q: 'b' }).rows[0].k, 'B');
  assert.equal(CadastroListModel.list('atv', estado).rows.length, 1);
  const fav = CadastroListModel.list('fav', estado);
  assert.deepEqual([fav.total, fav.matched], [0, 0]);
  assert.equal(CadastroListModel.list('ali', null).total, 0);
});

test('CadastroListModel.countText - singular de gênero e busca', () => {
  assert.equal(CadastroListModel.countText('ali', { total: 25, matched: 25, filtered: false }), '25 alimentos cadastrados');
  assert.equal(CadastroListModel.countText('fic', { total: 2, matched: 2, filtered: false }), '2 fichas cadastradas');
  assert.equal(CadastroListModel.countText('ex', { total: 46, matched: 3, filtered: true }), '3 de 46 exercícios');
  assert.equal(CadastroListModel.NEW_LABEL.fic, '+ Nova');
  assert.equal(CadastroListModel.NEW_LABEL.fav, null);
});

const comidas = [
  { id: 'c1', d: '2026-11-24', ref: 'Almoço', nome: 'Arroz', kcal: 160 },
  { id: 'c2', d: '2026-11-24', ref: 'Café da manhã', nome: 'Pão', kcal: 135 },
  { id: 'c3', d: '2026-11-25', ref: 'Jantar', nome: 'Sopa', kcal: 200 }
];
let n = 0;
const uid = () => 'u' + (++n) + '_';

test('DiaryShortcutsModel.previousDay - passa de mês e de ano', () => {
  assert.equal(DiaryShortcutsModel.previousDay('2026-03-01'), '2026-02-28');
  assert.equal(DiaryShortcutsModel.previousDay('2026-01-01'), '2025-12-31');
});

test('DiaryShortcutsModel.mealsOn - só refeições com itens, na ordem do dia', () => {
  const m = DiaryShortcutsModel.mealsOn(comidas, '2026-11-24');
  assert.deepEqual(m.map(x => x.ref), ['Café da manhã', 'Almoço']);
  assert.equal(m[1].kcal, 160);
});

test('DiaryShortcutsModel.copyFromPrevious - dia inteiro ou uma refeição, ids novos e sem mutar', () => {
  const copia = DiaryShortcutsModel.copyFromPrevious(comidas, '2026-11-25', '*', uid);
  assert.equal(copia.length, 2);
  assert.ok(copia.every(x => x.d === '2026-11-25'));
  assert.equal(new Set(copia.map(x => x.id)).size, 2);
  const so = DiaryShortcutsModel.copyFromPrevious(comidas, '2026-11-25', 'Almoço', uid);
  assert.deepEqual(so.map(x => x.nome), ['Arroz']);
  assert.equal(comidas[0].d, '2026-11-24');
  assert.deepEqual(DiaryShortcutsModel.copyFromPrevious(comidas, '2026-11-20', '*', uid), []);
});

test('DiaryShortcutsModel - favorita é criada da refeição e lançada em outro dia', () => {
  assert.equal(DiaryShortcutsModel.buildFavorite(comidas, '2026-11-24', 'Lanche', 'X', uid), null);
  assert.equal(DiaryShortcutsModel.buildFavorite(comidas, '2026-11-24', 'Almoço', '  ', uid), null);
  const fav = DiaryShortcutsModel.buildFavorite(comidas, '2026-11-24', 'Almoço', ' Meu almoço ', uid);
  assert.equal(fav.nome, 'Meu almoço');
  assert.equal(DiaryShortcutsModel.sumKcal(fav.it), 160);
  const l = DiaryShortcutsModel.launchFavorite(fav, '2026-11-26', uid);
  assert.deepEqual(l.map(x => [x.d, x.ref, x.kcal]), [['2026-11-26', 'Almoço', 160]]);
  assert.deepEqual(DiaryShortcutsModel.launchFavorite(null, '2026-11-26', uid), []);
});

import { FoodEntryModel } from '../src/domain/models/FoodEntryModel.js';

test('FoodEntryModel.recentFoods - últimos alimentos usados, sem repetir e no limite', () => {
  const alimentos = [{ id: 'a1', nome: 'Arroz' }, { id: 'a2', nome: 'Feijão' }, { id: 'a3', nome: 'Ovo' }];
  const usos = [{ aid: 'a1' }, { aid: null }, { aid: 'a2' }, { aid: 'a1' }, { aid: 'zz' }];
  assert.deepEqual(FoodEntryModel.recentFoods(usos, alimentos).map(a => a.id), ['a1', 'a2']);
  assert.equal(FoodEntryModel.recentFoods(usos, alimentos, 1).length, 1);
  assert.deepEqual(FoodEntryModel.recentFoods(null, null), []);
});

test('FoodEntryModel.validate - nome, calorias e porções', () => {
  assert.equal(FoodEntryModel.validate({ nome: ' ', kcal: 100, qty: 1 }).ok, false);
  assert.equal(FoodEntryModel.validate({ nome: 'Pão', kcal: 0, qty: 1 }).ok, false);
  assert.equal(FoodEntryModel.validate({ nome: 'Pão', kcal: 135, qty: 0 }).error, 'Informe a quantidade.');
  assert.equal(FoodEntryModel.validate({ nome: 'Pão', kcal: 135, qty: 21 }).ok, false);
  const ok = FoodEntryModel.validate({ nome: ' Pão ', kcal: 135, qty: 1.5 });
  assert.deepEqual([ok.ok, ok.nome, ok.total], [true, 'Pão', 203]);
});

test('FoodEntryModel.buildEntry - sufixo só quando a porção não é 1; kcal arredondada', () => {
  assert.equal(FoodEntryModel.buildEntry({ id: 'x', d: '2026-11-25', ref: 'Almoço', aid: 'a1', nome: 'Arroz', kcal: 160, qty: 1 }).nome, 'Arroz');
  const e = FoodEntryModel.buildEntry({ id: 'x', d: '2026-11-25', ref: 'Almoço', nome: 'Arroz', kcal: 160, qty: 1.5 }, n => String(n).replace('.', ','));
  assert.deepEqual([e.nome, e.kcal, e.aid], ['Arroz (1,5×)', 240, null]);
});

test('FoodEntryModel.defaultRef - refeição pelo horário', () => {
  const refs = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar'];
  assert.deepEqual([8, 12, 16, 21].map(h => FoodEntryModel.defaultRef(h, refs)), refs);
});
