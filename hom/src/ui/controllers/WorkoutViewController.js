// @ts-nocheck
import { FormatUtils } from '../../domain/utils/FormatUtils.js';
import { BmrTdeeCalculatorModel } from '../../domain/models/BmrTdeeCalculatorModel.js';
import { MUSCLE_CATALOG } from '../../domain/catalogs/MuscleCatalog.js';
import { MuscleFigureRenderer } from '../components/MuscleFigureRenderer.js';
import { WorkoutSessionModel } from '../../domain/models/WorkoutSessionModel.js';
import { WebAudioAdapter } from '../../infrastructure/audio/WebAudioAdapter.js';
import { ResilientTimerCore, ResilientAudioHaptics } from '../../infrastructure/audio/ResilientTimerCore.js';
import { sharedWakeLock } from '../../infrastructure/device/WakeLockManager.js';
import { escapeHtml } from '../../domain/utils/HtmlSanitizer.js';
import { BODY } from '../assets/BodyMap.js';
import { ico } from '../assets/IconNames.js';
/**
 * Controller de Treino: Histórico, Plano Semanal, Fichas, Evolução, Mapa Muscular,
 * Execução de Ficha com Wake Lock e Timer Resiliente a Segundo Plano (Fit Smart)
 */
export class WorkoutViewController {
    constructor(app) {
        this._app = app;
        this._mapV = 'front';
        this._mapSel = '';
        this._mapF = '';
        this._mapPhoto = '';
        this._evoEx = '';
        this._restTimer = new ResilientTimerCore({
            wakeLock: sharedWakeLock,
            reason: 'smart-rest-timer',
            onTick: status => this._onTimerTick(status),
            onComplete: () => this._onTimerComplete()
        });
    }
    renderTreino() {
        const st = this._app.getState();
        const today = this._app._today;
        const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
        const c = new Date();
        c.setDate(c.getDate() - 6);
        const ci = new Date(c.getTime() - c.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
        const wk = (st.treinos || []).filter(t => t.d >= ci);
        const set = (sel, txt) => {
            const el = document.querySelector(sel);
            if (el)
                el.textContent = txt;
        };
        set('#tWk', wk.length);
        set('#tMin', nf(wk.reduce((a, t) => a + (t.min || 0), 0)));
        set('#tKcal', nf(wk.reduce((a, t) => a + (t.kcal || 0), 0)));
        const tList = document.querySelector('#tList');
        if (!tList)
            return;
        const L = (st.treinos || []).slice().sort((a, b) => (a.d < b.d ? 1 : -1));
        if (!L.length) {
            tList.innerHTML = '<div class="glass empty">Nenhum treino ainda. Uma caminhada de 30 minutos já conta!</div>';
            return;
        }
        const g = {};
        L.forEach(t => {
            (g[t.d] = g[t.d] || []).push(t);
        });
        const icoTreino = t => t.ic || (/Ficha|Muscula/.test(t.tipo || '') ? 'dumb' : ((st.atividades || []).find(a => a.nome === t.tipo) || { ic: 'run' }).ic);
        tList.innerHTML = Object.keys(g)
            .map(d => `<div class="grp"><span>${d === today ? 'Hoje' : escapeHtml(FormatUtils.formatDateBr(d))}</span></div><div class="glass list">${g[d]
            .map(t => `<div class="it">${this._app.ico(icoTreino(t))}<div class="t"><b>${escapeHtml(t.tipo || 'Treino')}</b><small class="num">${Math.max(0, Number(t.min) || 0)} min</small></div><span class="v num">${nf(t.kcal || 0)} kcal</span><button type="button" class="del" data-del="treinos:${escapeHtml(t.id)}" aria-label="Apagar">${ico('x', 22)}</button></div>`)
            .join('')}</div>`)
            .join('');
    }
    planoDia(d) {
        const st = this._app.getState();
        const diaSem = new Date(d + 'T12:00').getDay();
        const e = (st.semana || [])[diaSem] || { t: 'des' };
        if (e.t === 'f' && st.fichas && st.fichas[e.id]) {
            const f = st.fichas[e.id];
            return { ...e, n: 'Academia · ' + f.nome, ic: 'dumb', kcal: this.kcalDe(f.met, e.min) };
        }
        if (e.t === 'a' && st.atividades) {
            const a = st.atividades.find(x => x.id === e.id);
            if (a)
                return { ...e, n: a.nome, ic: a.ic || 'walk', kcal: this.kcalDe(a.met, e.min) };
        }
        return { t: 'des', n: 'Descanso', ic: 'rest', kcal: 0 };
    }
    kcalDe(met, min) {
        const peso = this._app._workout.getCurrentWeight();
        const m = min === null || min === undefined || min === '' ? 45 : Number(min);
        if (!Number.isFinite(m) || m <= 0)
            return 0;
        return Math.round(((Number(met) || 3.5) * peso * m) / 60);
    }
    treinoFeito(d) {
        return (this._app.getState().treinos || []).some(t => t.d === d);
    }
    goKey(p) {
        return p.t === 'des' ? '' : p.t + ':' + p.id;
    }
    renderPlano() {
        const tPlano = document.querySelector('#tPlano');
        if (!tPlano)
            return;
        const st = this._app.getState();
        const today = this._app._today;
        const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
        const hoje = new Date(today + 'T12:00');
        const seg = new Date(hoje);
        seg.setDate(hoje.getDate() - ((hoje.getDay() + 6) % 7));
        const dias = Array.from({ length: 7 }, (_, i) => {
            const x = new Date(seg);
            x.setDate(seg.getDate() + i);
            return x.toISOString().slice(0, 10);
        });
        const nome = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
        const P = dias.map(d => this.planoDia(d));
        const pt = this.planoDia(today);
        const okT = this.treinoFeito(today);
        const tTr = P.reduce((a, p) => a + p.kcal, 0);
        const tMin = P.reduce((a, p) => a + (p.min || 0), 0);
        const metabolic = this._app._workout.getMetabolicSummary();
        const dDieta = BmrTdeeCalculatorModel.calculateDailyDeficit(metabolic.weight, metabolic.height, metabolic.age, (st.perfil || {}).sexo === 'm', (st.perfil || {}).ativ || 1.2, metabolic.targetKcal) * 7;
        tPlano.innerHTML = `<div class="sec-h" style="margin-top:8px"><b>Sua semana</b><button type="button" class="link" data-act="semana">Editar semana</button></div>
  <div class="glass"><div class="week">${dias
            .map((d, i) => {
            const p = P[i];
            const f = this.treinoFeito(d);
            return `<div class="wd${d === today ? ' hoje' : ''}${p.t === 'des' ? ' des' : ''}${f ? ' ok' : ''}" title="${escapeHtml(p.n)}"><span>${nome[new Date(d + 'T12:00').getDay()]}</span><span class="ic t-fire">${this._app.getIcoSvg(f ? 'check' : p.ic)}</span><b class="num">${p.kcal ? nf(p.kcal) : '—'}</b></div>`;
        })
            .join('')}</div>
    <div class="foot">${this._app.ico(pt.ic, pt.t === 'des' ? 't-acc' : 't-fire')}<div class="t"><b>Hoje · ${escapeHtml(pt.n)}</b><small class="num">${pt.t === 'des' ? 'Recupere: sono e água em dia' : pt.min + ' min · ~' + nf(pt.kcal) + ' kcal'}</small></div>${okT ? '<span class="badge ok">Feito</span>' : pt.t === 'des' ? '' : `<button type="button" class="btn pri sm" style="width:auto;padding:0 16px" data-go="${escapeHtml(this.goKey(pt))}">Começar</button>`}</div>
    <div class="foot">${this._app.ico('calendar', 't-acc')}<div class="t"><b>Total da semana</b><small class="num">${nf(tMin)} min de treino</small></div><b class="num">~${nf(tTr)} kcal</b></div></div>
  <div class="sec-h"><b>Projeção semanal</b></div>
  <div class="glass pad"><div class="mini" style="margin-top:0"><div><small>Dieta</small><b class="num">−${nf(dDieta)}</b></div><div><small>Treinos</small><b class="num">−${nf(tTr)}</b></div><div><small>Perda</small><b class="num">~${nf((dDieta + tTr) / 7700, 2)} kg</b></div></div>
  <p class="note" style="margin:10px 2px 0">Em kcal por semana; 7.700 kcal ≈ 1 kg de gordura. Só com a dieta: ~${nf(dDieta / 7700, 2)} kg. Vale se você não comer de volta o gasto dos treinos.</p></div>`;
    }
    renderFichas() {
        const tFichas = document.querySelector('#tFichas');
        if (!tFichas)
            return;
        const st = this._app.getState();
        const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
        const fichas = Object.entries(st.fichas || {});
        const cargas = st.cargas || {};
        tFichas.innerHTML = `<div class="sec-h" style="margin-top:8px"><b>${fichas.length} ficha${fichas.length === 1 ? '' : 's'}</b><div style="display:flex;gap:10px;align-items:center"><button type="button" class="btn pri sm" style="width:auto;padding:0 12px" data-act="novaficha">+ Nova ficha</button><a class="link" href="#cadastros" data-cad="fic">Gerenciar</a></div></div>
  ${fichas
            .map(([k, F]) => `<details class="glass acc"><summary>${this._app.ico('dumb')}<div class="t"><b>${escapeHtml(F.nome)}</b><small class="num">${(F.ex || []).length} exercícios · ${Math.max(0, Number(F.min) || 0)} min · ~${nf(this.kcalDe(F.met, F.min))} kcal</small></div>${ico('chevron-down', 22, 'chev')}</summary>
    <div class="bd">${F.ex.map(e => `<div class="xr"><b style="font-weight:500">${escapeHtml(e.n)}</b><span class="num">${escapeHtml(e.sr)}</span>${cargas[e.n] ? `<small class="num">Última carga: ${nf(cargas[e.n], 1)} kg</small>` : ''}</div>`).join('')}
    <div style="padding:10px 14px 0;display:flex;gap:8px"><button type="button" class="btn pri sm flex1" data-go="f:${escapeHtml(k)}">Usar ficha hoje</button><button type="button" class="btn sec sm" style="width:auto;padding:0 14px" data-edf="${escapeHtml(k)}">Editar</button></div></div></details>`)
            .join('') || '<div class="glass empty">Nenhuma ficha. Toque em <b>+ Nova ficha</b> acima para criar a sua.</div>'}
  <p class="note">Carga: termine cada série com 2 repetições de folga e aumente quando ficar fácil. Descanse 60–90 s entre séries.</p>`;
    }
    renderTreinoEvo() {
        const tEvo = document.querySelector('#tEvo');
        if (!tEvo)
            return;
        const st = this._app.getState();
        const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
        const hcarga = st.hcarga || {};
        const nomes = Object.keys(hcarga)
            .filter(n => hcarga[n] && hcarga[n].length)
            .sort((a, b) => a.localeCompare(b, 'pt'));
        if (!this._evoEx || !nomes.includes(this._evoEx))
            this._evoEx = nomes[0] || '';
        const H = this._evoEx ? hcarga[this._evoEx] || [] : [];
        const ini = H[0];
        const ult = H[H.length - 1];
        const gan = ini && ult ? ult.kg - ini.kg : 0;
        tEvo.innerHTML = `<div class="f" style="margin-top:12px"><label for="evSel">Exercício</label><select id="evSel">${nomes.length ? nomes.map(n => `<option${n === this._evoEx ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('') : '<option value="">Nenhuma carga registrada ainda</option>'}</select></div>
  ${H.length
            ? `<div class="glass pad" style="margin-top:12px"><div class="mini" style="margin:0 0 14px"><div><small>Inicial</small><b class="num">${nf(ini.kg, 1)} kg</b></div><div><small>Atual</small><b class="num">${nf(ult.kg, 1)} kg</b></div><div><small>Evolução</small><b class="num" style="color:var(${gan >= 0 ? '--ok' : '--bad'})">${gan >= 0 ? '+' : ''}${nf(gan, 1)} kg</b></div></div><div class="evo"><svg id="evoSvg"></svg></div></div>
  <div class="sec-h"><b>Registros</b><span style="color:var(--soft);font-size:13px">${H.length} treinos</span></div>
  <div class="glass list">${[...H]
                .reverse()
                .slice(0, 8)
                .map((h, i, a) => {
                const p = a[i + 1];
                const df = p ? h.kg - p.kg : 0;
                return `<div class="it"><div class="t"><b class="num">${nf(h.kg, 1)} kg${h.pr ? ' <span class="tag ok" style="margin-left:6px">Recorde</span>' : ''}</b><small>${escapeHtml(FormatUtils.formatDateBr(h.d))}</small></div>${p && df ? `<span class="v num" style="color:var(${df > 0 ? '--ok' : '--bad'})">${df > 0 ? '+' : ''}${nf(df, 1)}</span>` : ''}</div>`;
            })
                .join('')}</div>`
            : '<div class="glass empty" style="margin-top:12px">Ao concluir um treino da ficha, anote a carga de cada exercício. A evolução aparece aqui.</div>'}`;
        const evSel = document.querySelector('#evSel');
        if (evSel) {
            evSel.onchange = () => {
                this._evoEx = evSel.value;
                this._persistWorkoutUi();
                this.renderTreinoEvo();
            };
        }
        if (H.length)
            setTimeout(() => this.drawEvo(), 50);
    }
    drawEvo() {
        const s = document.querySelector('#evoSvg');
        if (!s)
            return;
        const W = s.clientWidth || 320;
        const Hh = s.clientHeight || 190;
        const H = (this._app.getState().hcarga || {})[this._evoEx] || [];
        if (!H.length)
            return;
        const ks = H.map(h => h.kg);
        const lo = Math.floor(Math.min(...ks) * 0.9);
        const hi = Math.ceil(Math.max(...ks) * 1.08) || 1;
        const L = 34, R = 10, T = 14, B = 22, n = H.length;
        const X = i => (n === 1 ? (L + W - R) / 2 : L + (i / (n - 1)) * (W - L - R));
        const Y = k => T + ((hi - k) / (hi - lo || 1)) * (Hh - T - B);
        const pts = H.map((h, i) => [X(i), Y(h.kg)]);
        const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
        const ticks = [lo, Math.round((lo + hi) / 2), hi];
        s.innerHTML = `
      <defs>
        <linearGradient id="geSmart" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="var(--accent, #6FCF97)" stop-opacity=".35"/>
          <stop offset="1" stop-color="var(--accent, #6FCF97)" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line, rgba(255,255,255,0.08))"/><text x="${L - 6}" y="${Y(t) + 4}" text-anchor="end" fill="var(--faint, #888)" font-size="11">${t}</text>`).join('')}
      ${n > 1 ? `<path d="${line} L${pts[n - 1][0]} ${Hh - B} L${pts[0][0]} ${Hh - B} Z" fill="url(#geSmart)"/>` : ''}
      <path d="${line}" fill="none" stroke="var(--accent, #6FCF97)" stroke-width="2.5" stroke-linejoin="round"/>
      ${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--accent, #6FCF97)" stroke="#fff" stroke-width="1.5"/>`).join('')}
      <text x="${L}" y="${Hh - 4}" fill="var(--faint, #888)" font-size="11">${escapeHtml(FormatUtils.formatDateBr(H[0].d).slice(0, 5))}</text>
      ${n > 1 ? `<text x="${W - R}" y="${Hh - 4}" text-anchor="end" fill="var(--faint, #888)" font-size="11">${escapeHtml(FormatUtils.formatDateBr(H[n - 1].d).slice(0, 5))}</text>` : ''}
    `;
    }
    _persistWorkoutUi() {
        try {
            if (typeof sessionStorage === 'undefined')
                return;
            const cur = JSON.parse(sessionStorage.getItem('fit_smart_ui_v1') || '{}');
            sessionStorage.setItem('fit_smart_ui_v1', JSON.stringify({
                ...cur,
                evoEx: this._evoEx,
                mapV: this._mapV,
                mapSel: this._mapSel,
                mapF: this._mapF
            }));
        }
        catch (_) { }
    }
    toggleMapRegion(regionId) {
        this._mapSel = this._mapSel === regionId ? '' : regionId;
        this._persistWorkoutUi();
        this.renderMapa();
    }
    toggleMapPhoto(photoId) {
        this._mapPhoto = this._mapPhoto === photoId ? '' : photoId;
        this.renderMapa();
    }
    renderMapa() {
        const tMapa = document.querySelector('#tMapa');
        if (!tMapa)
            return;
        const B = BODY[this._mapV] || BODY.front;
        const sel = B.m.find(m => m.id === this._mapSel);
        if (!sel)
            this._mapSel = '';
        const st = this._app.getState();
        const exBy = n => (st.exercicios || []).find(x => x.nome === n);
        const fg = new Set(this._mapF && st.fichas && st.fichas[this._mapF] ? st.fichas[this._mapF].ex.map(e => (exBy(e.n) || {}).g).filter(Boolean) : []);
        const W = 361.156;
        const H = 541.867;
        let pill = '';
        if (sel) {
            const tw = sel.pt.length * 7.4 + 22;
            const x = Math.min(W - tw / 2 - 4, Math.max(tw / 2 + 4, sel.a[0]));
            const y = sel.a[1] - 30;
            pill = `<g class="pill"><rect x="${x - tw / 2}" y="${y - 13}" width="${tw}" height="24" rx="12"/><text x="${x}" y="${y + 4}">${escapeHtml(sel.pt)}</text></g>`;
        }
        const exs = sel ? (st.exercicios || []).filter(x => x.g === sel.g).sort((a, b) => a.nome.localeCompare(b.nome, 'pt')) : [];
        const side = this._mapV === 'back' ? 'posterior' : 'anterior';
        const photoSel = MUSCLE_CATALOG.find(m => m.id === this._mapPhoto && m.v === side);
        if (!photoSel)
            this._mapPhoto = '';
        const marked = MUSCLE_CATALOG.filter(m => m.v === side && fg.has(m.g)).map(m => m.id);
        tMapa.innerHTML = `<div class="two" style="margin-top:12px"><div class="f"><label>Vista</label><div class="segc" data-for="mapVLocal" role="group"><button type="button" data-v="front" aria-pressed="${this._mapV === 'front'}">Frente</button><button type="button" data-v="back" aria-pressed="${this._mapV === 'back'}">Costas</button></div></div>
  <div class="f"><label for="mF">Destacar ficha</label><select id="mF"><option value="">Nenhuma</option>${Object.entries(st.fichas || {}).map(([k, f]) => `<option value="${escapeHtml(k)}"${k === this._mapF ? ' selected' : ''}>${escapeHtml(f.nome)}</option>`).join('')}</select></div></div>
  <div class="f" style="margin-top:12px"><label for="mS">Músculo</label><select id="mS"><option value="">Selecione ou toque no desenho…</option>${B.m.map((m, i) => `<option value="${escapeHtml(m.id)}"${m.id === this._mapSel ? ' selected' : ''}>${i + 1}. ${escapeHtml(m.pt)}</option>`).join('')}</select></div>
  <div class="glass pad" style="margin-top:12px"><div class="body"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa muscular, vista ${this._mapV === 'front' ? 'frontal' : 'posterior'}">
    <image class="lt" href="${B.img.light}" width="${W}" height="${H}"/><image class="dk" href="${B.img.dark}" width="${W}" height="${H}"/>
    ${B.m.map(m => `<path data-bm="${escapeHtml(m.id)}" d="${m.d}" transform="translate(${m.t[0]} ${m.t[1]})" class="${m.id === this._mapSel ? 'on' : fg.has(m.g) ? 'fic' : ''}"><title>${escapeHtml(m.pt)}</title></path>`).join('')}
    ${B.m.map((m, i) => `<g class="mk${m.id === this._mapSel ? ' on' : ''}" data-bm="${escapeHtml(m.id)}"><circle cx="${m.a[0]}" cy="${m.a[1]}" r="10"/><text x="${m.a[0]}" y="${m.a[1] + 4}">${i + 1}</text></g>`).join('')}${pill}
  </svg></div>
  ${this._mapF && st.fichas[this._mapF] ? `<p class="note" style="text-align:center;margin-top:6px"><span style="color:var(--fire);font-weight:600">Laranja</span>: músculos trabalhados na ${escapeHtml(st.fichas[this._mapF].nome)}</p>` : ''}</div>
  <div class="sec-h"><b>Músculos · ${this._mapV === 'front' ? 'frente' : 'costas'}</b></div>
  <div class="glass leg">${B.m.map((m, i) => `<div class="${m.id === this._mapSel ? 'on' : ''}"><i>${i + 1}</i><span>${escapeHtml(m.pt)}<small>${escapeHtml(m.la)}</small></span></div>`).join('')}</div>
  ${sel ? `<div class="sec-h"><b>Exercícios · ${escapeHtml(sel.g)}</b><button type="button" class="link" data-newex="${escapeHtml(sel.g)}">+ Cadastrar</button></div><div class="glass list">${exs.length ? exs.map(x => `<div class="it"><div class="t"><b>${escapeHtml(x.nome)}</b><small>${escapeHtml(x.sr)}</small></div></div>`).join('') : '<div class="empty">Nenhum exercício cadastrado para este grupo.</div>'}</div>` : ''}
  <div class="sec-h"><b>Fotos dos músculos</b></div>
  ${photoSel ? `<div class="glass pad mapfig-sel" style="margin-bottom:12px"><div class="dhero dsm s-new">${MuscleFigureRenderer.renderMuscleImage(photoSel, { size: 'detail' })}</div><div><b>${escapeHtml(photoSel.n)}</b><small style="display:block;color:var(--soft)">${escapeHtml(photoSel.r)}</small><p style="font-size:12px;line-height:1.4;margin:6px 0 0">${escapeHtml(photoSel.d || '')}</p></div></div>` : ''}
  <div class="mlegbox" style="margin-bottom:12px">${MuscleFigureRenderer.renderLegend(MUSCLE_CATALOG, {}, { viewKey: this._mapV, selectedId: this._mapPhoto, markedIds: marked, attr: 'data-mp', showStatus: false })}</div>
  <p class="note">Toque num músculo do desenho para ver o nome e os exercícios. Ilustração: js-rich-body-highlighter (licença MIT).</p>`;
        const mF = document.querySelector('#mF');
        if (mF)
            mF.onchange = () => { this._mapF = mF.value; this._persistWorkoutUi(); this.renderMapa(); };
        const mS = document.querySelector('#mS');
        if (mS)
            mS.onchange = () => { this._mapSel = mS.value; this._persistWorkoutUi(); this.renderMapa(); };
        tMapa.querySelectorAll('.segc[data-for="mapVLocal"] button').forEach(btn => {
            btn.onclick = () => {
                this._mapV = btn.dataset.v;
                this._mapSel = '';
                this._mapPhoto = '';
                this._persistWorkoutUi();
                this.renderMapa();
            };
        });
    }
    handleStartWorkout(goKey) {
        if (!goKey)
            return;
        const [t, id] = goKey.split(':');
        const pt = this.planoDia(this._app._today);
        const min = pt.t === t && pt.id === id ? pt.min : 0;
        if (t === 'f')
            this.sheetFicha(id, min);
        else
            this._app.showAddWorkoutSheet(id, min);
    }
    sheetSemana() {
        const st = this._app.getState();
        const nome = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
        const ord = [1, 2, 3, 4, 5, 6, 0];
        const sem = st.semana || [];
        const optsPlano = e => {
            const v = e.t === 'des' ? 'des' : e.t + ':' + e.id;
            return `
        <option value="des"${v === 'des' ? ' selected' : ''}>Descanso</option>
        <optgroup label="Fichas de musculação">
          ${Object.entries(st.fichas || {}).map(([k, f]) => `<option value="f:${escapeHtml(k)}"${v === 'f:' + k ? ' selected' : ''}>${escapeHtml(f.nome)}</option>`).join('')}
        </optgroup>
        <optgroup label="Atividades físicas">
          ${(st.atividades || []).map(a => `<option value="a:${escapeHtml(a.id)}"${v === 'a:' + a.id ? ' selected' : ''}>${escapeHtml(a.nome)}</option>`).join('')}
        </optgroup>
      `;
        };
        const nfm = (n, d = 0) => FormatUtils.formatNumber(n, d);
        this._app._sheet.open(`<h3 id="shT">Plano da semana</h3><form class="form" id="frmSemana">${ord
            .map(g => {
            const e = sem[g] || { t: 'des' };
            return `<div class="exr" style="grid-template-columns:minmax(0,1fr) 84px"><div class="f"><label for="sd${g}">${nome[g]}</label><select id="sd${g}">${optsPlano(e)}</select></div><div class="f"><label for="sm${g}">Min</label><input id="sm${g}" type="number" inputmode="numeric" min="5" max="300" value="${e.min || (e.t === 'a' ? 30 : 50)}"></div><small class="num" id="sk${g}" style="grid-column:1/-1;color:var(--soft);margin:-4px 2px 0"></small></div>`;
        })
            .join('')}
      <div class="glass pad" style="display:flex;justify-content:space-between;align-items:baseline"><span style="color:var(--soft)">Total da semana</span><b class="num" style="font-size:20px" id="sTot">0 kcal</b></div><button class="btn pri">Salvar plano</button></form>`);
        const read = g => {
            const v = document.querySelector('#sd' + g).value;
            const min = parseInt(document.querySelector('#sm' + g).value, 10) || 0;
            if (v === 'des')
                return { t: 'des' };
            const [tp, id] = v.split(':');
            return { t: tp, id, min };
        };
        const kc = e => {
            const fichas = st.fichas || {};
            const ats = st.atividades || [];
            if (e.t === 'f' && fichas[e.id])
                return this.kcalDe(fichas[e.id].met, e.min);
            const a = e.t === 'a' ? ats.find(x => x.id === e.id) : null;
            return a ? this.kcalDe(a.met, e.min) : 0;
        };
        const frm = document.querySelector('#frmSemana');
        const up = () => {
            let tot = 0;
            ord.forEach(g => {
                const e = read(g);
                const k = kc(e);
                tot += k;
                document.querySelector('#sm' + g).disabled = e.t === 'des';
                document.querySelector('#sk' + g).textContent = e.t === 'des' ? 'Descanso' : '~' + nfm(k) + ' kcal';
            });
            document.querySelector('#sTot').textContent = '~' + nfm(tot) + ' kcal';
        };
        frm.oninput = up;
        frm.onchange = up;
        up();
        frm.onsubmit = e => {
            e.preventDefault();
            const novaSem = [0, 1, 2, 3, 4, 5, 6].map(read);
            if (!this._app.commit(d => { d.semana = novaSem; }).ok)
                return;
            this._app._sheet.close();
            this._app.renderAll();
            this._app._toast.show('Plano salvo');
        };
    }
    sheetFicha(k, minP) {
        const st = this._app.getState();
        const F = (st.fichas || {})[k];
        if (!F)
            return;
        const fmtT = v => Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0');
        const rest = st.rest || 90;
        const INT = [[3.5, 'Leve'], [5, 'Moderada'], [6, 'Intensa']];
        const met = INT.some(x => x[0] === Number(F.met)) ? Number(F.met) : 3.5;
        // Mantém tela acesa durante o treino ativo na academia e libera ao fechar a folha
        sharedWakeLock.acquire('smart-workout-sheet');
        ResilientAudioHaptics.unlock();
        this._app._sheet.open(`<h3 id="shT">${escapeHtml(F.nome)}</h3><div class="rest glass" id="restBox">${ico('timer', 22)}<div class="t"><small>Descanso</small><b class="num" id="rTVal">${fmtT(rest)}</b></div><select id="rSelTime" aria-label="Tempo de descanso">${[45, 60, 90, 120, 180].map(v => `<option value="${v}"${v === rest ? ' selected' : ''}>${fmtT(v)}</option>`).join('')}</select><button type="button" class="btn pri sm" id="rGoTimer">Iniciar</button></div><p class="note" style="margin:-4px 2px 10px">Marque o exercício ao terminar cada série; o descanso começa sozinho (tela mantida acesa).</p><div id="xExList">${F.ex
            .map((e, i) => `<div class="ex"><button type="button" class="ck" data-ck="${i}" aria-pressed="false" aria-label="Concluir ${escapeHtml(e.n)}">${ico('check', 22)}</button><div><b>${escapeHtml(e.n)}</b><small>${escapeHtml(e.sr)}</small></div><input inputmode="decimal" placeholder="kg" aria-label="Carga em kg de ${escapeHtml(e.n)}" data-i="${i}" value="${escapeHtml((st.cargas && st.cargas[e.n]) ?? '')}"></div>`)
            .join('')}</div>
      <form class="form" id="frmFinishFicha" style="margin-top:14px"><div class="f"><label for="xMinFicha">Duração (min)</label><input id="xMinFicha" type="number" inputmode="numeric" min="1" value="${minP || F.min || 50}"></div><div class="f"><label>Intensidade</label><div class="segc" data-for="xInt" role="group">${INT.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === met}">${l}</button>`).join('')}</div><input type="hidden" id="xInt" value="${met}"></div><div class="glass pad" style="text-align:center"><small style="color:var(--soft)">Gasto estimado</small><div style="font:300 30px var(--font)" class="num" id="xEstFicha">0 kcal</div></div><div class="err" id="xErr" role="alert"></div><button class="btn pri">Concluir treino</button></form>`, () => {
            this.stopRestTimer();
            sharedWakeLock.release('smart-workout-sheet');
        });
        const minInput = document.querySelector('#xMinFicha');
        const estEl = document.querySelector('#xEstFicha');
        const intens = () => Number(document.querySelector('#xInt').value) || met;
        const kcalAtual = () => this.kcalDe(intens(), parseInt(minInput.value, 10) || 0);
        const updateEst = () => {
            estEl.textContent = FormatUtils.formatNumber(kcalAtual()) + ' kcal';
        };
        minInput.oninput = updateEst;
        document.querySelector('#xInt').onchange = updateEst;
        updateEst();
        const rSel = document.querySelector('#rSelTime');
        if (rSel) {
            rSel.onchange = () => {
                this._app.commit(d => { d.rest = Number(rSel.value); });
                if (!this._restTimer.isRunning)
                    document.querySelector('#rTVal').textContent = fmtT(Number(rSel.value));
            };
        }
        document.querySelectorAll('.ck[data-ck]').forEach(btn => {
            btn.onclick = () => {
                const on = btn.getAttribute('aria-pressed') !== 'true';
                btn.setAttribute('aria-pressed', String(on));
                const row = btn.closest('.ex');
                if (row)
                    row.classList.toggle('done', on);
                const idx = Number(btn.dataset.ck);
                const exName = (F.ex[idx] && F.ex[idx].n) || 'exercício';
                btn.setAttribute('aria-label', `${on ? 'Desmarcar' : 'Concluir'} ${exName}`);
                if (on)
                    this.startRestTimer();
                else
                    this.stopRestTimer();
            };
        });
        const rGoBtn = document.querySelector('#rGoTimer');
        if (rGoBtn) {
            rGoBtn.onclick = () => {
                if (this._restTimer.isRunning)
                    this.stopRestTimer();
                else
                    this.startRestTimer();
            };
        }
        const frm = document.querySelector('#frmFinishFicha');
        if (frm) {
            frm.onsubmit = e => {
                e.preventDefault();
                const cur = this._app.getState();
                const min = parseInt(document.querySelector('#xMinFicha').value, 10);
                const doneIdx = new Set([...document.querySelectorAll('#xExList .ck[aria-pressed="true"]')].map(b => Number(b.dataset.ck)));
                const doneCount = doneIdx.size;
                const loads = [...document.querySelectorAll('#xExList input[data-i]')]
                    .filter(inp => doneCount === 0 || doneIdx.has(Number(inp.dataset.i)))
                    .map(inp => ({ index: Number(inp.dataset.i), raw: inp.value }));
                const res = WorkoutSessionModel.record({
                    ficha: F,
                    loads,
                    doneCount,
                    min,
                    kcal: kcalAtual(),
                    today: this._app._today,
                    id: FormatUtils.generateUid(),
                    cargas: cur.cargas,
                    hcarga: cur.hcarga
                });
                if (!res.ok) {
                    this._app._toast.show(res.error);
                    return;
                }
                const saved = this._app.commit(d => {
                    d.cargas = res.cargas;
                    d.hcarga = res.hcarga;
                    d.treinos = d.treinos || [];
                    d.treinos.push(res.treino);
                });
                if (!saved.ok)
                    return;
                const prs = res.prs;
                this.stopRestTimer();
                sharedWakeLock.release('smart-workout-sheet');
                this._app._sheet.close();
                this._app.renderAll();
                if (prs.length) {
                    this._app._sheet.open(`
            <div style="text-align:center;padding:10px 0">
              <h3 style="margin:8px 0;color:var(--accent)">Novo Recorde Pessoal!</h3>
              <p style="font-size:14px;color:var(--soft)">Parabéns pela dedicação! Você superou sua melhor carga:</p>
              <div class="glass list" style="margin:14px 0">
                ${prs
                        .map(p => `
                  <div class="it" style="display:flex;justify-content:space-between;padding:10px 14px">
                    <b>${escapeHtml(p.nome)}</b>
                    <span class="num" style="color:var(--accent)"><b>${FormatUtils.formatNumber(p.kg, 1)} kg</b> (+${FormatUtils.formatNumber(p.diff, 1)} kg)</span>
                  </div>
                `)
                        .join('')}
              </div>
              <button class="btn pri" id="bOkPr">Continuar</button>
            </div>
          `);
                    const bOkPr = document.querySelector('#bOkPr');
                    if (bOkPr)
                        bOkPr.onclick = () => this._app._sheet.close();
                }
                else {
                    this._app._toast.show('Treino concluído e registrado no histórico.');
                }
            };
        }
    }
    _fmtRest(v) {
        return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0');
    }
    startRestTimer() {
        const rSel = document.querySelector('#rSelTime');
        const segs = parseInt(rSel ? rSel.value : 90, 10) || 90;
        const rGo = document.querySelector('#rGoTimer');
        if (rGo)
            rGo.textContent = 'Parar';
        const box = document.querySelector('#restBox');
        if (box) {
            box.classList.add('run');
            box.classList.remove('done');
        }
        this._restTimer.start(segs);
    }
    _onTimerTick({ formatted }) {
        const el = document.querySelector('#rTVal');
        if (!el) {
            this._restTimer.stop({ silent: true });
            return;
        }
        el.textContent = formatted;
    }
    _onTimerComplete() {
        const rGo = document.querySelector('#rGoTimer');
        if (rGo)
            rGo.textContent = 'Iniciar';
        const box = document.querySelector('#restBox');
        if (box) {
            box.classList.remove('run');
            box.classList.add('done');
        }
        WebAudioAdapter.beep();
        const el = document.querySelector('#rTVal');
        if (el)
            el.textContent = 'Bora!';
        setTimeout(() => {
            const b2 = document.querySelector('#restBox');
            const t2 = document.querySelector('#rTVal');
            const sel = document.querySelector('#rSelTime');
            if (b2)
                b2.classList.remove('done');
            if (t2 && sel)
                t2.textContent = this._fmtRest(parseInt(sel.value, 10) || 90);
        }, 4000);
    }
    stopRestTimer() {
        this._restTimer.stop({ silent: true });
        const rGo = document.querySelector('#rGoTimer');
        if (rGo)
            rGo.textContent = 'Iniciar';
        const box = document.querySelector('#restBox');
        if (box)
            box.classList.remove('run');
        const el = document.querySelector('#rTVal');
        const sel = document.querySelector('#rSelTime');
        if (el && sel && el.textContent !== 'Bora!')
            el.textContent = this._fmtRest(parseInt(sel.value, 10) || 90);
    }
    sheetEditFicha(k) {
        const st = this._app.getState();
        const isNew = !k;
        const F = isNew ? { nome: 'Nova Ficha', min: 50, met: 3.5, ex: [{ n: 'Supino reto', sr: '3 × 12' }] } : structuredClone(st.fichas[k]);
        if (!F)
            return;
        this._app._sheet.open(`
      <h3 id="shT">${isNew ? 'Criar Nova Ficha' : 'Editar Ficha'}</h3>
      <form class="form" id="frmEditFicha">
        <div class="f">
          <label for="fNomeFicha">Nome da ficha</label>
          <input id="fNomeFicha" value="${escapeHtml(F.nome)}" required>
        </div>
        <div class="two">
          <div class="f">
            <label for="fMinFicha">Duração padrão (min)</label>
            <input id="fMinFicha" type="number" min="10" max="180" value="${Math.max(10, Math.min(180, Number(F.min) || 50))}" required>
          </div>
          <div class="f">
            <label for="fMetFicha">Intensidade</label>
            <select id="fMetFicha">
              <option value="3" ${F.met === 3 ? 'selected' : ''}>Leve · 3,0 MET</option>
              <option value="3.5" ${F.met === 3.5 ? 'selected' : ''}>Moderada · 3,5 MET</option>
              <option value="5" ${F.met === 5 ? 'selected' : ''}>Intensa · 5,0 MET</option>
              <option value="6" ${F.met === 6 ? 'selected' : ''}>Vigorosa · 6,0 MET</option>
            </select>
          </div>
        </div>
        <div class="sec-h" style="margin:6px 0 0"><b>Exercícios da Ficha</b></div>
        <div id="fichaExList" style="display:flex;flex-direction:column;gap:8px">
          ${F.ex
            .map((e, idx) => `
            <div class="ex-row glass">
              <input type="text" class="ex-n" value="${escapeHtml(e.n)}" placeholder="Nome do exercício" aria-label="Nome do exercício" required>
              <input type="text" class="ex-sr" value="${escapeHtml(e.sr)}" placeholder="3 × 12" aria-label="Séries e repetições">
              <button type="button" class="btn rm-ex" data-rm="${idx}" aria-label="Remover exercício">${ico('x', 18)}</button>
            </div>
          `)
            .join('')}
        </div>
        <button type="button" class="btn sec block" id="bAddExToFicha">${ico('plus', 18)} Adicionar Exercício</button>
        <div class="sheet-actions">
          <button class="btn pri flex1">Salvar Ficha</button>
          ${!isNew ? `<button type="button" class="btn dng auto" id="bDelFicha">Excluir</button>` : ''}
        </div>
      </form>
    `);
        const listEl = document.querySelector('#fichaExList');
        const addBtn = document.querySelector('#bAddExToFicha');
        if (addBtn && listEl) {
            addBtn.onclick = () => {
                const div = document.createElement('div');
                div.className = 'ex-row glass';
                div.innerHTML = `
          <input type="text" class="ex-n" placeholder="Nome do exercício" aria-label="Nome do exercício" required>
          <input type="text" class="ex-sr" value="3 × 12" placeholder="3 × 12" aria-label="Séries e repetições">
          <button type="button" class="btn rm-ex" aria-label="Remover exercício">${ico('x', 18)}</button>
        `;
                listEl.appendChild(div);
                div.querySelector('.rm-ex').onclick = () => div.remove();
                div.querySelector('.ex-n').focus();
            };
        }
        document.querySelectorAll('.rm-ex').forEach(btn => {
            btn.onclick = () => btn.closest('.ex-row').remove();
        });
        const delBtn = document.querySelector('#bDelFicha');
        if (delBtn) {
            delBtn.onclick = () => {
                const res = this._app.commit(d => {
                    if (d.fichas)
                        delete d.fichas[k];
                    if (Array.isArray(d.semana)) {
                        d.semana = d.semana.map(dia => (dia && dia.t === 'f' && dia.id === k ? { t: 'des' } : dia));
                    }
                });
                if (!res.ok)
                    return;
                this._app._sheet.close();
                this._app.renderAll();
                this._app._toast.show('Ficha excluída.');
            };
        }
        const frm = document.querySelector('#frmEditFicha');
        if (frm) {
            frm.onsubmit = e => {
                e.preventDefault();
                const nome = document.querySelector('#fNomeFicha').value.trim();
                const min = parseInt(document.querySelector('#fMinFicha').value, 10) || 50;
                const met = parseFloat(document.querySelector('#fMetFicha').value) || 3.5;
                const exs = [];
                document.querySelectorAll('.ex-row').forEach(row => {
                    const n = row.querySelector('.ex-n').value.trim();
                    const sr = row.querySelector('.ex-sr').value.trim() || '3 × 12';
                    if (n)
                        exs.push({ n, sr });
                });
                if (!exs.length) {
                    this._app._toast.show('Adicione ao menos um exercício na ficha.');
                    return;
                }
                const r = this._app.commit(d => {
                    d.fichas = d.fichas || {};
                    let id = isNew ? FormatUtils.generateUid() : k;
                    while (isNew && d.fichas[id])
                        id = FormatUtils.generateUid();
                    d.fichas[id] = { nome, min, met, ex: exs };
                });
                if (!r.ok)
                    return;
                this._app._sheet.close();
                this._app.renderAll();
                this._app._toast.show('Ficha salva com sucesso.');
            };
        }
    }
}
