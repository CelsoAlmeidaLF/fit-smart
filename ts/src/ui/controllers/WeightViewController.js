// @ts-nocheck
import { FormatUtils } from '../../domain/utils/FormatUtils.js';
import { BmrTdeeCalculatorModel } from '../../domain/models/BmrTdeeCalculatorModel.js';
import { WeightModel } from '../../domain/models/WeightModel.js';
import { escapeHtml } from '../../domain/utils/HtmlSanitizer.js';
import { ico } from '../assets/IconNames.js';
/**
 * Controller de Saúde: Peso, Gráfico de Evolução SVG e Faixa de IMC (Fit Smart)
 */
export class WeightViewController {
    constructor(app) {
        this._app = app;
    }
    renderPeso() {
        const st = this._app.getState();
        const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
        const set = (sel, txt) => {
            const el = document.querySelector(sel);
            if (el)
                el.textContent = txt;
        };
        const p = st.perfil || {};
        const height = Number(p.alt) || 170;
        const weight = this._app._workout.getCurrentWeight();
        const bmi = BmrTdeeCalculatorModel.calculateBMI(weight, height);
        const category = BmrTdeeCalculatorModel.classifyBMI(bmi);
        const hM = height / 100;
        const minIdeal = Math.round(18.5 * hM * hM * 10) / 10;
        const maxIdeal = Math.round(24.9 * hM * hM * 10) / 10;
        let diffText = 'Dentro da faixa normal';
        let diffColor = 'var(--ok)';
        if (weight > maxIdeal) {
            diffText = `${nf(Math.round((weight - maxIdeal) * 10) / 10, 1)} kg acima do limite da faixa normal`;
            diffColor = 'var(--warn)';
        }
        else if (weight < minIdeal) {
            diffText = `${nf(Math.round((minIdeal - weight) * 10) / 10, 1)} kg abaixo do limite da faixa normal`;
            diffColor = 'var(--warn)';
        }
        set('#imcBigVal', nf(bmi, 1));
        const badge = document.querySelector('#imcCategoryBadge');
        if (badge) {
            const rotulo = { 'abaixo do peso': ['warn', 'Abaixo do peso'], normal: ['ok', 'Peso normal'], sobrepeso: ['warn', 'Sobrepeso'] }[category] ||
                ['bad', category.charAt(0).toUpperCase() + category.slice(1)];
            badge.className = 'tag ' + rotulo[0];
            badge.textContent = rotulo[1];
        }
        const pin = document.querySelector('#imcIndicator');
        if (pin)
            pin.style.left = Math.max(3, Math.min(97, ((bmi - 15) / 25) * 100)) + '%';
        set('#imcHeightVal', `${nf(height, height % 1 ? 1 : 0)} cm`);
        set('#imcWeightVal', `${nf(weight, 1)} kg`);
        set('#imcIdealRange', `${nf(minIdeal, 1)} a ${nf(maxIdeal, 1)} kg`);
        const dist = document.querySelector('#imcDistanceVal');
        if (dist) {
            dist.textContent = diffText;
            dist.style.color = diffColor;
        }
        const pList = document.querySelector('#pList');
        if (pList) {
            const L = (st.pesos || []).slice().sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
            pList.innerHTML = L.length
                ? L.map((x, i) => {
                    const prev = L[i + 1];
                    const df = prev ? x.kg - prev.kg : 0;
                    return `<div class="it"><div class="t"><b class="num">${nf(x.kg, 1)} kg</b><small>${escapeHtml(FormatUtils.formatDateBr(x.d))}</small></div>${prev ? `<span class="v num" style="color:var(${df <= 0 ? '--ok' : '--bad'})">${df > 0 ? '+' : ''}${nf(df, 1)}</span>` : ''}<button type="button" class="del" data-del="pesos:${escapeHtml(x.id)}" aria-label="Apagar registro de ${nf(x.kg, 1)} kg">${ico('x', 22)}</button></div>`;
                }).join('')
                : '<div class="empty">Nenhum peso registrado ainda.</div>';
        }
        this.drawWeightChart();
    }
    drawWeightChart() {
        const s = document.querySelector('#chart');
        if (!s)
            return;
        const W = s.clientWidth;
        const H = s.clientHeight;
        if (!W)
            return;
        const st = this._app.getState();
        const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
        const range = Number((document.querySelector('#range') || {}).value) || 0;
        const withMa = WeightModel.movingAverage7d(st.pesos || [], 7);
        let P = withMa;
        if (range) {
            const c = new Date();
            c.setDate(c.getDate() - range);
            const ci = new Date(c.getTime() - c.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
            P = P.filter(x => x.d >= ci);
        }
        const meta = Number((st.perfil || {}).meta) || 0;
        const legEl = document.querySelector('#chartLegend');
        if (!P.length) {
            s.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle">Sem registros no período</text>`;
            if (legEl)
                legEl.innerHTML = '';
            return;
        }
        const ks = P.map(x => x.kg).concat(P.map(x => x.avg), meta || []);
        const lo = Math.floor(Math.min(...ks) - 2);
        const hi = Math.ceil(Math.max(...ks) + 2);
        const t0 = new Date(P[0].d).getTime();
        const t1 = Math.max(t0 + 864e5, new Date(P[P.length - 1].d).getTime());
        const L = 34, R = 12, T = 10, B = 24;
        const X = d => L + ((new Date(d).getTime() - t0) / (t1 - t0)) * (W - L - R);
        const Y = k => T + ((hi - k) / (hi - lo)) * (H - T - B);
        const pts = P.map(x => [P.length === 1 ? W / 2 : X(x.d), Y(x.kg)]);
        const maPts = P.map(x => [P.length === 1 ? W / 2 : X(x.d), Y(x.avg)]);
        const line = pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ');
        const maLine = WeightModel.smoothPath(maPts);
        const area = line + ` L${pts[pts.length - 1][0]} ${H - B} L${pts[0][0]} ${H - B} Z`;
        const ticks = [lo, Math.round((lo + hi) / 2), hi];
        s.innerHTML = `<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".24"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      ${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
      ${meta ? `<line x1="${L}" x2="${W - R}" y1="${Y(meta)}" y2="${Y(meta)}" stroke="var(--ok)" stroke-dasharray="5 5"/><text x="${W - R}" y="${Y(meta) - 6}" text-anchor="end" style="fill:var(--ok)">meta ${nf(meta, 1)}</text>` : ''}
      <path d="${area}" fill="url(#ga)"/>
      <path d="${line}" fill="none" stroke="var(--accent)" stroke-opacity=".48" stroke-width="1.6" stroke-linejoin="round"/>
      ${pts.map(q => `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="2.8" fill="var(--accent)" fill-opacity=".62"/>`).join('')}
      <path d="${maLine}" fill="none" stroke="var(--fire)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${maPts[maPts.length - 1][0].toFixed(1)}" cy="${maPts[maPts.length - 1][1].toFixed(1)}" r="4.5" fill="var(--fire)" stroke="var(--surface-1, #fff)" stroke-width="1.5"/>
      <text x="${L}" y="${H - 6}">${escapeHtml(FormatUtils.formatDateBr(P[0].d).slice(0, 5))}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${escapeHtml(FormatUtils.formatDateBr(P[P.length - 1].d).slice(0, 5))}</text>`;
        if (legEl) {
            const lastAvg = P[P.length - 1].avg;
            const prevAvg = P.length > 1 ? P[0].avg : lastAvg;
            const diff = Math.round((lastAvg - prevAvg) * 10) / 10;
            const diffTxt = P.length > 1 ? ` (${diff > 0 ? '+' : ''}${nf(diff, 1)} kg)` : '';
            legEl.innerHTML = `<span><i class="lg-dot"></i>Peso diário</span><span><i class="lg-ma"></i>Média móvel 7d: <b class="num">${nf(lastAvg, 1)} kg</b>${escapeHtml(diffTxt)}</span>`;
        }
    }
    showSaude(sub) {
        const peso = document.querySelector('#hPeso');
        const imc = document.querySelector('#hImc');
        if (peso)
            peso.hidden = sub !== 'peso';
        if (imc)
            imc.hidden = sub !== 'imc';
        if (sub === 'peso')
            this.drawWeightChart();
    }
    showAddWeightSheet() {
        const cur = this._app._workout.getCurrentWeight();
        const today = this._app._today;
        this._app._sheet.open(`
      <h3 id="shT">Registrar Peso</h3>
      <form class="form" id="frmWeight" novalidate>
        <div class="f">
          <label for="inKg">Peso (kg)</label>
          <input type="number" step="0.1" id="inKg" value="${escapeHtml(cur)}" required inputmode="decimal">
        </div>
        <div class="f">
          <label for="inD">Data</label>
          <input type="date" id="inD" value="${escapeHtml(today)}" max="${escapeHtml(today)}" required>
        </div>
        <div class="err" id="xErr" role="alert"></div>
        <button class="btn pri" style="margin-top:12px">Salvar Peso</button>
      </form>
    `);
        const frm = document.querySelector('#frmWeight');
        if (frm) {
            frm.onsubmit = e => {
                e.preventDefault();
                const errEl = document.querySelector('#xErr');
                const showErr = msg => {
                    if (errEl)
                        errEl.textContent = msg;
                };
                const kgRes = WeightModel.validateKg(document.querySelector('#inKg').value);
                if (!kgRes.ok)
                    return showErr(kgRes.error);
                const dRes = WeightModel.validateDate(document.querySelector('#inD').value, today);
                if (!dRes.ok)
                    return showErr(dRes.error);
                const r = this._app.commit(d => {
                    d.pesos = WeightModel.upsert(d.pesos, { id: FormatUtils.generateUid(), d: dRes.d, kg: kgRes.kg });
                });
                if (!r.ok)
                    return showErr('Não foi possível salvar o peso.');
                this._app.renderAll();
                if (!this._app.celebrateMilestones()) {
                    this._app._sheet.close();
                    this._app._toast.show('Peso registrado com sucesso.');
                }
            };
        }
    }
}
