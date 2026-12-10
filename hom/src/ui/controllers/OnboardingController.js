// @ts-nocheck
import { FormatUtils } from '../../domain/utils/FormatUtils.js';
import { OnboardingModel } from '../../domain/models/OnboardingModel.js';
import { BiometricsAdapter } from '../../infrastructure/security/BiometricsAdapter.js';
import { PinPad } from '../components/PinPad.js';
import { ico } from '../assets/IconNames.js';
import { APPIC } from '../assets/AppIcon.js';
/**
 * Controller de UI do cadastro inicial (primeiro acesso), 5 passos como no bkp:
 *   0 boas-vindas · 1 sobre você · 2 objetivo · 3 plano + aceite · 4 PIN opcional + biometria
 * Toda regra (idade, IMC, validações) vive em OnboardingModel; aqui só há tela e fluxo.
 * O PIN usa o mecanismo que já existe no app (PinPad + BiometricsAdapter.hashPin): nada de
 * criptografia nova e o PIN nunca é guardado em claro, só o hash.
 */
export class OnboardingController {
    /**
     * @param {object} deps
     * @param {()=>object} deps.getState
     * @param {(fn:(draft:object)=>any)=>{ok:boolean}} deps.commit  gravação transacional
     * @param {string} deps.today
     * @param {{show:Function}} deps.toast
     * @param {()=>void} deps.onShowPolicy
     * @param {()=>void} deps.onDone
     */
    constructor({ getState, commit, today, toast, onShowPolicy, onDone }) {
        this._getState = getState;
        this._commit = commit;
        this._today = today;
        this._toast = toast;
        this._showPolicy = onShowPolicy;
        this._onDone = onDone;
        this._step = 0;
        this._total = 5;
        this._draft = { nome: '', sexo: 'm', nasc: '', alt: '', peso: '', meta: '', ritmo: '0.5', ativ: '1.2' };
        this._pin = null; // { hash, len } depois que o usuário cria o PIN
        this._bio = null;
    }
    start() {
        this._root = document.querySelector('#onb');
        this._inner = document.querySelector('#onbIn');
        if (!this._root || !this._inner)
            return;
        document.body.classList.add('onb-open'); // folhas e avisos precisam ficar acima do cadastro
        this._render();
    }
    // ---------- helpers de marcação ----------
    _esc(v) {
        return FormatUtils.escapeHtml(v);
    }
    _steps() {
        return `<div class="steps">${Array.from({ length: this._total }, (_, i) => `<i class="${i <= this._step ? 'on' : ''}"></i>`).join('')}</div>`;
    }
    _field(id, label, type = 'text', extra = '') {
        return `<div class="f"><label for="${id}">${label}</label><input id="${id}" type="${type}" ${extra}></div>`;
    }
    _options(current, list) {
        return list.map(([k, l]) => `<option value="${k}"${String(current) === k ? ' selected' : ''}>${l}</option>`).join('');
    }
    _nav(next, back = true) {
        return `<div class="err" id="obErr" role="alert"></div><div class="navb">${back ? '<button type="button" class="btn sec" id="obBk">Voltar</button>' : '<span></span>'}<button class="btn pri">${next}</button></div>`;
    }
    _show(html) {
        this._inner.innerHTML = `<div class="onb">${html}</div>`;
        this._root.hidden = false;
    }
    // ---------- passos ----------
    _render() {
        if (this._step === 4)
            return this._renderPin();
        const d = this._draft;
        const st = this._steps();
        let html = '';
        if (this._step === 0) {
            html = `<img class="appic" src="${APPIC}" alt="Fit Systekna"><h1>Bem-vindo ao Fit Systekna</h1>
        <p class="lead">Peso, dieta, treinos e saúde num só lugar. Seus dados ficam só neste aparelho.</p>${st}
        <form class="form" id="obF"><button class="btn pri">Começar</button>
        <button type="button" class="link" id="obPv" style="justify-self:center">Ler a política de privacidade</button></form>`;
        }
        else if (this._step === 1) {
            html = `<h1>Sobre você</h1><p class="lead">Usamos estes dados para calcular seu gasto de calorias.</p>${st}
        <form class="glass pad form" id="obF">
          ${this._field('oN', 'Como quer ser chamado', 'text', `value="${this._esc(d.nome)}" autocomplete="given-name" maxlength="60"`)}
          <div class="f"><label>Sexo</label><div class="segc" data-for="oS" role="group">
            <button type="button" data-v="m" aria-pressed="${d.sexo !== 'f'}">Masculino</button>
            <button type="button" data-v="f" aria-pressed="${d.sexo === 'f'}">Feminino</button></div>
            <input type="hidden" id="oS" value="${d.sexo === 'f' ? 'f' : 'm'}"></div>
          <div class="two">
            ${this._field('oD', 'Nascimento', 'date', `value="${this._esc(d.nasc)}" max="${this._today}"`)}
            ${this._field('oA', 'Altura (cm)', 'number', `inputmode="decimal" step="0.5" min="120" max="230" value="${this._esc(d.alt)}" placeholder="175"`)}
          </div>
          ${this._nav('Continuar')}
        </form>`;
        }
        else if (this._step === 2) {
            html = `<h1>Seu objetivo</h1><p class="lead">Você pode mudar tudo depois em Configurações.</p>${st}
        <form class="glass pad form" id="obF">
          <div class="two">
            ${this._field('oP', 'Peso atual (kg)', 'number', `inputmode="decimal" step="0.1" value="${this._esc(d.peso)}"`)}
            ${this._field('oM', 'Peso meta (kg)', 'number', `inputmode="decimal" step="0.1" value="${this._esc(d.meta)}"`)}
          </div>
          <div class="f"><label for="oR">Ritmo de emagrecimento</label><select id="oR">${this._options(d.ritmo, [['0.25', '0,25 kg por semana (leve)'], ['0.5', '0,5 kg por semana (recomendado)'], ['0.75', '0,75 kg por semana'], ['1', '1 kg por semana (intenso)']])}</select></div>
          <div class="f"><label for="oT">Nível de atividade</label><select id="oT">${this._options(d.ativ, [['1.2', 'Sedentário (trabalho sentado)'], ['1.375', 'Pouco ativo (1–3x/semana)'], ['1.55', 'Ativo (4–5x/semana)'], ['1.725', 'Muito ativo (diário)']])}</select></div>
          ${this._nav('Continuar')}
        </form>`;
        }
        else if (this._step === 3) {
            const plan = OnboardingModel.plan(d, this._today);
            const eta = plan.eta ? plan.eta.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '') : '—';
            html = `<h1>Seu plano</h1><p class="lead">Estimativas para começar. O app ajusta conforme você registra o peso.</p>${st}
        <form class="glass pad form" id="obF">
          <div class="mini" style="margin:0">
            <div><small>Gasto diário</small><b class="num">${FormatUtils.formatNumber(plan.tdee)}</b></div>
            <div><small>Meta de kcal</small><b class="num">${FormatUtils.formatNumber(plan.targetKcal)}</b></div>
            <div><small>Meta prevista</small><b class="num">${this._esc(eta)}</b></div>
          </div>
          <label class="ck2"><input type="checkbox" id="oOk"><span>Li e aceito a <button type="button" class="link" id="obPv" style="padding:0">política de privacidade</button>. Entendo que o app não substitui orientação médica.</span></label>
          ${this._nav('Continuar')}
        </form>`;
        }
        this._show(html);
        this._bind();
    }
    _bind() {
        const pv = document.querySelector('#obPv');
        if (pv)
            pv.onclick = () => this._showPolicy();
        const bk = document.querySelector('#obBk');
        if (bk)
            bk.onclick = () => { this._step--; this._render(); };
        const form = document.querySelector('#obF');
        if (form)
            form.onsubmit = e => { e.preventDefault(); this._submitStep(); };
    }
    _submitStep() {
        const d = this._draft;
        const val = id => document.querySelector(id).value;
        const fail = msg => { const el = document.querySelector('#obErr'); if (el)
            el.textContent = msg; };
        if (this._step === 1) {
            d.nome = val('#oN').trim();
            d.sexo = val('#oS') === 'f' ? 'f' : 'm';
            d.nasc = val('#oD');
            d.alt = String(val('#oA')).replace(',', '.');
            const r = OnboardingModel.validateAbout(d, this._today);
            if (!r.ok)
                return fail(r.error);
        }
        else if (this._step === 2) {
            d.peso = String(val('#oP')).replace(',', '.');
            d.meta = String(val('#oM')).replace(',', '.');
            d.ritmo = val('#oR');
            d.ativ = val('#oT');
            const r = OnboardingModel.validateGoal(d);
            if (!r.ok)
                return fail(r.error);
        }
        else if (this._step === 3) {
            if (!document.querySelector('#oOk').checked)
                return fail('Para continuar, aceite a política de privacidade.');
        }
        this._step++;
        this._render();
    }
    // ---------- passo 5: PIN opcional e biometria ----------
    _renderPin() {
        this._inner.innerHTML = `<div class="onb">${this._steps()}<div class="glass pad" id="obPin"></div></div>`;
        this._root.hidden = false;
        const box = document.querySelector('#obPin');
        PinPad.renderCreationFlow(box, {
            title: 'Crie seu PIN',
            sub: 'Ele protege seus dados de saúde e será pedido ao abrir o app. Opcional.',
            foot: '<button type="button" class="link" id="obSkipPin" style="margin-top:10px">Pular, usar sem PIN</button>',
            bindFoot: el => {
                const skip = el.querySelector('#obSkipPin');
                if (skip)
                    skip.onclick = () => { PinPad.clearActive(); this._pin = null; this._finish(); };
            },
            onDone: async (pin) => {
                this._pin = { hash: await BiometricsAdapter.createPinRecord(pin), len: pin.length };
                PinPad.clearActive();
                if (await BiometricsAdapter.isAvailable())
                    this._renderBioOffer();
                else
                    this._finish();
            }
        });
        const back = document.createElement('button');
        back.type = 'button';
        back.className = 'link';
        back.textContent = 'Voltar';
        back.style.cssText = 'display:block;margin:6px auto 0';
        back.onclick = () => { PinPad.clearActive(); this._step = 3; this._render(); };
        document.querySelector('#obPin').appendChild(back);
    }
    _renderBioOffer() {
        const box = document.querySelector('#obPin');
        box.innerHTML = `<div class="pp"><div class="bioic">${ico('fingerprint', 22)}</div>
      <h3 class="pp-t">Usar biometria?</h3>
      <p class="pp-s">Desbloqueie o app com a digital ou o rosto, sem digitar o PIN. O PIN continua valendo.</p>
      <div class="pp-e" role="alert"></div>
      <button type="button" class="btn pri" id="bioYes">Ativar biometria</button>
      <button type="button" class="btn sec" id="bioNo">Agora não</button></div>`;
        document.querySelector('#bioNo').onclick = () => this._finish();
        document.querySelector('#bioYes').onclick = async () => {
            try {
                this._bio = await BiometricsAdapter.registerCredential();
                this._finish();
            }
            catch (e) {
                const err = box.querySelector('.pp-e');
                if (err)
                    err.textContent = 'Não foi possível ativar agora. Você pode tentar depois em Configurações.';
            }
        };
    }
    // ---------- conclusão ----------
    _finish() {
        const r = this._commit(d => OnboardingModel.apply(d, this._draft, {
            todayIso: this._today,
            pinHash: this._pin ? this._pin.hash : null,
            pinLen: this._pin ? this._pin.len : null,
            bio: this._pin ? this._bio : null
        }));
        if (!r.ok) {
            // Gravação recusada: nada foi salvo; deixa tentar de novo sem refazer os passos.
            this._inner.innerHTML = `<div class="onb"><h1>Não foi possível salvar</h1>
        <p class="lead">Verifique o espaço livre do aparelho e tente de novo. Seus dados digitados continuam aqui.</p>
        <button type="button" class="btn pri" id="obRetry">Tentar de novo</button></div>`;
            document.querySelector('#obRetry').onclick = () => this._finish();
            return;
        }
        this._root.hidden = true;
        this._inner.innerHTML = '';
        document.body.classList.remove('onb-open');
        this._toast.show('Tudo pronto! Bom começo.');
        this._onDone();
    }
}
