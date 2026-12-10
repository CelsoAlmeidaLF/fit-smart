// @ts-nocheck
import { FormatUtils } from '../../domain/utils/FormatUtils.js';
import { GRUPOS } from '../../domain/catalogs/WorkoutCatalog.js';
import { CadastroListModel } from '../../domain/models/CadastroListModel.js';
import { DiaryShortcutsModel } from '../../domain/models/DiaryShortcutsModel.js';
import { ICON_OPTIONS, iconBadge, ico } from '../assets/IconNames.js';
const esc = s => FormatUtils.escapeHtml(s);
const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
const field = (id, label, type = 'text', attrs = '') => `<div class="f"><label for="${id}">${label}</label><input id="${id}" type="${type}" ${attrs}></div>`;
/**
 * Aba Cadastros: lista com busca, contagem e "+ Novo" por aba (Alimentos, Exercícios, Fichas, Atividades,
 * Favoritas) e as folhas de edição. Trabalha sobre o estado que o AppController já carregou.
 */
export class CadastrosController {
    constructor(app) {
        this._app = app;
        this._kind = 'ali';
        this._q = '';
        this._g = '';
        this._bind();
    }
    _persistCadUi() {
        try {
            if (typeof sessionStorage === 'undefined')
                return;
            const cur = JSON.parse(sessionStorage.getItem('fit_smart_ui_v1') || '{}');
            sessionStorage.setItem('fit_smart_ui_v1', JSON.stringify({
                ...cur,
                cSeg: this._kind,
                cQ: this._q,
                cGrp: this._g
            }));
        }
        catch (_) { }
    }
    setKind(kind) {
        if (!CadastroListModel.KINDS.includes(kind))
            return;
        this._kind = kind;
        this._q = '';
        this._g = '';
        this._persistCadUi();
        this._app._syncUrlSubtab('cadastros', kind);
        this.render();
    }
    get kind() { return this._kind; }
    _state() { return this._app.getState(); }
    _bind() {
        document.addEventListener('input', e => {
            if (e.target && e.target.id === 'cQ') {
                this._q = e.target.value;
                this._persistCadUi();
                this.renderList();
            }
        });
        document.addEventListener('change', e => {
            if (e.target && e.target.id === 'cGrp') {
                this._g = e.target.value;
                this._persistCadUi();
                this.renderList();
            }
        });
        document.addEventListener('click', e => {
            const t = e.target;
            const pick = (sel, fn) => { const el = t.closest(sel); if (el) {
                fn(el);
                return true;
            } return false; };
            if (pick('[data-ali]', () => this.sheetAlimento(null)))
                return;
            if (pick('[data-eali]', el => this.sheetAlimento(el.dataset.eali)))
                return;
            if (pick('[data-eex]', el => this.sheetExerc(el.dataset.eex)))
                return;
            if (pick('[data-newex]', el => this.sheetExerc(null, el.dataset.newex)))
                return;
            if (pick('[data-eda]', el => this.sheetAtiv(el.dataset.eda)))
                return;
            if (pick('[data-efv]', el => this.sheetFavEd(el.dataset.efv)))
                return;
            pick('[data-cad]', el => this.setKind(el.dataset.cad));
        });
    }
    // --- LISTAS ---
    render() {
        const body = document.querySelector('#cBody');
        if (!body)
            return;
        const k = this._kind;
        const ph = CadastroListModel.PLACEHOLDER[k];
        const nv = CadastroListModel.NEW_LABEL[k];
        const newAttr = { ali: 'data-ali="1"', ex: 'data-act="novoex"', fic: 'data-act="novaficha"', atv: 'data-act="novaativ"' }[k];
        const seg = document.querySelector('#cSeg');
        if (seg)
            seg.value = k;
        this._app.syncSegments();
        body.innerHTML = `
      <div class="tool"><div class="f srch"><label for="cQ" class="sr" style="position:absolute;left:-9999px">${ph}</label>${ico('search', 22)}<input id="cQ" type="search" placeholder="${ph}" value="${esc(this._q)}" autocomplete="off"></div>${nv ? `<button type="button" class="btn pri" ${newAttr}>${nv}</button>` : ''}</div>
      ${k === 'fav' ? '<p class="note" style="margin:-4px 4px 10px">Para criar, registre a refeição no Diário e toque na estrela.</p>' : ''}
      ${k === 'ex' ? `<div class="f" style="margin-bottom:10px"><label for="cGrp">Grupo muscular</label><select id="cGrp"><option value="">Todos os grupos</option>${GRUPOS.map(g => `<option${g === this._g ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></div>` : ''}
      <div id="cList"></div>`;
        this.renderList();
    }
    renderList() {
        const host = document.querySelector('#cList');
        if (!host)
            return;
        const k = this._kind;
        const st = this._state();
        const r = CadastroListModel.list(k, st, { q: this._q, g: this._g });
        const go = ico('chevron-right', 22, 'go');
        const weight = this._app._workout.getCurrentWeight();
        let html = '';
        if (k === 'ali') {
            html = r.rows.length ? `<div class="glass list">${r.rows.map(a => `<button type="button" class="row" data-eali="${esc(a.id)}"><div class="t"><b>${esc(a.nome)}</b></div><span class="v num">${nf(a.kcal)} kcal</span>${go}</button>`).join('')}</div>` : '';
        }
        else if (k === 'ex') {
            html = r.groups.map(G => `<div class="grp"><span>${esc(G.g)}</span><span>${G.items.length}</span></div><div class="glass list">${G.items.map(x => `<button type="button" class="row" data-eex="${esc(x.id)}"><div class="t"><b>${esc(x.nome)}</b></div><span class="num" style="color:var(--soft);font-size:13px">${esc(x.sr)}</span>${go}</button>`).join('')}</div>`).join('');
        }
        else if (k === 'fic') {
            html = r.rows.length ? `<div class="glass list">${r.rows.map(f => `<button type="button" class="row" data-edf="${esc(f.k)}">${iconBadge('dumb')}<div class="t"><b>${esc(f.nome)}</b><small class="num">${(f.ex || []).length} exercícios · ${Math.max(0, Number(f.min) || 0)} min · ~${nf(this._app.kcalDe(f.met, f.min))} kcal</small></div>${go}</button>`).join('')}</div>` : '';
        }
        else if (k === 'atv') {
            html = r.rows.length ? `<div class="glass list">${r.rows.map(a => `<button type="button" class="row" data-eda="${esc(a.id)}">${iconBadge(a.ic)}<div class="t"><b>${esc(a.nome)}</b><small class="num">~${nf(this._app.kcalDe(a.met, 30))} kcal em 30 min</small></div><span class="v num">${nf(this._app.kcalDe(a.met, 60))} kcal/h</span>${go}</button>`).join('')}</div>` : '';
        }
        else if (k === 'fav') {
            html = r.rows.length ? `<div class="glass list">${r.rows.map(f => `<button type="button" class="row" data-efv="${esc(f.id)}">${iconBadge('star', 't-acc')}<div class="t"><b>${esc(f.nome)}</b><small>${esc(f.ref)} · ${f.it.length} itens</small></div><span class="v num">${nf(DiaryShortcutsModel.sumKcal(f.it))} kcal</span>${go}</button>`).join('')}</div>` : '';
        }
        let cnt = CadastroListModel.countText(k, r);
        if (k === 'ali')
            cnt += ' · calorias por porção';
        if (k === 'atv')
            cnt += ` · gasto para ${nf(weight, 1)} kg`;
        host.innerHTML = `<div class="cnt">${cnt}</div>` + (html || `<div class="glass empty">${r.filtered ? 'Nada encontrado.' : 'Nenhum cadastro ainda.'}</div>`);
    }
    // --- FOLHAS ---
    _done(msg) {
        this._app._sheet.close();
        this._app.renderAll();
        this._app._toast.show(msg);
    }
    sheetAlimento(id) {
        const st = this._state();
        const a = id ? (st.alimentos || []).find(x => x.id === id) : { nome: '', kcal: '' };
        if (!a)
            return;
        const app = this._app;
        app._sheet.open(`<h3 id="shT">${id ? 'Editar alimento' : 'Cadastrar alimento'}</h3><form class="form" id="frm">${field('xNome', 'Nome e porção', 'text', `value="${esc(a.nome)}" placeholder="Ex.: Tapioca (1 unidade)"`)}${field('xK', 'Calorias por porção (kcal)', 'number', `inputmode="numeric" min="1" value="${esc(a.kcal)}"`)}<div class="err" id="xErr" role="alert"></div><button class="btn pri">Salvar</button>${id ? '<button type="button" class="btn dng" id="xDel">Excluir alimento</button>' : ''}</form>`);
        document.querySelector('#frm').onsubmit = e => {
            e.preventDefault();
            const nome = document.querySelector('#xNome').value.trim();
            const k = parseInt(document.querySelector('#xK').value, 10);
            if (!nome || !(k > 0 && k < 5000)) {
                document.querySelector('#xErr').textContent = 'Informe o nome e as calorias.';
                return;
            }
            const r = app.commit(d => {
                d.alimentos = d.alimentos || [];
                if (id) {
                    const x = d.alimentos.find(y => y.id === id);
                    if (x) {
                        x.nome = nome;
                        x.kcal = k;
                    }
                }
                else
                    d.alimentos.push({ id: FormatUtils.generateUid(), nome, kcal: k });
            });
            if (r.ok)
                this._done('Alimento salvo');
        };
        const del = document.querySelector('#xDel');
        if (del)
            del.onclick = () => {
                const antes = a;
                const r = app.commit(d => { d.alimentos = d.alimentos.filter(x => x.id !== id); });
                if (!r.ok)
                    return;
                app._sheet.close();
                app.renderAll();
                app._toast.show('Alimento excluído', () => { app.commit(d => { d.alimentos.push(antes); }); app.renderAll(); });
            };
    }
    sheetExerc(id, grp) {
        const st = this._state();
        const x = id ? (st.exercicios || []).find(e => e.id === id) : { nome: '', g: grp || 'Pernas', sr: '3 × 12' };
        if (!x)
            return;
        const app = this._app;
        const uso = Object.values(st.fichas || {}).filter(f => f.ex.some(e => e.n === x.nome)).map(f => f.nome);
        app._sheet.open(`<h3 id="shT">${id ? 'Editar exercício' : 'Cadastrar exercício'}</h3><form class="form" id="frm">${field('xNome', 'Nome do exercício', 'text', `value="${esc(x.nome)}" placeholder="Ex.: Hack squat"`)}
      <div class="two"><div class="f"><label for="xG">Grupo muscular</label><select id="xG">${GRUPOS.map(g => `<option${g === x.g ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></div>${field('xSr', 'Séries padrão', 'text', `value="${esc(x.sr)}" placeholder="3 × 12"`)}</div>
      ${uso.length ? `<p class="note" style="margin-top:0">Usado em: ${uso.map(esc).join(', ')}. Ao renomear, as fichas e as cargas são atualizadas.</p>` : ''}
      <div class="err" id="xErr" role="alert"></div><button class="btn pri">Salvar</button>${id ? '<button type="button" class="btn dng" id="xDel">Excluir exercício</button>' : ''}</form>`);
        document.querySelector('#frm').onsubmit = e => {
            e.preventDefault();
            const nome = document.querySelector('#xNome').value.trim();
            const g = document.querySelector('#xG').value;
            const sr = document.querySelector('#xSr').value.trim() || '3 × 12';
            const err = m => { document.querySelector('#xErr').textContent = m; };
            if (!nome)
                return err('Informe o nome do exercício.');
            if ((st.exercicios || []).some(o => o.nome.toLowerCase() === nome.toLowerCase() && o.id !== id))
                return err('Já existe um exercício com esse nome.');
            const r = app.commit(d => {
                d.exercicios = d.exercicios || [];
                if (id) {
                    const cur = d.exercicios.find(o => o.id === id);
                    if (!cur)
                        return;
                    const old = cur.nome;
                    if (old !== nome) {
                        Object.values(d.fichas || {}).forEach(f => f.ex.forEach(o => { if (o.n === old)
                            o.n = nome; }));
                        d.cargas = d.cargas || {};
                        if (old in d.cargas) {
                            d.cargas[nome] = d.cargas[old];
                            delete d.cargas[old];
                        }
                        d.hcarga = d.hcarga || {};
                        if (old in d.hcarga) {
                            d.hcarga[nome] = [...(d.hcarga[nome] || []), ...d.hcarga[old]];
                            delete d.hcarga[old];
                        }
                    }
                    Object.assign(cur, { nome, g, sr });
                }
                else
                    d.exercicios.push({ id: FormatUtils.generateUid(), nome, g, sr });
            });
            if (r.ok)
                this._done('Exercício salvo');
        };
        const del = document.querySelector('#xDel');
        if (del)
            del.onclick = () => {
                const antes = x;
                const r = app.commit(d => { d.exercicios = d.exercicios.filter(o => o.id !== id); });
                if (!r.ok)
                    return;
                app._sheet.close();
                app.renderAll();
                app._toast.show(uso.length ? 'Excluído do cadastro (continua nas fichas)' : 'Exercício excluído', () => { app.commit(d => { d.exercicios.push(antes); }); app.renderAll(); });
            };
    }
    sheetAtiv(id) {
        const st = this._state();
        const a = id ? (st.atividades || []).find(o => o.id === id) : { nome: '', met: 4, ic: 'walk' };
        if (!a)
            return;
        const app = this._app;
        const peso = app._workout.getCurrentWeight();
        app._sheet.open(`<h3 id="shT">${id ? 'Editar atividade' : 'Cadastrar atividade'}</h3><form class="form" id="frm">${field('xNome', 'Nome', 'text', `value="${esc(a.nome)}" placeholder="Ex.: Bicicleta na rua"`)}
      <div class="f"><label for="xIc">Ícone</label><select id="xIc">${ICON_OPTIONS.map(([k, l]) => `<option value="${k}"${k === a.ic ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="two">${field('xKh', 'Gasto por hora (kcal)', 'number', `inputmode="numeric" min="50" max="2000" value="${app.kcalDe(a.met, 60)}"`)}<div class="f"><label>Prévia</label><div class="glass" style="height:48px;display:flex;align-items:center;gap:8px;padding:0 10px;border-radius:14px"><span id="xPv" style="color:var(--fire);display:inline-flex" aria-hidden="true">${ico(a.ic, 22)}</span><span class="num" id="x30" style="font-size:13px"></span></div></div></div>
      <p class="note" style="margin-top:0">Informe quanto você gasta em 1 hora no seu peso atual (${nf(peso, 1)} kg). O app ajusta o valor conforme seu peso muda.</p>
      <div class="err" id="xErr" role="alert"></div><button class="btn pri">Salvar</button>${id ? '<button type="button" class="btn dng" id="xDel">Excluir atividade</button>' : ''}</form>`);
        const up = () => {
            document.querySelector('#xPv').innerHTML = ico(document.querySelector('#xIc').value, 22);
            document.querySelector('#x30').textContent = nf(Math.round((parseInt(document.querySelector('#xKh').value, 10) || 0) / 2)) + ' kcal/30 min';
        };
        up();
        document.querySelector('#xIc').onchange = up;
        document.querySelector('#xKh').oninput = up;
        document.querySelector('#frm').onsubmit = e => {
            e.preventDefault();
            const nome = document.querySelector('#xNome').value.trim();
            const kh = parseInt(document.querySelector('#xKh').value, 10);
            if (!nome || !(kh >= 50 && kh <= 2000)) {
                document.querySelector('#xErr').textContent = 'Informe o nome e um gasto entre 50 e 2.000 kcal/h.';
                return;
            }
            const met = Math.round(kh / peso * 100) / 100;
            const ic = document.querySelector('#xIc').value;
            const r = app.commit(d => {
                d.atividades = d.atividades || [];
                if (id) {
                    const cur = d.atividades.find(o => o.id === id);
                    if (cur)
                        Object.assign(cur, { nome, met, ic });
                }
                else
                    d.atividades.push({ id: FormatUtils.generateUid(), nome, met, ic });
            });
            if (r.ok)
                this._done('Atividade salva');
        };
        const del = document.querySelector('#xDel');
        if (del)
            del.onclick = () => {
                const antes = a;
                const semAntes = JSON.parse(JSON.stringify(st.semana || []));
                const r = app.commit(d => {
                    d.atividades = d.atividades.filter(o => o.id !== id);
                    d.semana = (d.semana || []).map(s => (s.t === 'a' && s.id === id ? { t: 'des' } : s));
                });
                if (!r.ok)
                    return;
                app._sheet.close();
                app.renderAll();
                app._toast.show('Atividade excluída', () => { app.commit(d => { d.atividades.push(antes); d.semana = semAntes; }); app.renderAll(); });
            };
    }
    sheetFavEd(id) {
        const f = (this._state().favs || []).find(o => o.id === id);
        if (!f)
            return;
        const app = this._app;
        app._sheet.open(`<h3 id="shT">Refeição favorita</h3><form class="form" id="frm">${field('xNome', 'Nome', 'text', `value="${esc(f.nome)}"`)}<div class="f"><label for="xRef">Lançar em</label><select id="xRef">${DiaryShortcutsModel.REFEICOES.map(r => `<option${r === f.ref ? ' selected' : ''}>${r}</option>`).join('')}</select></div>
      <div class="glass list">${f.it.map(x => `<div class="xr"><b style="font-weight:500">${esc(x.nome)}</b><span class="num">${nf(x.kcal)} kcal</span></div>`).join('')}<div class="xr" style="border-top:1px solid var(--line)"><b>Total</b><span class="num"><b>${nf(DiaryShortcutsModel.sumKcal(f.it))} kcal</b></span></div></div>
      <div class="err" id="xErr" role="alert"></div><button class="btn pri">Salvar</button><button type="button" class="btn dng" id="xDel">Excluir favorita</button></form>`);
        document.querySelector('#frm').onsubmit = e => {
            e.preventDefault();
            const nome = document.querySelector('#xNome').value.trim();
            if (!nome) {
                document.querySelector('#xErr').textContent = 'Dê um nome.';
                return;
            }
            const ref = document.querySelector('#xRef').value;
            const r = app.commit(d => { const cur = d.favs.find(o => o.id === id); if (cur) {
                cur.nome = nome;
                cur.ref = ref;
            } });
            if (r.ok)
                this._done('Favorita salva');
        };
        document.querySelector('#xDel').onclick = () => {
            const antes = f;
            const r = app.commit(d => { d.favs = d.favs.filter(o => o.id !== id); });
            if (!r.ok)
                return;
            app._sheet.close();
            app.renderAll();
            app._toast.show('Favorita excluída', () => { app.commit(d => { d.favs.push(antes); }); app.renderAll(); });
        };
    }
}
