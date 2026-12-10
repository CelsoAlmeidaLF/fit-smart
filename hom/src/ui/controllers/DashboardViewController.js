// @ts-nocheck
import { FormatUtils } from '../../domain/utils/FormatUtils.js';
import { BmrTdeeCalculatorModel } from '../../domain/models/BmrTdeeCalculatorModel.js';
import { MilestoneModel } from '../../domain/models/MilestoneModel.js';
import { DiaryShortcutsModel } from '../../domain/models/DiaryShortcutsModel.js';
import { FoodEntryModel } from '../../domain/models/FoodEntryModel.js';
import { CARD } from '../../domain/catalogs/WorkoutCatalog.js';
import { escapeHtml } from '../../domain/utils/HtmlSanitizer.js';
import { ico } from '../assets/IconNames.js';
/**
 * Controller da Tela Inicial, Marcos, Barras Semanais, Diário Alimentar e Cardápio (Fit Smart)
 */
export class DashboardViewController {
    constructor(app) {
        this._app = app;
    }
    addWaterCup() {
        this.addWaterCups(1);
    }
    addWaterCups(cups = 1) {
        const qty = Math.max(1, Math.round(Number(cups) || 1));
        const st = this._app.getState();
        const today = this._app._today;
        const prev = (st.agua && st.agua[today]) || 0;
        const max = ((st.perfil && st.perfil.agua) || 8) + 8;
        const next = Math.min(max, prev + qty);
        const r = this._app.commit(d => {
            d.agua = d.agua || {};
            d.agua[today] = next;
        });
        if (!r.ok)
            return;
        this.renderInicio();
        const ml = qty * 250;
        this._app._toast.show(`+${ml} ml de água registrados`, () => {
            this._app.commit(d => {
                d.agua = d.agua || {};
                d.agua[today] = prev;
            });
            this.renderInicio();
        });
    }
    repeatYesterdayMeal(ref) {
        const st = this._app.getState();
        const today = this._app._today;
        const defRef = FoodEntryModel.defaultRef(new Date().getHours(), DiaryShortcutsModel.REFEICOES);
        const target = ref || (DiaryShortcutsModel.pickYesterdayMeal(st.comidas, today, defRef) || {}).ref;
        if (!target) {
            this._app._toast.show('Nenhuma refeição registrada ontem para repetir.');
            return;
        }
        const novos = DiaryShortcutsModel.copyFromPrevious(st.comidas, today, target, FormatUtils.generateUid);
        if (!novos.length) {
            this._app._toast.show('Nenhuma refeição registrada ontem para repetir.');
            return;
        }
        const ids = novos.map(x => x.id);
        const r = this._app.commit(d => {
            d.comidas = [...(d.comidas || []), ...novos];
        });
        if (!r.ok)
            return;
        this._app.renderAll();
        this._app._toast.show(`${target} de ontem repetido`, () => {
            this._app.commit(d => {
                d.comidas = (d.comidas || []).filter(x => !ids.includes(x.id));
            });
            this._app.renderAll();
        });
    }
    renderMarcos() {
        const sec = document.querySelector('#mkSec');
        const card = document.querySelector('#jMk');
        if (!sec || !card)
            return;
        const st = this._app.getState();
        const J = MilestoneModel.journey(st, this._app._workout.getCurrentWeight());
        sec.hidden = !J;
        if (!J)
            return;
        const p = st.perfil;
        const fmt = m => FormatUtils.formatNumber(m, m % 1 ? 1 : 0);
        const cnt = document.querySelector('#mkCnt');
        if (cnt)
            cnt.textContent = `${J.reached} de ${J.total}`;
        card.innerHTML = `
      <div class="hd2">
        <span class="ic t-ok">${ico(J.next === null ? 'award' : 'trophy', 22)}</span>
        <div class="t">
          <b>${J.next === null ? 'Meta alcançada!' : 'Próximo marco: ' + fmt(J.next) + ' kg'}</b>
          <small>${J.next === null ? 'Agora o foco é manter o peso' : J.reached ? 'Você já passou de ' + J.reached + ' marco' + (J.reached > 1 ? 's' : '') : 'Rumo ao primeiro marco'}</small>
        </div>
        ${J.next !== null ? `<div class="rest-kg"><b class="num">${FormatUtils.formatNumber(J.remainingKg, 1)}</b><small>kg restantes</small></div>` : ''}
      </div>
      ${J.next !== null ? `<div class="mkbar" title="Progresso até o próximo marco"><i style="--v:${J.progressPct}%"></i></div>` : '<div style="height:18px"></div>'}
      <ol class="stp" style="--n:${J.window.length};--p:${J.stepProgress}">${J.window
            .map(w => `
        <li class="${escapeHtml(w.status)}"><span class="dot">${w.status === 'ok' ? ico('check', 22) : w.isGoal && w.status === 'fu' ? ico('flag', 22) : ''}</span><b class="num">${fmt(w.kg)}</b><small>${w.isGoal ? 'meta' : 'kg'}</small></li>`)
            .join('')}
      </ol>
      <div class="mkfoot"><span class="num">Início ${fmt(Number(p.ini))} kg</span><span class="num">${J.total > J.window.length ? (J.hiddenBefore ? '… ' : '') + 'mostrando ' + J.window.length + ' de ' + J.total + (J.hiddenAfter ? ' …' : '') : 'Um marco a cada 5 kg'}</span><span class="num">Meta ${fmt(Number(p.meta))} kg</span></div>`;
    }
    celebrateMilestones() {
        const c = MilestoneModel.celebration(this._app.getState());
        if (!c)
            return false;
        const r = this._app.commit(d => {
            d.mkOk = Array.isArray(d.mkOk) ? d.mkOk : [];
            d.mkOk.push(...c.novos.filter(m => !d.mkOk.includes(m)));
        });
        if (!r.ok)
            return false;
        const m = c.marco;
        this._app._sheet.open(`
      <div style="text-align:center">
        <div class="logo">${ico(c.fim ? 'award' : 'trophy', 40)}</div>
        <h3 id="shT" style="margin:16px 0 4px;font-size:22px;font-weight:600">${c.fim ? 'Meta alcançada!' : 'Marco de ' + FormatUtils.formatNumber(m, m % 1 ? 1 : 0) + ' kg!'}</h3>
        <p class="note" style="font-size:15px;margin:0 0 6px">Você já perdeu <b class="num">${FormatUtils.formatNumber(c.perdidos, 1)} kg</b> desde o início.</p>
        <p class="note" style="font-size:14px;margin:0 0 16px">${c.fim ? 'Parabéns pela dedicação. Agora o foco é manter.' : 'Continue assim: o próximo marco está a 5 kg.'}</p>
      </div>
      <button type="button" class="btn pri block" id="mkOk">Continuar</button>`);
        const ok = document.querySelector('#mkOk');
        if (ok)
            ok.onclick = () => this._app._sheet.close();
        return true;
    }
    renderInicio() {
        const st = this._app.getState();
        const today = this._app._today;
        const p = st.perfil || { nome: '', ini: 80, meta: 75, ritmo: 0.5, agua: 8 };
        const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
        const energy = this._app._workout.getDailyEnergyBalance(today);
        const m = energy.targetKcal || 2000;
        const c = energy.consumedKcal || 0;
        const e = energy.burnedKcal || 0;
        const left = m + e - c;
        const set = (sel, txt) => {
            const el = document.querySelector(sel);
            if (el)
                el.textContent = txt;
        };
        const hr = new Date().getHours();
        set('#hello', (hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite') + (p.nome ? ', ' + p.nome : ''));
        set('#rLeft', nf(Math.abs(left)));
        set('#rLbl', left >= 0 ? 'kcal restantes' : 'kcal acima');
        const fg = document.querySelector('#ringFg');
        if (fg) {
            const fr = Math.min(1, c / Math.max(1, m + e));
            fg.style.strokeDashoffset = 389.6 * (1 - fr);
            fg.classList.toggle('over', left < 0);
        }
        set('#sMeta', nf(m) + ' kcal');
        set('#sCons', nf(c) + ' kcal');
        set('#sEx', nf(e) + ' kcal');
        const now = this._app._workout.getCurrentWeight();
        const tot = p.ini - p.meta;
        const lost = p.ini - now;
        const falta = Math.max(0, now - p.meta);
        const pct = tot > 0 ? Math.max(0, Math.min(100, (lost / tot) * 100)) : 0;
        const jNowEl = document.querySelector('#jNow');
        if (jNowEl)
            jNowEl.innerHTML = `${escapeHtml(nf(now, 1))}<small>kg</small>`;
        set('#jLeft', nf(falta, 1) + ' kg');
        const jBarEl = document.querySelector('#jBar');
        if (jBarEl)
            jBarEl.style.setProperty('--v', pct + '%');
        set('#jPct', nf(pct) + '%');
        set('#jStart', 'Início ' + nf(p.ini, 1) + ' kg');
        set('#jGoal', 'Meta ' + nf(p.meta, 1) + ' kg');
        set('#jLost', (lost >= 0 ? '' : '+') + nf(Math.abs(lost), 1) + ' kg');
        set('#jImc', nf(BmrTdeeCalculatorModel.calculateBMI(now, Number(p.alt) || 170), 1));
        if (falta <= 0) {
            set('#jEta', 'Meta batida!');
        }
        else {
            const dt = new Date();
            dt.setDate(dt.getDate() + Math.ceil((falta / (p.ritmo || 0.5)) * 7));
            set('#jEta', dt.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', ''));
        }
        const w = (st.agua && st.agua[today]) || 0;
        const n = p.agua || 8;
        const cupsEl = document.querySelector('#cups');
        if (cupsEl) {
            cupsEl.innerHTML = Array.from({ length: n }, (_, i) => `<button type="button" class="cup${i < w ? ' on' : ''}" data-c="${i}" aria-label="Copo ${i + 1}" aria-pressed="${i < w}"></button>`).join('');
        }
        set('#wTxt', `${w} de ${n} copos · ${nf(w * 0.25, 2)} L`);
        const qBar = document.querySelector('#homeQuickBar');
        if (qBar) {
            const defRef = FoodEntryModel.defaultRef(new Date().getHours(), DiaryShortcutsModel.REFEICOES);
            const yMeal = DiaryShortcutsModel.pickYesterdayMeal(st.comidas, today, defRef);
            qBar.innerHTML = `
        <button type="button" class="qpill qpill-water" data-qwater="1" aria-label="Adicionar 250 ml de água">${ico('droplet', 15)}<span>+250 ml</span></button>
        <button type="button" class="qpill qpill-water" data-qwater="2" aria-label="Adicionar 500 ml de água">${ico('droplet', 15)}<span>+500 ml</span></button>
        ${yMeal
                ? `<button type="button" class="qpill qpill-meal" data-qrepeat="${escapeHtml(yMeal.ref)}" aria-label="Repetir ${escapeHtml(yMeal.ref)} de ontem">${ico('utensils', 15)}<span>Repetir ${escapeHtml(yMeal.ref)} (${nf(yMeal.kcal)} kcal)</span></button>`
                : `<button type="button" class="qpill" data-qrepeat="" disabled aria-label="Sem refeição de ontem para repetir">${ico('utensils', 15)}<span>Repetir refeição de ontem</span></button>`}
      `;
            qBar.onclick = ev => {
                const wb = ev.target.closest('[data-qwater]');
                if (wb) {
                    this.addWaterCups(Number(wb.dataset.qwater));
                    return;
                }
                const rb = ev.target.closest('[data-qrepeat]');
                if (rb && !rb.disabled) {
                    this.repeatYesterdayMeal(rb.dataset.qrepeat);
                }
            };
        }
        const planoEl = document.querySelector('#hojePlano');
        if (planoEl) {
            const pt = this._app.planoDia(today);
            const okT = this._app.treinoFeito(today);
            const fichas = Object.entries(st.fichas || {});
            const fichasBar = `
        <div class="qficha-bar" style="padding:8px 14px 10px;border-top:1px solid var(--line)">
          <span class="qficha-lbl">Usar ficha:</span>
          <div class="qficha-chips">
            ${fichas
                .map(([k, f]) => `<button type="button" class="qficha-chip" data-go="f:${escapeHtml(k)}">${escapeHtml(f.nome)}</button>`)
                .join('')}
            <button type="button" class="qficha-chip add" data-act="novaficha">+ Nova ficha</button>
          </div>
        </div>`;
            planoEl.innerHTML = `<div class="it">${this._app.ico(pt.ic, pt.t === 'des' ? 't-acc' : 't-fire')}<div class="t"><b>${escapeHtml(pt.n)}</b><small class="num">${pt.t === 'des' ? 'Recupere: sono e água em dia' : (Math.max(0, Number(pt.min) || 0)) + ' min · ~' + nf(pt.kcal) + ' kcal'}</small></div>${okT ? '<span class="badge ok">Feito</span>' : pt.t === 'des' ? '' : `<button type="button" class="btn pri sm" data-go="${escapeHtml(this._app.goKey(pt))}">Começar</button>`}</div>${fichasBar}`;
        }
    }
    renderBars() {
        const kBars = document.querySelector('#kBars');
        if (!kBars)
            return;
        const today = this._app._today;
        const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
        const dias = Array.from({ length: 7 }, (_, i) => {
            const x = new Date(today + 'T12:00');
            x.setDate(x.getDate() - 6 + i);
            return x.toISOString().slice(0, 10);
        });
        const m = this._app._workout.getDailyEnergyBalance(today).targetKcal || 2000;
        const V = dias.map(d => {
            const e = this._app._workout.getDailyEnergyBalance(d);
            return { d, c: e.consumedKcal, g: m + e.burnedKcal };
        });
        const mx = Math.max(...V.map(v => Math.max(v.c, v.g))) * 1.1 || 1;
        const wd = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
        kBars.innerHTML = V.map(v => `<div class="bar${v.d === today ? ' hoje' : ''}" title="${escapeHtml(FormatUtils.formatDateBr(v.d))}: ${nf(v.c)} de ${nf(v.g)} kcal"><span class="val num">${v.c ? nf(v.c / 1000, 1) + 'k' : ''}</span><div class="col"><div class="fill${!v.c ? ' zero' : v.c > v.g ? ' over' : ''}" style="--h:${(v.c / mx) * 100}%"></div><span class="goal" style="--g:${(v.g / mx) * 100}%"></span></div><small>${wd[new Date(v.d + 'T12:00').getDay()]}</small></div>`).join('');
        const reg = V.filter(v => v.c);
        const avg = document.querySelector('#kAvg');
        if (avg)
            avg.textContent = reg.length ? 'Média ' + nf(reg.reduce((a, v) => a + v.c, 0) / reg.length) + ' kcal' : 'Sem registros';
    }
    renderDiario() {
        const st = this._app.getState();
        const today = this._app._today;
        const dia = this._app._activeDia;
        const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
        const energy = this._app._workout.getDailyEnergyBalance(dia);
        const m = energy.targetKcal || 2000;
        const c = energy.consumedKcal || 0;
        const e = energy.burnedKcal || 0;
        const left = m + e - c;
        const dLbl = document.querySelector('#dLbl');
        if (dLbl)
            dLbl.textContent = dia === today ? 'Hoje' : new Date(dia + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
        const dNext = document.querySelector('#dNext');
        if (dNext)
            dNext.disabled = dia >= today;
        const set = (sel, txt) => {
            const el = document.querySelector(sel);
            if (el)
                el.textContent = txt;
        };
        set('#dMeta', nf(m + e));
        set('#dCons', nf(c));
        set('#dLeft', nf(left));
        const dLeft = document.querySelector('#dLeft');
        if (dLeft)
            dLeft.style.color = left < 0 ? 'var(--bad)' : '';
        const MIC = { 'Café da manhã': 'coffee', Almoço: 'utensils', Lanche: 'sandwich', Jantar: 'soup' };
        const dMeals = document.querySelector('#dMeals');
        if (dMeals) {
            const comidas = st.comidas || [];
            dMeals.innerHTML = DiaryShortcutsModel.REFEICOES.map(r => {
                const it = comidas.filter(x => x.d === dia && x.ref === r);
                const k = DiaryShortcutsModel.sumKcal(it);
                const rEsc = escapeHtml(r);
                return `<div class="mb"><div class="mh"><span class="ic t-acc">${ico(MIC[r], 22)}</span><b>${rEsc}</b><span class="k num">${k ? nf(k) + ' kcal' : ''}</span>${it.length ? `<button type="button" class="del" data-fav="${rEsc}" aria-label="Salvar ${rEsc} como favorita" title="Salvar como favorita">${ico('star', 22)}</button>` : ''}</div>${it.length ? it.map(x => `<div class="mi"><span class="t">${escapeHtml(x.nome || x.desc || '')}</span><span class="v num">${nf(x.kcal)}</span><button type="button" class="del" data-del="comidas:${escapeHtml(x.id)}" aria-label="Apagar ${escapeHtml(x.nome || x.desc || '')}">${ico('x', 22)}</button></div>`).join('') : '<div class="m0">Nada registrado</div>'}</div>`;
            }).join('');
        }
        const atal = document.querySelector('#dAtal');
        if (!atal)
            return;
        const favs = st.favs || [];
        const pd = DiaryShortcutsModel.previousDay(dia);
        const prev = DiaryShortcutsModel.mealsOn(st.comidas, pd);
        const prevTotal = prev.reduce((t, x) => t + x.kcal, 0);
        atal.innerHTML = `<div class="tool" style="margin:0"><div class="f"><label for="cpSel">Copiar do dia anterior (${escapeHtml(FormatUtils.formatDateBr(pd).slice(0, 5))})</label><select id="cpSel">${prev.length ? `<option value="*">Dia inteiro · ${nf(prevTotal)} kcal</option>${prev.map(x => `<option value="${escapeHtml(x.ref)}">${escapeHtml(x.ref)} · ${nf(x.kcal)} kcal</option>`).join('')}` : '<option value="">Nada registrado no dia anterior</option>'}</select></div><button type="button" class="btn sec" id="cpGo" ${prev.length ? '' : 'disabled'}>Copiar</button></div>
      <div class="tool" style="margin:0"><div class="f"><label for="fvSel">Refeição favorita</label><select id="fvSel">${favs.length ? favs.map(f => `<option value="${escapeHtml(f.id)}">${escapeHtml(f.nome)} · ${nf(DiaryShortcutsModel.sumKcal(f.it))} kcal</option>`).join('') : '<option value="">Nenhuma favorita ainda</option>'}</select></div><button type="button" class="btn sec" id="fvGo" ${favs.length ? '' : 'disabled'}>Lançar</button></div>
      ${favs.length ? '' : '<p class="note" style="margin:0">Toque na estrela de uma refeição registrada para salvá-la como favorita.</p>'}`;
        const addEntries = (novos, msg) => {
            if (!novos.length)
                return;
            const ids = novos.map(x => x.id);
            const r = this._app.commit(d => {
                d.comidas = [...(d.comidas || []), ...novos];
            });
            if (!r.ok)
                return;
            this._app.renderAll();
            this._app._toast.show(msg, () => {
                this._app.commit(d => {
                    d.comidas = (d.comidas || []).filter(x => !ids.includes(x.id));
                });
                this._app.renderAll();
            });
        };
        const cp = document.querySelector('#cpGo');
        if (cp) {
            cp.onclick = () => {
                const v = document.querySelector('#cpSel').value;
                if (!v)
                    return;
                addEntries(DiaryShortcutsModel.copyFromPrevious(this._app.getState().comidas, dia, v, FormatUtils.generateUid), (v === '*' ? 'Dia anterior' : v) + ' copiado');
            };
        }
        const fv = document.querySelector('#fvGo');
        if (fv) {
            fv.onclick = () => {
                const f = favs.find(x => x.id === document.querySelector('#fvSel').value);
                if (!f)
                    return;
                addEntries(DiaryShortcutsModel.launchFavorite(f, dia, FormatUtils.generateUid), f.nome + ' lançado em ' + f.ref);
            };
        }
    }
    sheetFavNew(ref) {
        const dia = this._app._activeDia;
        const it = (this._app.getState().comidas || []).filter(x => x.d === dia && x.ref === ref);
        if (!it.length)
            return;
        const sug = 'Meu ' + (ref === 'Café da manhã' ? 'café da manhã' : ref.toLowerCase());
        this._app._sheet.open(`<h3 id="shT">Salvar como favorita</h3><form class="form" id="frm"><div class="f"><label for="xNome">Nome da refeição favorita</label><input id="xNome" type="text" value="${escapeHtml(sug)}"></div><div class="glass list">${it.map(x => `<div class="xr"><b style="font-weight:500">${escapeHtml(x.nome || x.desc || '')}</b><span class="num">${FormatUtils.formatNumber(x.kcal)} kcal</span></div>`).join('')}</div><div class="err" id="xErr" role="alert"></div><button class="btn pri">Salvar favorita</button></form>`);
        document.querySelector('#frm').onsubmit = e => {
            e.preventDefault();
            const fav = DiaryShortcutsModel.buildFavorite(this._app.getState().comidas, dia, ref, document.querySelector('#xNome').value, FormatUtils.generateUid);
            if (!fav) {
                document.querySelector('#xErr').textContent = 'Dê um nome.';
                return;
            }
            if (!this._app.commit(d => { d.favs = [...(d.favs || []), fav]; }).ok)
                return;
            this._app._sheet.close();
            this._app.renderAll();
            this._app._toast.show('Favorita salva');
        };
    }
    renderCard() {
        const cardEl = document.querySelector('#cardapio');
        if (!cardEl || !CARD)
            return;
        cardEl.innerHTML = Object.entries(CARD)
            .map(([r, itens]) => `
      <details class="glass acc" style="margin-bottom:8px">
        <summary style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;cursor:pointer">
          <b>${escapeHtml(r)}</b>
          <span style="color:var(--accent);font-size:13px">${itens.length} opções recomendadas</span>
        </summary>
        <div style="padding:10px 14px;border-top:1px solid var(--line)">
          ${itens
            .map(x => `
            <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:13px">
              <span>${escapeHtml(x[0])}</span>
              <span class="num">${escapeHtml(x[1])} kcal</span>
            </div>
          `)
            .join('')}
        </div>
      </details>
    `)
            .join('');
    }
}
