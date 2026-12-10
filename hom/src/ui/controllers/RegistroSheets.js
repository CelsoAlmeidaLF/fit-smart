// @ts-nocheck
import { FormatUtils } from '../../domain/utils/FormatUtils.js';
import { ico } from '../assets/IconNames.js';
import { FoodEntryModel } from '../../domain/models/FoodEntryModel.js';
import { CadastroListModel } from '../../domain/models/CadastroListModel.js';
import { DiaryShortcutsModel } from '../../domain/models/DiaryShortcutsModel.js';
const esc = s => FormatUtils.escapeHtml(s);
const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
const $ = s => document.querySelector(s);
const field = (id, label, type = 'text', attrs = '') => `<div class="f"><label for="${id}">${label}</label><input id="${id}" type="${type}" ${attrs}></div>`;
/**
 * Folhas "Adicionar ao diário" (alimento com busca, porções e total) e "Registrar atividade"
 * (atividade, minutos, data e gasto estimado), como no app original.
 */
export class RegistroSheets {
    constructor(app) {
        this._app = app;
        this._pk = {};
        this._bindPicker();
    }
    // --- Busca ao digitar (alimentos) ---
    _picker(id, cfg) {
        this._pk[id] = cfg;
        return `<div class="pk" data-pk="${id}">${ico('search', 22)}<input class="pkq" type="text" autocomplete="off" placeholder="${cfg.ph}" value="${esc(cfg.show || '')}" aria-label="${cfg.ph}"><input type="hidden" id="${id}" value="${esc(cfg.val || '')}"><div class="pkl" hidden role="listbox"></div></div>`;
    }
    _pkRender(w) {
        const c = this._pk[w.dataset.pk];
        if (!c)
            return;
        const raw = w.querySelector('.pkq').value.trim();
        const q = CadastroListModel.norm(raw);
        const L = w.querySelector('.pkl');
        const items = c.items().filter(x => !q || CadastroListModel.norm(x.label).includes(q));
        let html = '';
        let last = null;
        items.slice(0, 60).forEach(x => {
            if (x.g && x.g !== last) {
                html += `<div class="pkg">${esc(x.g)}</div>`;
                last = x.g;
            }
            html += `<div class="pko" role="option" data-v="${esc(x.v)}" data-l="${esc(x.label)}"><span>${esc(x.label)}</span>${x.sub ? `<small class="num">${esc(x.sub)}</small>` : ''}</div>`;
        });
        if (c.add && raw && !c.items().some(x => CadastroListModel.norm(x.label) === q))
            html += `<div class="pko add" data-new="1"><span>${c.add(raw)}</span></div>`;
        L.innerHTML = html || '<div class="pkg">Nada encontrado</div>';
        L.hidden = false;
    }
    _pkPick(w, v, l, isNew) {
        const c = this._pk[w.dataset.pk];
        if (!c)
            return;
        const h = document.getElementById(w.dataset.pk);
        const q = w.querySelector('.pkq');
        const raw = q.value.trim();
        if (isNew) {
            const r = c.pickNew(raw);
            h.value = r.v;
            q.value = r.show;
        }
        else {
            h.value = v;
            q.value = l;
        }
        w.querySelector('.pkl').hidden = true;
        h.dispatchEvent(new Event('change', { bubbles: true }));
        if (isNew && c.afterNew)
            c.afterNew(raw);
    }
    _bindPicker() {
        document.addEventListener('focusin', e => {
            const q = e.target.closest && e.target.closest('.pkq');
            if (q) {
                if (q.select)
                    q.select();
                this._pkRender(q.closest('.pk'));
            }
        });
        document.addEventListener('input', e => {
            const q = e.target.closest && e.target.closest('.pkq');
            if (q)
                this._pkRender(q.closest('.pk'));
        });
        document.addEventListener('focusout', e => {
            const q = e.target.closest && e.target.closest('.pkq');
            if (q)
                setTimeout(() => { const w = q.closest('.pk'); if (w && !w.contains(document.activeElement))
                    w.querySelector('.pkl').hidden = true; }, 180);
        });
        document.addEventListener('pointerdown', e => {
            const o = e.target.closest && e.target.closest('.pko');
            if (!o)
                return;
            e.preventDefault();
            this._pkPick(o.closest('.pk'), o.dataset.v, o.dataset.l, !!o.dataset.new);
        });
    }
    // --- Adicionar ao diário ---
    comida(ref) {
        const app = this._app;
        const REF = DiaryShortcutsModel.REFEICOES;
        const r = ref || FoodEntryModel.defaultRef(new Date().getHours(), REF);
        const dia = app._activeDia;
        const alimentos = () => (app.getState().alimentos || []);
        app._sheet.open(`<h3 id="shT">Adicionar ao diário</h3><form class="form" id="frm">
      <div class="f"><label for="xRef">Refeição</label><select id="xRef">${REF.map(x => `<option${x === r ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
      <div class="f"><label>Alimento</label>${this._picker('xAl', {
            ph: 'Buscar alimento…',
            items: () => {
                const rec = FoodEntryModel.recentFoods(app.getState().comidas, alimentos());
                const all = [...alimentos()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
                return rec.map(a => ({ v: a.id, label: a.nome, sub: a.kcal + ' kcal', g: 'Recentes' }))
                    .concat(all.map(a => ({ v: a.id, label: a.nome, sub: a.kcal + ' kcal', g: rec.length ? 'Todos os alimentos' : '' })));
            },
            add: q => `+ Cadastrar “${esc(q)}”`,
            pickNew: q => ({ v: '_m', show: q }),
            afterNew: q => { $('#xNome').value = q; setTimeout(() => $('#xKu').focus(), 50); }
        })}</div>
      <div id="xMan" class="form" hidden><div class="two">${field('xNome', 'Nome e porção')}${field('xKu', 'kcal por porção', 'number', 'inputmode="numeric" min="1"')}</div><label class="swl"><span>Salvar em Meus alimentos</span><input type="checkbox" class="sw" id="xSave" checked></label></div>
      ${field('xQ', 'Quantidade de porções', 'number', 'inputmode="decimal" step="0.5" min="0.5" value="1"')}
      <div class="glass pad" style="text-align:center"><small style="color:var(--soft)">Total</small><div style="font:300 30px var(--font)" class="num" id="xEst">0 kcal</div></div>
      <div class="err" id="xErr" role="alert"></div><button class="btn pri">Adicionar</button></form>`);
        const sel = () => $('#xAl').value;
        const man = () => sel() === '_m';
        const ku = () => (man() ? (parseInt($('#xKu').value, 10) || 0) : (alimentos().find(x => x.id === sel()) || { kcal: 0 }).kcal);
        const qty = () => parseFloat(String($('#xQ').value).replace(',', '.')) || 0;
        const up = () => { $('#xMan').hidden = !man(); $('#xEst').textContent = nf(Math.round(ku() * qty())) + ' kcal'; };
        $('#xAl').onchange = up;
        $('#xQ').oninput = up;
        $('#xKu').oninput = up;
        up();
        $('#frm').onsubmit = e => {
            e.preventDefault();
            const err = m => { $('#xErr').textContent = m; };
            if (!sel())
                return err('Selecione um alimento.');
            const base = man() ? $('#xNome').value.trim() : alimentos().find(x => x.id === sel()).nome;
            const v = FoodEntryModel.validate({ nome: base, kcal: ku(), qty: qty() });
            if (!v.ok)
                return err(v.error);
            let aid = man() ? null : sel();
            const novoAlimento = man() && $('#xSave').checked;
            if (novoAlimento)
                aid = FormatUtils.generateUid();
            const entry = FoodEntryModel.buildEntry({ id: FormatUtils.generateUid(), d: dia, ref: $('#xRef').value, aid, nome: v.nome, kcal: v.kcal, qty: v.qty }, n => nf(n, 1));
            const res = app.commit(d => {
                d.alimentos = d.alimentos || [];
                if (novoAlimento)
                    d.alimentos.push({ id: aid, nome: v.nome, kcal: v.kcal });
                d.comidas = d.comidas || [];
                d.comidas.push(entry);
            });
            if (!res.ok)
                return;
            app._sheet.close();
            app.renderAll();
            app._toast.show('Alimento adicionado');
        };
    }
    // --- Registrar atividade ---
    treino(id, minP) {
        const app = this._app;
        const L = [...(app.getState().atividades || [])].sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
        if (!L.length) {
            app._toast.show('Cadastre uma atividade primeiro');
            return;
        }
        const sel = L.some(a => a.id === id) ? id : L[0].id;
        const hoje = app._today;
        app._sheet.open(`<h3 id="shT">Registrar atividade</h3><form class="form" id="frm"><div class="f"><label for="xAct">Atividade</label><select id="xAct">${L.map(a => `<option value="${esc(a.id)}"${a.id === sel ? ' selected' : ''}>${esc(a.nome)} · ${nf(app.kcalDe(a.met, 60))} kcal/h</option>`).join('')}</select></div><div class="two">${field('xMin', 'Minutos', 'number', `inputmode="numeric" min="1" value="${minP || 30}"`)}${field('xD', 'Data', 'date', `value="${hoje}" max="${hoje}"`)}</div><div class="glass pad" style="text-align:center"><small style="color:var(--soft)">Gasto estimado</small><div style="font:300 30px var(--font)" class="num" id="xEst">0 kcal</div></div><div class="err" id="xErr" role="alert"></div><button class="btn pri">Salvar</button></form>`);
        const act = () => L.find(a => a.id === $('#xAct').value);
        const est = () => app.kcalDe(act().met, parseInt($('#xMin').value, 10) || 0);
        const up = () => { $('#xEst').textContent = nf(est()) + ' kcal'; };
        up();
        $('#xAct').onchange = up;
        $('#xMin').oninput = up;
        $('#frm').onsubmit = e => {
            e.preventDefault();
            const min = parseInt($('#xMin').value, 10);
            if (!(min > 0 && min < 600)) {
                $('#xErr').textContent = 'Informe os minutos.';
                return;
            }
            const d = $('#xD').value;
            if (!d || d > hoje) {
                $('#xErr').textContent = 'Informe uma data válida.';
                return;
            }
            const a = act();
            const reg = { id: FormatUtils.generateUid(), d, tipo: a.nome, ic: a.ic, min, kcal: est() };
            if (!app.commit(s => { s.treinos = s.treinos || []; s.treinos.push(reg); }).ok)
                return;
            app._sheet.close();
            app.renderAll();
            app._toast.show('Atividade registrada');
        };
    }
}
