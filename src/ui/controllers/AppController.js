import { FormatUtils } from '../../domain/utils/FormatUtils.js';
import { BmrTdeeCalculatorModel } from '../../domain/models/BmrTdeeCalculatorModel.js';
import { HydrationModel } from '../../domain/models/HydrationModel.js';
import { MUSCLE_CATALOG } from '../../domain/catalogs/MuscleCatalog.js';
import { MuscleFigureRenderer } from '../components/MuscleFigureRenderer.js';
import { GRUPOS, EXS, CARD } from '../../domain/catalogs/WorkoutCatalog.js';
import { BiometricsAdapter } from '../../infrastructure/security/BiometricsAdapter.js';
import { WebAudioAdapter } from '../../infrastructure/audio/WebAudioAdapter.js';
import { PinPad } from '../components/PinPad.js';
import { APPIC } from '../assets/AppIcon.js';
import { SecurityRecoveryService } from '../../infrastructure/security/SecurityRecoveryService.js';

/**
 * Controller Central da Interface de Fit Smart (MVC / Hexagonal Presentation Layer)
 * Coordena navegação, renderização reativa, abas de configuração, onboarding e segurança
 */
export class AppController {
  constructor({ storageAdapter, healthService, workoutDietService, bottomSheet, toast }) {
    this._storage = storageAdapter;
    this._health = healthService;
    this._workout = workoutDietService;
    this._sheet = bottomSheet;
    this._toast = toast;

    this._state = this._storage.loadState();
    this._today = FormatUtils.getTodayIso();
    this._views = ['inicio', 'peso', 'diario', 'treino', 'config', 'cadastros'];
    this._mapV = 'front';
    this._mapSel = '';
    this._mapF = '';
    this._restInterval = null;
    this._restEnd = 0;
    this._activeDia = this._today;
    this._activeCfgTab = 'perfil';
    this._evoEx = '';
  }

  init() {
    this._bindGlobalEvents();
    this.setThemeMode(this._state.mode || 'auto');
    this.renderAll();
    this.handleRoute();

    if (!this._state.onb) {
      this.startOnboarding();
    } else {
      this.checkAppLock();
    }
  }

  getState() {
    return this._state;
  }

  save() {
    this._storage.saveState(this._state);
  }

  renderAll() {
    this.renderInicio();
    this.renderBars();
    this.renderPeso();
    this.renderDiario();
    this.renderTreino();
    this.renderPlano();
    this.renderFichas();
    this.renderTreinoEvo();
    this.renderPerfil();
    this.renderCard();
    this.renderCad();
    this.renderMapa();
  }

  _bindGlobalEvents() {
    // 1. Rota por Hash
    window.addEventListener('hashchange', () => this.handleRoute());

    // 2. Navegação Inferior
    document.querySelectorAll('nav a[data-v]').forEach(a => {
      a.addEventListener('click', e => {
        const v = a.dataset.v;
        if (v) window.location.hash = v;
      });
    });

    // 3. Delegação Global de Cliques
    document.addEventListener('click', e => {
      // Alternância de Sub-abas e Segmented Controls
      const sb = e.target.closest('.segc button[data-v], .tabs button[data-v]');
      if (sb && !sb.dataset.cfgSmart) {
        const group = sb.parentElement;
        const forId = group.dataset.for;
        const hiddenInput = forId ? document.getElementById(forId) : null;
        if (hiddenInput && hiddenInput.value !== sb.dataset.v) {
          hiddenInput.value = sb.dataset.v;
          group.querySelectorAll('button[data-v]').forEach(b => {
            const isMatch = b === sb;
            b.setAttribute('aria-pressed', isMatch);
            b.classList.toggle('on', isMatch);
          });
          hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
        }

        // Sub-abas de Diário
        if (forId === 'dSeg') {
          const sub = sb.dataset.v;
          const dDia = document.querySelector('#dDia');
          const dCard = document.querySelector('#dCard');
          if (dDia) dDia.hidden = (sub !== 'dia');
          if (dCard) dCard.hidden = (sub !== 'card');
        }
        // Sub-abas de Treino
        else if (forId === 'tSeg') {
          const sub = sb.dataset.v;
          ['plano', 'fichas', 'evo', 'mapa', 'hist'].forEach(k => {
            const div = document.querySelector('#t' + k.charAt(0).toUpperCase() + k.slice(1));
            if (div) div.hidden = (k !== sub);
          });
          if (sub === 'plano') this.renderPlano();
          else if (sub === 'fichas') this.renderFichas();
          else if (sub === 'evo') this.renderTreinoEvo();
          else if (sub === 'mapa') this.renderMapa();
          else if (sub === 'hist') this.renderTreino();
        }
        // Sub-abas de Cadastros
        else if (forId === 'cSeg') {
          this.renderCadastrosSubtab(sb.dataset.v);
        }
        // Período de Gráfico de Peso
        else if (forId === 'range') {
          this.drawWeightChart();
        }
        return;
      }

      // Botão Rápido de Água (+1 copo)
      if (e.target.closest('#qWater')) {
        this.addWaterCup();
        return;
      }

      // Copos Interativos no Dashboard
      const cupBtn = e.target.closest('#cups .cup');
      if (cupBtn && cupBtn.dataset.c != null) {
        const idx = Number(cupBtn.dataset.c);
        const cur = (this._state.agua && this._state.agua[this._today]) || 0;
        if (!this._state.agua) this._state.agua = {};
        this._state.agua[this._today] = (cur === idx + 1) ? idx : (idx + 1);
        this.save();
        this.renderInicio();
        return;
      }

      // Botões Rápidos de Inserção [data-add]
      const addBtn = e.target.closest('[data-add]');
      if (addBtn) {
        const type = addBtn.dataset.add;
        if (type === 'peso') this.showAddWeightSheet();
        else if (type === 'treino') this.showAddWorkoutSheet();
        else if (type === 'comida') this.showAddFoodSheet(addBtn.dataset.ref);
        return;
      }

      // Exclusão de Registros [data-del]
      const delBtn = e.target.closest('[data-del]');
      if (delBtn) {
        const [k, id] = delBtn.dataset.del.split(':');
        if (this._state[k]) {
          const idx = this._state[k].findIndex(x => x.id === id);
          if (idx >= 0) {
            this._state[k].splice(idx, 1);
            this.save();
            this.renderAll();
            this._toast.show('Registro excluído.');
          }
        }
        return;
      }

      // Ações Especiais de Treino e Gestão
      const actBtn = e.target.closest('[data-act]');
      if (actBtn) {
        const act = actBtn.dataset.act;
        if (act === 'semana') this.sheetSemana();
        else if (act === 'novaficha') this.sheetEditFicha();
        else if (act === 'novoex') this.showAddWorkoutSheet();
        return;
      }

      // Execução Rápida de Treino ou Ficha [data-go]
      const goBtn = e.target.closest('[data-go]');
      if (goBtn) {
        this.handleStartWorkout(goBtn.dataset.go);
        return;
      }

      // Edição de Ficha [data-edf]
      const edfBtn = e.target.closest('[data-edf]');
      if (edfBtn) {
        this.sheetEditFicha(edfBtn.dataset.edf);
        return;
      }

      // Seleção no Mapa Muscular [data-m]
      const mBtn = e.target.closest('[data-m]');
      if (mBtn) {
        this._mapSel = this._mapSel === mBtn.dataset.m ? '' : mBtn.dataset.m;
        this.renderMapa();
        return;
      }
    });

    // 4. Navegação do Diário Alimentar (Anterior / Próximo)
    const dPrev = document.querySelector('#dPrev');
    if (dPrev) {
      dPrev.onclick = () => {
        const d = new Date(this._activeDia + 'T12:00');
        d.setDate(d.getDate() - 1);
        this._activeDia = d.toISOString().slice(0, 10);
        this.renderDiario();
      };
    }
    const dNext = document.querySelector('#dNext');
    if (dNext) {
      dNext.onclick = () => {
        if (this._activeDia < this._today) {
          const d = new Date(this._activeDia + 'T12:00');
          d.setDate(d.getDate() + 1);
          this._activeDia = d.toISOString().slice(0, 10);
          this.renderDiario();
        }
      };
    }

    // 5. Botões de Segurança no Perfil
    const pinBtn = document.querySelector('#bPin');
    if (pinBtn) pinBtn.onclick = () => this.showChangePinSheet();

    const certBtn = document.querySelector('#bCert');
    if (certBtn) {
      certBtn.onclick = async () => {
        await this.ensureSeed();
        try {
          await SecurityRecoveryService.downloadSecurityCertificate({
            appName: 'Fit Systekna',
            words: this._state.seedWords,
            hash: this._state.seedHash
          });
          this._toast.show('Certificado de Segurança baixado.');
        } catch (e) {
          this._toast.show('Erro ao emitir PDF: ' + e.message);
        }
      };
    }

    const wordsBtn = document.querySelector('#bWords');
    if (wordsBtn) {
      wordsBtn.onclick = async () => {
        await this.ensureSeed();
        if (this._state.pin) {
          this._sheet.open(`
            <h3 style="margin-top:0">Confirmação de Segurança</h3>
            <p style="color:var(--soft);font-size:13px">Digite seu PIN para visualizar suas 12 palavras de recuperação:</p>
            <div id="pinBoxAuthSmart"></div>
          `);
          const box = document.querySelector('#pinBoxAuthSmart');
          if (box) {
            PinPad.render(box, {
              mode: 'verify',
              title: 'Confirmar PIN',
              sub: 'Apenas você deve visualizar este segredo.',
              len: this._state.pinLen,
              check: async v => {
                const h = await BiometricsAdapter.hashPin(v);
                return h === this._state.pin;
              },
              onOk: () => this.displayWordsModal(false)
            });
          }
        } else {
          this.displayWordsModal(false);
        }
      };
    }

    const privBtn = document.querySelector('#bPriv');
    if (privBtn) privBtn.onclick = () => this.showPrivacySheet();

    // 6. Botão de Instalação PWA
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      window.deferredPwaPrompt = e;
    });

    const bInstalarApp = document.querySelector('#bInstalarApp');
    if (bInstalarApp) {
      bInstalarApp.onclick = () => {
        if (window.deferredPwaPrompt) {
          window.deferredPwaPrompt.prompt();
          window.deferredPwaPrompt.userChoice.then(choiceResult => {
            if (choiceResult.outcome === 'accepted') {
              this._toast.show('Instalação iniciada com sucesso!');
            }
            window.deferredPwaPrompt = null;
          });
        } else {
          this._sheet.open(`
            <h3 style="margin-top:0">Instalação do Aplicativo</h3>
            <p style="font-size:14px;color:var(--soft);line-height:1.5">
              Este aplicativo funciona como um PWA offline de alta performance. Para adicioná-lo:
            </p>
            <div class="glass pad" style="margin:12px 0;font-size:13px;line-height:1.6">
              <b>No Chrome / Android:</b> Toque no menu do navegador (três pontos) e selecione <b>"Instalar aplicativo"</b> ou <b>"Adicionar à tela inicial"</b>.<br><br>
              <b>No Safari / iOS:</b> Toque no botão de <b>Compartilhar</b> e selecione <b>"Adicionar à Tela de Início"</b>.
            </div>
            <button class="btn pri block" id="bOkInst">Entendido</button>
          `);
          const bOkInst = document.querySelector('#bOkInst');
          if (bOkInst) bOkInst.onclick = () => this._sheet.close();
        }
      };
    }

    const bApoiarSmart = document.querySelector('#bApoiarSmart');
    if (bApoiarSmart) {
      bApoiarSmart.onclick = () => {
        if (window.Doacao && typeof window.Doacao.abrir === 'function') {
          window.Doacao.abrir();
        } else {
          this._toast.show('Módulo de doação indisponível');
        }
      };
    }

    const bAvaliarSmart = document.querySelector('#bAvaliarSmart');
    if (bAvaliarSmart) {
      bAvaliarSmart.onclick = () => {
        if (window.Doacao && typeof window.Doacao.abrir === 'function') {
          window.Doacao.abrir('avaliar');
        } else {
          this._toast.show('Módulo de avaliação indisponível');
        }
      };
    }

    const bSugerirSmart = document.querySelector('#bSugerirSmart');
    if (bSugerirSmart) {
      bSugerirSmart.onclick = () => {
        if (window.Doacao && typeof window.Doacao.abrir === 'function') {
          window.Doacao.abrir('sugerir');
        } else {
          this._toast.show('Módulo de sugestões indisponível');
        }
      };
    }

    // 6. Botões de Backup
    const bExp = document.querySelector('#bExp');
    if (bExp) bExp.onclick = () => this.exportJsonBackup();

    const bImp = document.querySelector('#bImp');
    if (bImp) bImp.onclick = () => this.promptImportJson();

    const bClr = document.querySelector('#bClr');
    if (bClr) bClr.onclick = () => this.confirmWipeAllData();

    // 7. Salvar Perfil e Metas
    const formPf = document.querySelector('#pf');
    if (formPf) {
      formPf.onsubmit = e => {
        e.preventDefault();
        const p = this._state.perfil || {};
        const nEl = document.querySelector('#fNome');
        const altEl = document.querySelector('#fAlt');
        const nascEl = document.querySelector('#fNasc');
        const sexoEl = document.querySelector('#fSexo');
        const iniEl = document.querySelector('#fIni');
        const metaEl = document.querySelector('#fMeta');
        const ritEl = document.querySelector('#fRit');
        const atvEl = document.querySelector('#fAtv');
        const aguaEl = document.querySelector('#fAgua');

        if (nEl) p.nome = nEl.value.trim();
        if (altEl) p.alt = Number(altEl.value) || 170;
        if (nascEl) p.nasc = nascEl.value;
        if (sexoEl) p.sexo = sexoEl.value || 'm';
        if (iniEl) p.ini = Number(iniEl.value) || 80;
        if (metaEl) p.meta = Number(metaEl.value) || 75;
        if (ritEl) p.ritmo = Number(ritEl.value) || 0.5;
        if (atvEl) p.atv = Number(atvEl.value) || 1.375;
        if (aguaEl) p.agua = Number(aguaEl.value) || 8;

        this._state.perfil = p;
        this.save();
        this.renderAll();
        this._toast.show('Perfil e metas salvos com sucesso.');
      };
    }
  }

  handleRoute() {
    let h = (location.hash || '#inicio').replace('#', '').trim();
    if (h === 'perfil') h = 'config';
    const v = this._views.includes(h)
      ? h
      : this._state.home && this._views.includes(this._state.home)
      ? this._state.home
      : 'inicio';

    document.querySelectorAll('.view').forEach(el => {
      const isMatch = el.id === 'v-' + v;
      el.classList.toggle('on', isMatch);
      el.style.display = isMatch ? 'block' : 'none';
    });

    document.querySelectorAll('nav a').forEach(a => {
      a.classList.toggle('on', a.dataset.v === v);
    });

    const gear = document.querySelector('#gear');
    if (gear) gear.classList.toggle('on', v === 'config');

    window.scrollTo({ top: 0, behavior: 'instant' });
    if (v === 'peso') {
      setTimeout(() => this.drawWeightChart(), 60);
    }
    if (v === 'inicio') {
      setTimeout(() => this.drawEvoChart(), 60);
    }
  }

  addWaterCup() {
    if (!this._state.agua) this._state.agua = {};
    const cur = this._state.agua[this._today] || 0;
    const max = ((this._state.perfil && this._state.perfil.agua) || 8) + 8;
    this._state.agua[this._today] = Math.min(max, cur + 1);
    this.save();
    this.renderInicio();
    this._toast.show('+1 copo de água (250 ml)');
  }

  // --- RENDERS DAS SEÇÕES ---

  renderInicio() {
    const p = this._state.perfil || { nome: '', ini: 80, meta: 75, ritmo: 0.5, agua: 8 };
    const energy = this._workout.getDailyEnergyBalance(this._today);
    const m = energy.targetKcal || 2000;
    const c = energy.consumedKcal || 0;
    const e = energy.burnedKcal || 0;
    const left = m + e - c;

    const helloEl = document.querySelector('#hello');
    if (helloEl) {
      const hr = new Date().getHours();
      const saudacao = hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
      helloEl.textContent = saudacao + (p.nome ? ', ' + p.nome : '');
    }

    const rLeftEl = document.querySelector('#rLeft');
    if (rLeftEl) rLeftEl.textContent = FormatUtils.formatNumber(Math.abs(left));

    const rLblEl = document.querySelector('#rLbl');
    if (rLblEl) rLblEl.textContent = left >= 0 ? 'kcal restantes' : 'kcal acima';

    const fg = document.querySelector('#ringFg');
    if (fg) {
      const fr = Math.min(1, c / Math.max(1, m + e));
      fg.style.strokeDashoffset = 389.6 * (1 - fr);
      fg.classList.toggle('over', left < 0);
    }

    const sMetaEl = document.querySelector('#sMeta');
    if (sMetaEl) sMetaEl.textContent = FormatUtils.formatNumber(m) + ' kcal';
    const sConsEl = document.querySelector('#sCons');
    if (sConsEl) sConsEl.textContent = FormatUtils.formatNumber(c) + ' kcal';
    const sExEl = document.querySelector('#sEx');
    if (sExEl) sExEl.textContent = FormatUtils.formatNumber(e) + ' kcal';

    // Jornada de peso
    const now = this._workout.getCurrentWeight();
    const tot = p.ini - p.meta;
    const lost = p.ini - now;
    const falta = Math.max(0, now - p.meta);
    const pct = tot > 0 ? Math.max(0, Math.min(100, (lost / tot) * 100)) : 0;

    const jNowEl = document.querySelector('#jNow');
    if (jNowEl) jNowEl.innerHTML = FormatUtils.formatNumber(now, 1) + '<small>kg</small>';
    const jLeftEl = document.querySelector('#jLeft');
    if (jLeftEl) jLeftEl.textContent = FormatUtils.formatNumber(falta, 1) + ' kg';
    const jBarEl = document.querySelector('#jBar');
    if (jBarEl) jBarEl.style.width = pct + '%';
    const jPctEl = document.querySelector('#jPct');
    if (jPctEl) jPctEl.textContent = FormatUtils.formatNumber(pct) + '%';
    const jStartEl = document.querySelector('#jStart');
    if (jStartEl) jStartEl.textContent = 'Início ' + FormatUtils.formatNumber(p.ini, 1) + ' kg';
    const jGoalEl = document.querySelector('#jGoal');
    if (jGoalEl) jGoalEl.textContent = 'Meta ' + FormatUtils.formatNumber(p.meta, 1) + ' kg';
    const jLostEl = document.querySelector('#jLost');
    if (jLostEl) jLostEl.textContent = (lost >= 0 ? '' : '+') + FormatUtils.formatNumber(Math.abs(lost), 1) + ' kg';

    const metabolic = this._workout.getMetabolicSummary();
    const jImcEl = document.querySelector('#jImc');
    if (jImcEl) jImcEl.textContent = metabolic.bmi;

    const jEtaEl = document.querySelector('#jEta');
    if (jEtaEl) {
      if (falta <= 0) {
        jEtaEl.textContent = 'Meta batida!';
      } else {
        const dt = new Date();
        dt.setDate(dt.getDate() + Math.ceil((falta / (p.ritmo || 0.5)) * 7));
        jEtaEl.textContent = dt.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '');
      }
    }

    // Copos de Água
    const w = (this._state.agua && this._state.agua[this._today]) || 0;
    const n = p.agua || 8;
    const cupsEl = document.querySelector('#cups');
    if (cupsEl) {
      cupsEl.innerHTML = Array.from({ length: n }, (_, i) =>
        `<button type="button" class="cup${i < w ? ' on' : ''}" data-c="${i}" aria-label="Copo ${i + 1}" aria-pressed="${i < w}"></button>`
      ).join('');
    }
    const wTxtEl = document.querySelector('#wTxt');
    if (wTxtEl) wTxtEl.textContent = `${w} de ${n} copos · ${FormatUtils.formatNumber(w * 0.25, 2)} L`;

    // Plano de Hoje
    const planoEl = document.querySelector('#hojePlano');
    if (planoEl) {
      const pt = this.planoDia(this._today);
      const okT = this.treinoFeito(this._today);
      planoEl.innerHTML = `
        <div class="it" style="display:flex;align-items:center;gap:12px;padding:12px 14px">
          <span class="stat" style="flex:none"><span class="ic ${pt.t === 'des' ? 't-acc' : 't-fire'}">${this.getIcoSvg(pt.ic, 20)}</span></span>
          <div class="t" style="flex:1;min-width:0">
            <b style="display:block;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${FormatUtils.escapeHtml(pt.n)}</b>
            <small class="num" style="display:block;color:var(--faint);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${pt.t === 'des' ? 'Recupere: sono e hidratação em dia' : pt.min + ' min · ~' + FormatUtils.formatNumber(pt.kcal) + ' kcal'}</small>
          </div>
          ${okT 
            ? '<span class="badge ok" style="padding:4px 10px;border-radius:8px;font-size:12px;white-space:nowrap;flex:none">Feito<svg class="fi ms-i" width="12" height="12" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true" style="vertical-align:-1px;margin-left:4px"><path d="m421-389-98-98q-9-9-22-9t-23 10q-9 9-9 22t9 22l122 123q9 9 21 9t21-9l239-239q10-10 10-23t-10-23q-10-9-23.5-8.5T635-603L421-389Zm59 309q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-156t86-127Q252-817 325-848.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 82-31.5 155T763-197.5q-54 54.5-127 86T480-80Zm0-60q142 0 241-99.5T820-480q0-142-99-241t-241-99q-141 0-240.5 99T140-480q0 141 99.5 240.5T480-140Zm0-340Z"/></svg></span>' 
            : pt.t === 'des' 
              ? '' 
              : `<button type="button" class="btn pri sm" style="width:auto;flex:none;white-space:nowrap;height:38px;padding:0 16px" data-go="${this.goKey(pt)}">Começar</button>`
          }
        </div>
      `;
    }
  }

  renderBars() {
    const kBars = document.querySelector('#kBars');
    if (!kBars) return;
    const dias = Array.from({ length: 7 }, (_, i) => {
      const x = new Date(this._today + 'T12:00');
      x.setDate(x.getDate() - 6 + i);
      return x.toISOString().slice(0, 10);
    });
    const energy = this._workout.getDailyEnergyBalance(this._today);
    const m = energy.targetKcal || 2000;
    const V = dias.map(d => {
      const e = this._workout.getDailyEnergyBalance(d);
      return { d, c: e.consumedKcal, g: m + e.burnedKcal };
    });
    const mx = Math.max(...V.map(v => Math.max(v.c, v.g))) * 1.1 || 1;
    const wd = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

    kBars.innerHTML = V.map(v => `
      <div class="bar${v.d === this._today ? ' hoje' : ''}" title="${FormatUtils.formatDateBr(v.d)}: ${FormatUtils.formatNumber(v.c)} kcal">
        <span class="val num">${v.c ? FormatUtils.formatNumber(v.c / 1000, 1) + 'k' : ''}</span>
        <div class="col">
          <div class="fill${!v.c ? ' zero' : v.c > v.g ? ' over' : ''}" style="height:${(v.c / mx) * 100}%"></div>
        </div>
        <small>${wd[new Date(v.d + 'T12:00').getDay()]}</small>
      </div>
    `).join('');
  }

  renderPeso() {
    // 1. Dados biométricos e cálculo do IMC
    const p = this._state.perfil || {};
    const height = Number(p.alt) || 170;
    const weight = this._workout.getCurrentWeight();
    const bmi = BmrTdeeCalculatorModel.calculateBMI(weight, height);
    const category = BmrTdeeCalculatorModel.classifyBMI(bmi);

    // 2. Faixa ideal OMS (IMC 18.5 a 24.9)
    const hM = height / 100;
    const minIdeal = Math.round(18.5 * hM * hM * 10) / 10;
    const maxIdeal = Math.round(24.9 * hM * hM * 10) / 10;
    let diffText = 'Dentro da faixa ideal';
    let diffColor = 'var(--ok, #6FCF97)';

    if (weight > maxIdeal) {
      const excess = Math.round((weight - maxIdeal) * 10) / 10;
      diffText = `+${FormatUtils.formatNumber(excess, 1)} kg para o peso normal`;
      diffColor = 'var(--warn, #F0B24A)';
    } else if (weight < minIdeal) {
      const lack = Math.round((minIdeal - weight) * 10) / 10;
      diffText = `−${FormatUtils.formatNumber(lack, 1)} kg para o peso normal`;
      diffColor = 'var(--warn, #F0B24A)';
    }

    // 3. Atualiza Mostrador Principal de IMC
    const imcBigVal = document.querySelector('#imcBigVal');
    if (imcBigVal) imcBigVal.textContent = FormatUtils.formatNumber(bmi, 1);

    const imcCatBadge = document.querySelector('#imcCategoryBadge');
    if (imcCatBadge) {
      let catLabel = 'Peso Normal';
      let badgeCls = 'badge ok';
      if (category === 'abaixo do peso') {
        catLabel = 'Abaixo do Peso';
        badgeCls = 'badge warn';
      } else if (category === 'sobrepeso') {
        catLabel = 'Sobrepeso';
        badgeCls = 'badge warn';
      } else if (category.includes('obesidade')) {
        catLabel = category.charAt(0).toUpperCase() + category.slice(1);
        badgeCls = 'badge dng';
      }
      imcCatBadge.className = badgeCls;
      imcCatBadge.textContent = catLabel;
    }

    // 4. Marcador da Régua Visual (escala 15 a 40)
    const indicator = document.querySelector('#imcIndicator');
    if (indicator) {
      const pct = Math.max(5, Math.min(95, ((bmi - 15) / (40 - 15)) * 100));
      indicator.style.left = `${pct}%`;
    }

    // 5. Parâmetros Corporais
    const imcHeightVal = document.querySelector('#imcHeightVal');
    if (imcHeightVal) imcHeightVal.textContent = `${height} cm`;

    const imcWeightVal = document.querySelector('#imcWeightVal');
    if (imcWeightVal) imcWeightVal.textContent = `${FormatUtils.formatNumber(weight, 1)} kg`;

    const imcIdealRange = document.querySelector('#imcIdealRange');
    if (imcIdealRange) imcIdealRange.textContent = `${FormatUtils.formatNumber(minIdeal, 1)} a ${FormatUtils.formatNumber(maxIdeal, 1)} kg`;

    const imcDistVal = document.querySelector('#imcDistanceVal');
    if (imcDistVal) {
      imcDistVal.textContent = diffText;
      imcDistVal.style.color = diffColor;
    }

    // 6. Lista de Registros de Peso
    const pList = document.querySelector('#pList');
    if (pList) {
      const pesos = (this._state.pesos || []).slice().sort((a, b) => b.d.localeCompare(a.d));
      if (!pesos.length) {
        pList.innerHTML = '<div class="glass empty" style="padding:14px;text-align:center;color:var(--soft)">Nenhum peso registrado ainda.</div>';
      } else {
        pList.innerHTML = pesos.slice(0, 15).map(p => {
          const itemBmi = BmrTdeeCalculatorModel.calculateBMI(p.kg, height);
          return `
            <div class="it" style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line)">
              <div style="flex:1;min-width:0">
                <div style="display:flex;align-items:baseline;gap:8px">
                  <b>${FormatUtils.formatNumber(p.kg, 1)} kg</b>
                  <small style="color:var(--accent);font-weight:600">IMC ${FormatUtils.formatNumber(itemBmi, 1)}</small>
                </div>
                <div style="font-size:12px;color:var(--soft)">${FormatUtils.formatDateBr(p.d)}</div>
              </div>
              <button type="button" class="btn sm dng" data-del="pesos:${p.id}" style="width:auto;flex:none;padding:4px 10px;height:32px">Excluir</button>
            </div>
          `;
        }).join('');
      }
    }
  }

  drawWeightChart() {
    const svg = document.querySelector('#chart');
    if (!svg) return;
    const container = document.querySelector('#fig');
    const W = (container && container.clientWidth) || 300;
    const H = 160;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    const pesos = (this._state.pesos || []).slice().sort((a, b) => a.d.localeCompare(b.d));
    if (pesos.length < 2) {
      svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="currentColor" opacity="0.4" font-size="12">Registre mais pesos para ver o gráfico</text>`;
      return;
    }

    const minK = Math.min(...pesos.map(w => w.kg)) - 1;
    const maxK = Math.max(...pesos.map(w => w.kg)) + 1;
    const pts = pesos.map((w, i) => {
      const x = (i / (pesos.length - 1)) * (W - 50) + 25;
      const y = H - 25 - ((w.kg - minK) / (maxK - minK || 1)) * (H - 50);
      return [x, y];
    });

    const dPath = pts.reduce((acc, p, i) => acc + (i === 0 ? `M ${p[0]},${p[1]}` : ` L ${p[0]},${p[1]}`), '');
    svg.innerHTML = `
      <path d="${dPath}" fill="none" stroke="var(--accent, #6FCF97)" stroke-width="2.5" stroke-linecap="round"/>
      ${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--accent, #6FCF97)"/>`).join('')}
    `;
  }

  drawEvoChart() {
    this.drawWeightChart();
  }

  renderDiario() {
    const dia = this._activeDia;
    const energy = this._workout.getDailyEnergyBalance(dia);
    const m = energy.targetKcal || 2000;
    const c = energy.consumedKcal || 0;
    const e = energy.burnedKcal || 0;
    const left = m + e - c;

    const dLbl = document.querySelector('#dLbl');
    if (dLbl) dLbl.textContent = dia === this._today ? 'Hoje' : FormatUtils.formatDateBr(dia);
    const dMeta = document.querySelector('#dMeta');
    if (dMeta) dMeta.textContent = FormatUtils.formatNumber(m + e);
    const dCons = document.querySelector('#dCons');
    if (dCons) dCons.textContent = FormatUtils.formatNumber(c);
    const dLeft = document.querySelector('#dLeft');
    if (dLeft) {
      dLeft.textContent = FormatUtils.formatNumber(left);
      dLeft.style.color = left < 0 ? 'var(--bad)' : '';
    }

    const dMeals = document.querySelector('#dMeals');
    if (!dMeals) return;

    const categorias = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar'];
    const alimentosDia = (this._state.comidas || []).filter(x => x.d === dia);

    if (!alimentosDia.length) {
      dMeals.innerHTML = '<div class="glass empty" style="padding:16px;text-align:center;color:var(--soft)">Nenhum alimento registrado para esta data.</div>';
      return;
    }

    dMeals.innerHTML = categorias.map(cat => {
      const itens = alimentosDia.filter(x => x.ref === cat);
      if (!itens.length) return '';
      const totalCat = itens.reduce((acc, x) => acc + (x.kcal || 0), 0);
      return `
        <div class="mb" style="margin-bottom:12px;background:var(--surface-2, rgba(255,255,255,0.04));border-radius:12px;padding:10px 14px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <b>${cat}</b>
            <span class="num" style="color:var(--accent)">${FormatUtils.formatNumber(totalCat)} kcal</span>
          </div>
          ${itens.map(it => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-top:1px solid var(--line);font-size:13px">
              <span>${FormatUtils.escapeHtml(it.nome || it.desc)}</span>
              <div style="display:flex;align-items:center;gap:8px">
                <span class="num">${FormatUtils.formatNumber(it.kcal)} kcal</span>
                <button type="button" class="btn sm dng" data-del="comidas:${it.id}" style="padding:2px 6px;font-size:11px">×</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }).join('');
  }

  renderTreino() {
    const sem = new Date();
    sem.setDate(sem.getDate() - 6);
    const isoSem = sem.toISOString().slice(0, 10);
    const treinosSem = (this._state.treinos || []).filter(t => t.d >= isoSem);

    const tWk = document.querySelector('#tWk');
    if (tWk) tWk.textContent = treinosSem.length;
    const tMin = document.querySelector('#tMin');
    if (tMin) tMin.textContent = FormatUtils.formatNumber(treinosSem.reduce((a, t) => a + (t.min || 0), 0));
    const tKcal = document.querySelector('#tKcal');
    if (tKcal) tKcal.textContent = FormatUtils.formatNumber(treinosSem.reduce((a, t) => a + (t.kcal || 0), 0));

    const tList = document.querySelector('#tList');
    if (!tList) return;
    const todos = (this._state.treinos || []).slice().sort((a, b) => b.d.localeCompare(a.d));
    if (!todos.length) {
      tList.innerHTML = '<div class="glass empty" style="padding:14px;text-align:center;color:var(--soft)">Nenhum treino registrado ainda.</div>';
      return;
    }

    tList.innerHTML = todos.slice(0, 15).map(t => `
      <div class="it" style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line)">
        <div>
          <b>${FormatUtils.escapeHtml(t.tipo || 'Treino')}</b>
          <div style="font-size:12px;color:var(--soft)">${FormatUtils.formatDateBr(t.d)} · ${t.min || 0} min</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px">
          <span class="num" style="color:var(--accent)">~${FormatUtils.formatNumber(t.kcal || 0)} kcal</span>
          <button type="button" class="btn sm dng" data-del="treinos:${t.id}" style="padding:4px 8px">×</button>
        </div>
      </div>
    `).join('');
  }

  // --- GESTÃO E CÁLCULO DE TREINOS SEMANAIS ---

  planoDia(d) {
    const diaSem = new Date(d + 'T12:00').getDay();
    const e = (this._state.semana || [])[diaSem] || { t: 'des' };
    if (e.t === 'f' && this._state.fichas && this._state.fichas[e.id]) {
      const f = this._state.fichas[e.id];
      return { ...e, n: 'Academia · ' + f.nome, ic: 'dumb', kcal: this.kcalDe(f.met, e.min) };
    }
    if (e.t === 'a' && this._state.atividades) {
      const a = this._state.atividades.find(x => x.id === e.id);
      if (a) return { ...e, n: a.nome, ic: a.ic || 'walk', kcal: this.kcalDe(a.met, e.min) };
    }
    return { t: 'des', n: 'Descanso', ic: 'rest', kcal: 0 };
  }

  kcalDe(met, min) {
    const peso = this._workout.getCurrentWeight();
    return Math.round((met || 3.5) * peso * (min || 45) / 60);
  }

  treinoFeito(d) {
    return (this._state.treinos || []).some(t => t.d === d);
  }

  goKey(p) {
    return p.t === 'des' ? '' : p.t + ':' + p.id;
  }

  getIcoSvg(ic, size = 18) {
    // Material Symbols Rounded (Google, Apache-2.0) inline: sem fonte web, funciona offline
    const bodies = {
      walk: '<path d="M419-378 345-63q-2 11-10.33 17t-19.19 6Q301-40 291.5-51T285-76l109-550-101 43v103q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.82-8.91-9-8.92-9-22.09v-122q0-9.33 4.88-16.72 4.87-7.39 13.12-11.28l174.29-73.22Q438-710 453.5-711.5T484-710q17 3 29.5 10.87Q526-691.25 534-679l42 66q16 24 35.5 43t42.5 33q17 10 34.5 16t36.5 9q12.11 2.25 20.05 10.87 7.95 8.63 7.95 21.38 0 12.75-8.78 21.25T723-452q-59-7-105.5-35.5T533-568l-38 152 82 74q5 4.55 7.5 10.24T587-320v250q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63Q527-57.25 527-70v-210l-108-98Zm121.08-376q-30.08 0-51.58-21.42t-21.5-51.5q0-30.08 21.42-51.58t51.5-21.5q30.08 0 51.58 21.42t21.5 51.5q0 30.08-21.42 51.58t-51.5 21.5Z"/>',
      hike: '<path d="M420-379 351-65q-2 11-11 18t-20 7q-15 0-24.5-11.5T289-77l114-583q5-24 23-37t38-13q20 0 37.5 9t28.5 26l39 64q19 32 52.5 57t78.5 39v-55q0-8 6-14t14-6q8 0 14 6t6 14v510q0 8-6 14t-14 6q-8 0-14-6t-6-14v-394q-51-11-96-39t-80-69l-29 145 76 72q5 5 7 10.5t2 11.5v253q0 13-8.5 21.5T550-40q-13 0-21.5-8.5T520-70v-214l-100-95Zm-150-69-46-9q-12-2-18.5-12.5T201-492l30-157q5-29 31-44.5t57-9.5q12 2 19 13t5 23l-38 195q-2 12-12.5 19t-22.5 5Zm260-306q-30 0-51.5-21.5T457-827q0-30 21.5-51.5T530-900q30 0 51.5 21.5T603-827q0 30-21.5 51.5T530-754Z"/>',
      run: '<path d="M535-70v-209l-108-99-36 159q-2.97 12.12-12.98 18.56Q368-194 356-196l-208-43q-11-2-18-12t-5-22q2-12 12.5-18t21.5-4l171 34 73-369-100 47v104q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63-8.5-8.62-8.5-21.37v-125q0-9.33 4.88-16.72 4.87-7.39 13.12-11.28l146-61q32-14 45.5-17.5t27.1-3.5q20.4 0 35.9 8.5T542-680l42 67q23 37 60 65.5t86 36.5q12.75 2.16 21.38 10.82 8.62 8.66 8.62 20.92 0 12.26-8.55 21.26-8.55 9-20.45 7-57-6-102.5-36.5T543-573l-39 158 81 75q5 4.55 7.5 10.24T595-318v248q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63Q535-57.25 535-70Zm5.08-684q-30.08 0-51.58-21.42t-21.5-51.5q0-30.08 21.42-51.58t51.5-21.5q30.08 0 51.58 21.42t21.5 51.5q0 30.08-21.42 51.58t-51.5 21.5Z"/>',
      bike: '<path d="M194.95-80Q114-80 57-137.05q-57-57.06-57-138Q0-356 57.05-413q57.06-57 138-57Q276-470 333-412.95q57 57.06 57 138Q390-194 332.95-137q-57.06 57-138 57Zm.05-60q57 0 96-39t39-96q0-57-39-96t-96-39q-57 0-96 39t-39 96q0 57 39 96t96 39Zm338-520L422-548l72 78q8 8.46 12 19.23t4 21.77v193q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63-8.5-8.62-8.5-21.37v-170L315-525q-11-9-16-21.84-5-12.83-5-27 0-14.16 5.5-26.16t15.5-22l119-119q11-11 24.59-16t28.5-5q14.91 0 28.41 5t24.5 16l78 78q26 26 58.5 43t68.5 22q12 2 19.5 12t5.5 22q-2 12-12 19.5t-22 5.5q-46-6-88-27t-75-54l-40-40Zm86.08-94q-30.08 0-51.58-21.42t-21.5-51.5q0-30.08 21.42-51.58t51.5-21.5q30.08 0 51.58 21.42t21.5 51.5q0 30.08-21.42 51.58t-51.5 21.5ZM764.95-80Q684-80 627-137.05q-57-57.06-57-138Q570-356 627.05-413q57.06-57 138-57Q846-470 903-412.95q57 57.06 57 138Q960-194 902.95-137q-57.06 57-138 57Zm.05-60q57 0 96-39t39-96q0-57-39-96t-96-39q-57 0-96 39t-39 96q0 57 39 96t96 39Z"/>',
      dumb: '<path d="M268-650 147-529q-9 9-21 9t-21-9q-8-8-8.5-20.5T104-571l36-37-35-35q-9-9-9-21t9-21l64-64-21-21q-9-9-9-21t9-21q8-8 20.5-8.5T190-813l22 21 63-63q9-9 21-9t21 9l35 35 37-36q9-8 21-8t21 9q9 9 9 21t-9 21L310-692l382 382 121-121q9-9 21-9t21 9q8 8 8.5 20.5T856-389l-36 37 35 35q9 9 9 21t-9 21l-65 65 21 21q9 9 9 21t-9 21q-9 9-21 9t-21-9l-21-21-63 63q-9 9-21 9t-21-9l-35-35-37 36q-9 8-21 8t-21-9q-9-9-9-21t9-21l121-121-382-382Z"/>',
      swim: '<path d="M480-162q-38 0-66.5 21T343-120q-42 0-71-21t-67-21q-28 0-49 12.5T112-128q-11 5-21.5-2.5T80-152q0-14 9-24.5t22-15.5q21-9 40-20t54-11q46 0 75 21.5t67 21.5q38 0 62.5-21.5T480-223q46 0 75 21.5t67 21.5q38 0 63-21.5t71-21.5q35 0 54 11t39 20q13 5 22 15.5t9 24.5q0 14-10.5 21.5T848-128q-23-9-43-21.5T756-162q-38 0-65 21t-69 21q-42 0-73-21t-69-21Zm0-188q-38 0-64.5 21T347-308q-42 0-73-21t-69-21q-29 0-50.5 13T110-315q-11 5-20.5-3T80-338q0-13 9-22.5t21-14.5q21-8 40.5-19.5T205-406q46 0 73 19t65 19q38 0 64.5-19t72.5-19q46 0 73 19t65 19q38 0 65-19t73-19q35 0 54.5 11.5T851-375q12 5 20.5 14.5T880-338q0 12-9 20t-20 3q-23-9-44.5-22T756-350q-38 0-65 21t-69 21q-42 0-73-21t-69-21ZM288-516l135-135-54-54q-27-27-54-39t-64-16q-17-2-28.5-13.5T211-802q0-17 11.5-28t28.5-9q54 5 93 23t76 55l253 253q-11 9-25.5 13t-29.5 4q-38 0-65.5-21T480-533q-45 0-72 21t-65 21q-18 0-32.5-7T288-516Zm380-321q40 0 67.5 27.5T763-742q0 40-27.5 67.5T668-647q-40 0-67.5-27.5T573-742q0-40 27.5-67.5T668-837Z"/>',
      ball: '<path d="M480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-155.5t86-127Q252-817 325-848.5T480-880q83 0 155.5 31.5t127 86q54.5 54.5 86 127T880-480q0 82-31.5 155t-86 127.5q-54.5 54.5-127 86T480-80Zm205-493 69-24 18-64q-34-53-84-90.5T575-809l-65 43v70l175 123Zm-409 0 174-123v-70l-64-43q-63 20-113 57.5T189-661l22 64 65 24Zm-54 320 60-7 39-65-62-191-71-24-48 39q0 72 16 131.5T222-253Zm258 113q27 0 54.5-5t57.5-13l33-72-32-55H368l-32 55 33 72q26 8 55 13t56 5ZM374-345h208l61-183-163-117-166 117 60 183Zm365 92q49-57 65-116.5T820-501l-48-33-70 18-62 191 38 65 61 7Z"/>',
      music: '<path d="M393-120q-63 0-106.5-43.5T243-270q0-63 43.5-106.5T393-420q28 0 50.5 8t39.5 22v-420q0-13 8.5-21.5T513-840h174q13 0 21.5 8.5T717-810v75q0 13-8.5 21.5T687-705H543v435q0 63-43.5 106.5T393-120Z"/>',
      step: '<path d="M407-383h73q12.75 0 21.38-8.63Q510-400.25 510-413v-103h73q12.75 0 21.38-8.63Q613-533.25 613-546v-104h67q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5h-97q-12.75 0-21.37 8.62Q553-692.75 553-680v103h-73q-12.75 0-21.37 8.62Q450-559.75 450-547v103h-73q-12.75 0-21.37 8.62Q347-426.75 347-414v104h-67q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5h97q12.75 0 21.38-8.63Q407-267.25 407-280v-103ZM180-120q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h600q24 0 42 18t18 42v600q0 24-18 42t-42 18H180Zm0-60h600v-600H180v600Zm0-600v600-600Z"/>',
      bolt: '<path d="m393-165 279-335H492l36-286-253 366h154l-36 255Zm-33-195H217q-17.87 0-26.44-16-8.56-16 2.44-31l338-488q8-11 20-15t24 1q12 5 19 16.17 7 11.17 5 23.83l-39 309h176q19.36 0 27.18 17T759-511L388-66q-8.44 9.9-20.72 12.95Q355-50 344-55.25q-11-5.25-17.5-16.13Q320-82.25 322-95l38-265Zm113-115Z"/>',
      rest: '<path d="M484-80q-84 0-157.5-32t-128-86.5Q144-253 112-326.5T80-484q0-132 77.5-238T361-868q17-5 31 5t12 27q-7 88 23.5 169.5T521-522q63 63 145 94t170 24q17-2 26.5 13t4.5 32q-40 125-145.5 202T484-80Zm0-60q100 0 182-57t132-145q-90-8-173-41.5T478.5-480Q415-543 382-625.5T341-797q-88 48-144.5 130.5T140-484q0 143.33 100.33 243.67Q340.67-140 484-140Zm-6-340Z"/>',
      check: '<path d="m421-389-98-98q-9-9-22-9t-23 10q-9 9-9 22t9 22l122 123q9 9 21 9t21-9l239-239q10-10 10-23t-10-23q-10-9-23.5-8.5T635-603L421-389Zm59 309q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-156t86-127Q252-817 325-848.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 82-31.5 155T763-197.5q-54 54.5-127 86T480-80Zm0-60q142 0 241-99.5T820-480q0-142-99-241t-241-99q-141 0-240.5 99T140-480q0 141 99.5 240.5T480-140Zm0-340Z"/>',
      calendar: '<path d="M180-80q-24 0-42-18t-18-42v-620q0-24 18-42t42-18h65v-28q0-13.6 9.2-22.8 9.2-9.2 22.8-9.2 14.02 0 23.51 9.2Q310-861.6 310-848v28h340v-28q0-13.6 9.2-22.8 9.2-9.2 22.8-9.2 14.03 0 23.51 9.2Q715-861.6 715-848v28h65q24 0 42 18t18 42v620q0 24-18 42t-42 18H180Zm0-60h600v-430H180v430Zm0-490h600v-130H180v130Zm0 0v-130 130Zm300 230q-17 0-28.5-11.5T440-440q0-17 11.5-28.5T480-480q17 0 28.5 11.5T520-440q0 17-11.5 28.5T480-400Zm-160 0q-17 0-28.5-11.5T280-440q0-17 11.5-28.5T320-480q17 0 28.5 11.5T360-440q0 17-11.5 28.5T320-400Zm320 0q-17 0-28.5-11.5T600-440q0-17 11.5-28.5T640-480q17 0 28.5 11.5T680-440q0 17-11.5 28.5T640-400ZM480-240q-17 0-28.5-11.5T440-280q0-17 11.5-28.5T480-320q17 0 28.5 11.5T520-280q0 17-11.5 28.5T480-240Zm-160 0q-17 0-28.5-11.5T280-280q0-17 11.5-28.5T320-320q17 0 28.5 11.5T360-280q0 17-11.5 28.5T320-240Zm320 0q-17 0-28.5-11.5T600-280q0-17 11.5-28.5T640-320q17 0 28.5 11.5T680-280q0 17-11.5 28.5T640-240Z"/>',
    };
    const body = bodies[ic] || bodies.bolt;
    return '<svg class="fi ms-i" width="' + size + '" height="' + size + '" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">' + body + '</svg>';
  }

  renderPlano() {
    const tPlano = document.querySelector('#tPlano');
    if (!tPlano) return;

    const hoje = new Date(this._today + 'T12:00');
    const seg = new Date(hoje);
    seg.setDate(hoje.getDate() - ((hoje.getDay() + 6) % 7));

    const dias = Array.from({ length: 7 }, (_, i) => {
      const x = new Date(seg);
      x.setDate(seg.getDate() + i);
      return x.toISOString().slice(0, 10);
    });

    const nome = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    const P = dias.map(d => this.planoDia(d));
    const pt = this.planoDia(this._today);
    const okT = this.treinoFeito(this._today);

    const tTr = P.reduce((a, p) => a + p.kcal, 0);
    const tMin = P.reduce((a, p) => a + (p.min || 0), 0);

    const metabolic = this._workout.getMetabolicSummary();
    const deficitDiario = Math.max(0, metabolic.tdee - metabolic.targetKcal);
    const dDieta = deficitDiario * 7;
    const kgEstimado = (dDieta + tTr) / 7700;

    tPlano.innerHTML = `
      <div class="sec-h" style="margin-top:8px">
        <b>Sua semana de treinos</b>
        <button class="link" data-act="semana">Editar semana</button>
      </div>

      <div class="glass" style="margin-bottom:12px">
        <div class="week">
          ${dias.map((d, i) => {
            const p = P[i];
            const f = this.treinoFeito(d);
            const isHoje = d === this._today;
            const cls = `wd${isHoje ? ' hoje' : ''}${p.t === 'des' ? ' des' : ''}${f ? ' ok' : ''}`;
            const icSvg = f ? this.getIcoSvg('check', 16) : this.getIcoSvg(p.ic, 16);
            return `
              <div class="${cls}" title="${FormatUtils.escapeHtml(p.n)}">
                <span>${nome[new Date(d + 'T12:00').getDay()]}</span>
                <span class="ic t-fire">${icSvg}</span>
                <b class="num">${p.kcal ? FormatUtils.formatNumber(p.kcal) : '—'}</b>
              </div>
            `;
          }).join('')}
        </div>

        <div class="foot">
          <span class="stat"><span class="ic t-fire">${this.getIcoSvg(pt.ic, 18)}</span></span>
          <div class="t">
            <b>Hoje · ${FormatUtils.escapeHtml(pt.n)}</b>
            <small class="num">${pt.t === 'des' ? 'Recupere: sono e hidratação em dia' : pt.min + ' min · ~' + FormatUtils.formatNumber(pt.kcal) + ' kcal'}</small>
          </div>
          ${okT ? '<span class="badge ok" style="padding:4px 8px;border-radius:8px;font-size:12px">Concluído</span>' : pt.t === 'des' ? '' : `<button class="btn pri sm" style="width:auto;padding:0 16px" data-go="${this.goKey(pt)}">Começar</button>`}
        </div>

        <div class="foot">
          <span class="stat"><span class="ic t-acc">${this.getIcoSvg('calendar', 18)}</span></span>
          <div class="t">
            <b>Total planejado</b>
            <small class="num">${FormatUtils.formatNumber(tMin)} min de treino na semana</small>
          </div>
          <b class="num" style="color:var(--accent)">~${FormatUtils.formatNumber(tTr)} kcal</b>
        </div>
      </div>

      <div class="sec-h"><b>Projeção Semanal de Resultados</b></div>
      <div class="glass pad" style="margin-bottom:12px">
        <div class="mini" style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;text-align:center;margin:0">
          <div><small style="color:var(--soft)">Déficit Dieta</small><b class="num" style="display:block;font-size:16px;margin-top:2px">−${FormatUtils.formatNumber(dDieta)} kcal</b></div>
          <div><small style="color:var(--soft)">Gasto Treinos</small><b class="num" style="display:block;font-size:16px;margin-top:2px">−${FormatUtils.formatNumber(tTr)} kcal</b></div>
          <div><small style="color:var(--soft)">Perda Estimada</small><b class="num" style="display:block;font-size:16px;margin-top:2px;color:var(--accent)">~${FormatUtils.formatNumber(kgEstimado, 2)} kg</b></div>
        </div>
        <p class="note" style="margin:10px 2px 0">
          Estimativa baseada em 7.700 kcal ≈ 1 kg de gordura corporal. O déficit da dieta isolado projeta ~${FormatUtils.formatNumber(dDieta / 7700, 2)} kg/semana.
        </p>
      </div>
    `;
  }

  renderFichas() {
    const tFichas = document.querySelector('#tFichas');
    if (!tFichas) return;

    const fichas = Object.entries(this._state.fichas || {});
    if (!fichas.length) {
      tFichas.innerHTML = `
        <div class="sec-h" style="margin-top:8px">
          <b>0 fichas</b>
          <button class="link" data-act="novaficha">+ Criar ficha</button>
        </div>
        <div class="glass empty" style="padding:16px;text-align:center;color:var(--soft)">
          Nenhuma ficha de musculação cadastrada ainda. Toque em "+ Criar ficha" para montar seu treino.
        </div>
      `;
      return;
    }

    tFichas.innerHTML = `
      <div class="sec-h" style="margin-top:8px">
        <b>${fichas.length} fichas cadastradas</b>
        <button class="link" data-act="novaficha">+ Nova ficha</button>
      </div>

      ${fichas.map(([k, F]) => {
        const kcalEst = this.kcalDe(F.met, F.min);
        return `
          <details class="glass acc" style="margin-bottom:10px">
            <summary style="display:flex;align-items:center;gap:12px;padding:12px 14px;cursor:pointer">
              <span class="stat"><span class="ic t-fire">${this.getIcoSvg('dumb', 18)}</span></span>
              <div class="t" style="flex:1">
                <b>${FormatUtils.escapeHtml(F.nome)}</b>
                <small class="num" style="color:var(--soft);display:block;font-size:12px">
                  ${F.ex.length} exercícios · ${F.min} min · ~${FormatUtils.formatNumber(kcalEst)} kcal
                </small>
              </div>
              <svg class="fi ms-i chev" width="20" height="20" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M480-356q-6 0-11-2t-10-7L261-563q-9-9-8.5-21.5T262-606q9-9 21.5-9t21.5 9l175 176 176-176q9-9 21-8.5t21 9.5q9 9 9 21.5t-9 21.5L501-365q-5 5-10 7t-11 2Z"/></svg>
            </summary>
            <div class="bd" style="padding:10px 14px 14px;border-top:1px solid var(--line)">
              ${F.ex.map(e => `
                <div class="xr" style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px">
                  <div>
                    <b>${FormatUtils.escapeHtml(e.n)}</b>
                    ${this._state.cargas && this._state.cargas[e.n] ? `<div style="color:var(--accent);font-size:11px">Última carga: ${FormatUtils.formatNumber(this._state.cargas[e.n], 1)} kg</div>` : ''}
                  </div>
                  <span class="num" style="color:var(--soft)">${FormatUtils.escapeHtml(e.sr)}</span>
                </div>
              `).join('')}
              <div style="display:flex;gap:10px;margin-top:12px">
                <button class="btn pri sm flex1" data-go="f:${k}">Começar treino</button>
                <button class="btn sec sm" data-edf="${k}">Editar ficha</button>
              </div>
            </div>
          </details>
        `;
      }).join('')}
      <p class="note" style="margin-top:8px">
        Ao realizar cada série, anote a carga levantada. O app salva automaticamente seu histórico e calcula recordes.
      </p>
    `;
  }

  renderTreinoEvo() {
    const tEvo = document.querySelector('#tEvo');
    if (!tEvo) return;

    const hcarga = this._state.hcarga || {};
    const nomes = Object.keys(hcarga).filter(n => hcarga[n] && hcarga[n].length).sort((a, b) => a.localeCompare(b, 'pt'));

    if (!this._evoEx || !nomes.includes(this._evoEx)) {
      this._evoEx = nomes[0] || '';
    }

    const H = this._evoEx ? (hcarga[this._evoEx] || []) : [];
    const ini = H[0];
    const ult = H[H.length - 1];
    const gan = ini && ult ? ult.kg - ini.kg : 0;

    tEvo.innerHTML = `
      <div class="f" style="margin-top:12px">
        <label for="evSel">Exercício para evolução</label>
        <select id="evSel">
          ${nomes.length ? nomes.map(n => `<option value="${FormatUtils.escapeHtml(n)}"${n === this._evoEx ? ' selected' : ''}>${FormatUtils.escapeHtml(n)}</option>`).join('') : '<option value="">Nenhuma carga registrada ainda</option>'}
        </select>
      </div>

      ${H.length ? `
        <div class="glass pad" style="margin-top:12px">
          <div class="mini" style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;text-align:center;margin:0 0 14px">
            <div><small style="color:var(--soft)">Inicial</small><b class="num" style="display:block;font-size:16px">${FormatUtils.formatNumber(ini.kg, 1)} kg</b></div>
            <div><small style="color:var(--soft)">Atual</small><b class="num" style="display:block;font-size:16px">${FormatUtils.formatNumber(ult.kg, 1)} kg</b></div>
            <div><small style="color:var(--soft)">Evolução</small><b class="num" style="display:block;font-size:16px;color:var(${gan >= 0 ? '--ok' : '--bad'})">${gan >= 0 ? '+' : ''}${FormatUtils.formatNumber(gan, 1)} kg</b></div>
          </div>
          <div class="evo" style="height:190px;position:relative"><svg id="evoSvg" style="width:100%;height:100%"></svg></div>
        </div>

        <div class="sec-h"><b>Histórico de Cargas</b><span style="color:var(--soft);font-size:13px">${H.length} registros</span></div>
        <div class="glass list">
          ${[...H].reverse().slice(0, 8).map((h, i, a) => {
            const p = a[i + 1];
            const df = p ? h.kg - p.kg : 0;
            return `
              <div class="it" style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-bottom:1px solid var(--line)">
                <div class="t">
                  <b class="num">${FormatUtils.formatNumber(h.kg, 1)} kg ${h.pr ? '<span class="tag ok" style="margin-left:6px;font-size:10px;padding:2px 6px">Recorde</span>' : ''}</b>
                  <small style="display:block;color:var(--soft);font-size:11px">${FormatUtils.formatDateBr(h.d)}</small>
                </div>
                ${p && df ? `<span class="num" style="color:var(${df > 0 ? '--ok' : '--bad'})">${df > 0 ? '+' : ''}${FormatUtils.formatNumber(df, 1)} kg</span>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="glass empty" style="margin-top:12px;padding:16px;text-align:center;color:var(--soft)">
          Ao concluir um treino de ficha, anote a carga de cada exercício. Sua progressão de força aparecerá aqui em gráficos e marcos.
        </div>
      `}
    `;

    const evSel = document.querySelector('#evSel');
    if (evSel) {
      evSel.onchange = () => {
        this._evoEx = evSel.value;
        this.renderTreinoEvo();
      };
    }

    if (H.length) {
      setTimeout(() => this.drawEvo(), 50);
    }
  }

  drawEvo() {
    const s = document.querySelector('#evoSvg');
    if (!s) return;
    const W = s.clientWidth || 320;
    const Hh = s.clientHeight || 190;

    const H = (this._state.hcarga || {})[this._evoEx] || [];
    if (!H.length) return;

    const ks = H.map(h => h.kg);
    const lo = Math.floor(Math.min(...ks) * 0.9);
    const hi = Math.ceil(Math.max(...ks) * 1.08) || 1;

    const L = 34, R = 10, T = 14, B = 22, n = H.length;
    const X = i => n === 1 ? (L + W - R) / 2 : L + i / (n - 1) * (W - L - R);
    const Y = k => T + (hi - k) / ((hi - lo) || 1) * (Hh - T - B);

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
      <text x="${L}" y="${Hh - 4}" fill="var(--faint, #888)" font-size="11">${FormatUtils.formatDateBr(H[0].d).slice(0, 5)}</text>
      ${n > 1 ? `<text x="${W - R}" y="${Hh - 4}" text-anchor="end" fill="var(--faint, #888)" font-size="11">${FormatUtils.formatDateBr(H[n - 1].d).slice(0, 5)}</text>` : ''}
    `;
  }

  renderMapa() {
    const tMapa = document.querySelector('#tMapa');
    if (!tMapa) return;

    const side = this._mapV === 'back' ? 'posterior' : 'anterior';
    const muscles = MUSCLE_CATALOG.filter(m => m.v === side);
    const sel = MUSCLE_CATALOG.find(m => m.id === this._mapSel && m.v === side);
    if (!sel) this._mapSel = '';

    const fg = new Set(this._mapF && this._state.fichas && this._state.fichas[this._mapF] ? this._state.fichas[this._mapF].ex.map(e => {
      const x = (this._state.exercicios || []).find(it => it.nome === e.n);
      return x ? x.g : null;
    }).filter(Boolean) : []);
    const marked = muscles.filter(m => fg.has(m.g)).map(m => m.id);

    const exs = sel ? (this._state.exercicios || []).filter(x => x.g === sel.g).sort((a, b) => a.nome.localeCompare(b.nome, 'pt')) : [];

    tMapa.innerHTML = `
      <div class="two" style="margin-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="f">
          <label>Vista anatômica</label>
          <div class="segc" data-for="mapVLocal" role="group">
            <button type="button" data-v="front" class="${this._mapV === 'front' ? 'on' : ''}" aria-pressed="${this._mapV === 'front'}">Frente</button>
            <button type="button" data-v="back" class="${this._mapV === 'back' ? 'on' : ''}" aria-pressed="${this._mapV === 'back'}">Costas</button>
          </div>
        </div>
        <div class="f">
          <label for="mF">Destacar ficha</label>
          <select id="mF">
            <option value="">Nenhuma</option>
            ${Object.entries(this._state.fichas || {}).map(([k, f]) => `<option value="${k}"${k === this._mapF ? ' selected' : ''}>${FormatUtils.escapeHtml(f.nome)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="f" style="margin-top:12px">
        <label for="mS">Músculo</label>
        <select id="mS">
          <option value="">Selecione na lista abaixo…</option>
          ${muscles.map((m, i) => `<option value="${m.id}"${m.id === this._mapSel ? ' selected' : ''}>${i + 1}. ${FormatUtils.escapeHtml(m.n)}</option>`).join('')}
        </select>
      </div>

      <div class="glass pad mapfig" style="margin-top:12px">
        <div class="mapfig-body">${MuscleFigureRenderer.renderBodyView(this._mapV)}</div>
        ${sel ? `
          <div class="mapfig-sel">
            <div class="dhero dsm s-new">${MuscleFigureRenderer.renderMuscleImage(sel, { size: 'detail' })}</div>
            <div>
              <b>${FormatUtils.escapeHtml(sel.n)}</b>
              <small style="display:block;color:var(--soft)">${FormatUtils.escapeHtml(sel.r)}</small>
              <p style="font-size:12px;line-height:1.4;margin:6px 0 0">${FormatUtils.escapeHtml(sel.d || '')}</p>
            </div>
          </div>` : '<p class="note" style="text-align:center;margin:8px 0 0">Toque num músculo da lista para ver a foto e os exercícios.</p>'}
        ${this._mapF ? `<p class="note" style="text-align:center;margin-top:6px"><span style="color:var(--fire);font-weight:600">Faixa laranja</span>: músculos trabalhados na ficha selecionada</p>` : ''}
      </div>

      <div class="sec-h"><b>Músculos · ${this._mapV === 'front' ? 'Frente' : 'Costas'}</b></div>
      <div class="mlegbox" style="margin-bottom:12px">
        ${MuscleFigureRenderer.renderLegend(MUSCLE_CATALOG, {}, { viewKey: this._mapV, selectedId: this._mapSel, markedIds: marked, attr: 'data-m', showStatus: false })}
      </div>

      ${sel ? `
        <div class="sec-h">
          <b>Exercícios para ${FormatUtils.escapeHtml(sel.g)}</b>
          <button class="link" data-add="treino">+ Cadastrar exercício</button>
        </div>
        <div class="glass list" style="margin-bottom:14px">
          ${exs.length ? exs.map(x => `
            <div class="it" style="padding:10px 14px;border-bottom:1px solid var(--line)">
              <b>${FormatUtils.escapeHtml(x.nome)}</b>
              <small style="display:block;color:var(--soft);font-size:12px">${FormatUtils.escapeHtml(x.sr || '3 × 12')}</small>
            </div>
          `).join('') : '<div class="glass empty" style="padding:14px;text-align:center;color:var(--soft)">Nenhum exercício cadastrado para este grupo.</div>'}
        </div>
      ` : ''}
    `;

    // Listeners do Mapa
    const mF = document.querySelector('#mF');
    if (mF) {
      mF.onchange = () => {
        this._mapF = mF.value;
        this.renderMapa();
      };
    }

    const mS = document.querySelector('#mS');
    if (mS) {
      mS.onchange = () => {
        this._mapSel = mS.value;
        this.renderMapa();
      };
    }

    const segBtns = tMapa.querySelectorAll('.segc[data-for="mapVLocal"] button');
    segBtns.forEach(btn => {
      btn.onclick = () => {
        this._mapV = btn.dataset.v;
        this.renderMapa();
      };
    });
  }

  // --- MODAIS E EXECUTORES DE TREINO ---

  handleStartWorkout(goKey) {
    if (!goKey) return;
    const [t, id] = goKey.split(':');
    const pt = this.planoDia(this._today);
    const min = (pt.t === t && pt.id === id) ? pt.min : 0;
    if (t === 'f') {
      this.sheetFicha(id, min);
    } else {
      this.showAddWorkoutSheet(id);
    }
  }

  sheetSemana() {
    const nome = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const ord = [1, 2, 3, 4, 5, 6, 0];
    const sem = this._state.semana || [];

    const optsPlano = (e) => {
      const v = e.t === 'des' ? 'des' : e.t + ':' + e.id;
      return `
        <option value="des"${v === 'des' ? ' selected' : ''}>Descanso</option>
        <optgroup label="Fichas de musculação">
          ${Object.entries(this._state.fichas || {}).map(([k, f]) => `<option value="f:${k}"${v === 'f:' + k ? ' selected' : ''}>${FormatUtils.escapeHtml(f.nome)}</option>`).join('')}
        </optgroup>
        <optgroup label="Atividades físicas">
          ${(this._state.atividades || []).map(a => `<option value="a:${a.id}"${v === 'a:' + a.id ? ' selected' : ''}>${FormatUtils.escapeHtml(a.nome)}</option>`).join('')}
        </optgroup>
      `;
    };

    this._sheet.open(`
      <h3 id="shT">Planejar Semana de Treinos</h3>
      <form class="form" id="frmSemana">
        ${ord.map(g => {
          const e = sem[g] || { t: 'des' };
          return `
            <div class="exr" style="display:grid;grid-template-columns:minmax(0,1fr) 90px;gap:8px;margin-bottom:8px">
              <div class="f">
                <label for="sd${g}">${nome[g]}</label>
                <select id="sd${g}">${optsPlano(e)}</select>
              </div>
              <div class="f">
                <label for="sm${g}">Minutos</label>
                <input id="sm${g}" type="number" inputmode="numeric" min="5" max="300" value="${e.min || (e.t === 'a' ? 30 : 50)}">
              </div>
            </div>
          `;
        }).join('')}
        <button class="btn pri" style="margin-top:14px">Salvar Plano Semanal</button>
      </form>
    `);

    const frm = document.querySelector('#frmSemana');
    if (frm) {
      frm.onsubmit = e => {
        e.preventDefault();
        const novaSem = [0, 1, 2, 3, 4, 5, 6].map(g => {
          const v = document.querySelector('#sd' + g).value;
          const min = parseInt(document.querySelector('#sm' + g).value, 10) || 0;
          if (v === 'des') return { t: 'des' };
          const [t, id] = v.split(':');
          return { t, id, min };
        });
        this._state.semana = novaSem;
        this.save();
        this._sheet.close();
        this.renderPlano();
        this._toast.show('Plano da semana atualizado com sucesso.');
      };
    }
  }

  sheetFicha(k, minP) {
    const F = (this._state.fichas || {})[k];
    if (!F) return;

    this._sheet.open(`
      <h3 id="shT">${FormatUtils.escapeHtml(F.nome)}</h3>
      
      <div class="rest glass" id="restBox" style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-radius:12px;margin-bottom:12px">
        <div style="display:flex;align-items:center;gap:10px">
          <svg class="fi ms-i" width="20" height="20" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M390-860q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h180q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H390Zm90.18 447q12.82 0 21.32-8.63 8.5-8.62 8.5-21.37v-170q0-12.75-8.68-21.38-8.67-8.62-21.5-8.62-12.82 0-21.32 8.62-8.5 8.63-8.5 21.38v170q0 12.75 8.68 21.37 8.67 8.63 21.5 8.63ZM480-81q-74 0-139.5-28.5T226-187q-49-49-77.5-114.5T120-441q0-74 28.5-139.5T226-695q49-49 114.5-77.5T480-801q67 0 126 22.5T711-716l30-30q9-9 21-9t21 9q9 9 9 21t-9 21l-30 30q36 40 61.5 97T840-441q0 74-28.5 139.5T734-187q-49 49-114.5 77.5T480-81Zm0-60q125 0 212.5-87.5T780-441q0-125-87.5-212.5T480-741q-125 0-212.5 87.5T180-441q0 125 87.5 212.5T480-141Zm0-299Z"/></svg>
          <div>
            <small style="color:var(--soft);display:block;font-size:11px">Descanso</small>
            <b class="num" id="rTVal" style="font-size:16px">01:30</b>
          </div>
        </div>
        <select id="rSelTime" style="padding:4px 8px;border-radius:8px">
          <option value="45">00:45</option>
          <option value="60">01:00</option>
          <option value="90" selected>01:30</option>
          <option value="120">02:00</option>
          <option value="180">03:00</option>
        </select>
        <button type="button" class="btn pri sm" id="rGoTimer" style="width:auto;padding:0 12px">Iniciar</button>
      </div>

      <div id="xExList" style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
        ${F.ex.map((e, i) => `
          <div class="ex glass" style="display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:10px">
            <button type="button" class="ck" data-ck="${i}" aria-pressed="false" style="width:32px;height:32px;border-radius:8px;border:1px solid var(--line);background:none;cursor:pointer;display:grid;place-items:center">
              ${this.getIcoSvg('check', 16)}
            </button>
            <div style="flex:1">
              <b>${FormatUtils.escapeHtml(e.n)}</b>
              <small style="display:block;color:var(--soft);font-size:11px">${FormatUtils.escapeHtml(e.sr)}</small>
            </div>
            <input type="number" step="0.5" inputmode="decimal" placeholder="kg" style="width:70px;text-align:center" data-i="${i}" value="${(this._state.cargas && this._state.cargas[e.n]) || ''}">
          </div>
        `).join('')}
      </div>

      <form class="form" id="frmFinishFicha">
        <div class="two" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div class="f">
            <label>Duração (minutos)</label>
            <input id="xMinFicha" type="number" inputmode="numeric" min="5" max="300" value="${minP || F.min || 50}" required>
          </div>
          <div class="f">
            <label>Gasto estimado</label>
            <div class="num" id="xEstFicha" style="height:44px;display:flex;align-items:center;font-size:16px;color:var(--accent);font-weight:700">~0 kcal</div>
          </div>
        </div>
        <button class="btn pri" style="margin-top:14px">Concluir Treino</button>
      </form>
    `);

    // Timer e Cálculos do Treino
    const minInput = document.querySelector('#xMinFicha');
    const estEl = document.querySelector('#xEstFicha');
    const updateEst = () => {
      const min = parseInt(minInput ? minInput.value : 50, 10) || 50;
      const k = this.kcalDe(F.met, min);
      if (estEl) estEl.textContent = `~${FormatUtils.formatNumber(k)} kcal`;
    };
    if (minInput) minInput.oninput = updateEst;
    updateEst();

    // Toggle de séries concluídas
    const ckBtns = document.querySelectorAll('.ck[data-ck]');
    ckBtns.forEach(btn => {
      btn.onclick = () => {
        const on = btn.getAttribute('aria-pressed') !== 'true';
        btn.setAttribute('aria-pressed', on);
        btn.style.background = on ? 'var(--accent, #6FCF97)' : 'none';
        btn.style.color = on ? '#000' : 'inherit';
        if (on) this.startRestTimer();
      };
    });

    const rGoBtn = document.querySelector('#rGoTimer');
    if (rGoBtn) {
      rGoBtn.onclick = () => {
        if (this._restInterval) this.stopRestTimer();
        else this.startRestTimer();
      };
    }

    const frm = document.querySelector('#frmFinishFicha');
    if (frm) {
      frm.onsubmit = e => {
        e.preventDefault();
        const min = parseInt(document.querySelector('#xMinFicha').value, 10) || 50;
        const estKcal = this.kcalDe(F.met, min);

        this._state.cargas = this._state.cargas || {};
        this._state.hcarga = this._state.hcarga || {};
        const prs = [];

        document.querySelectorAll('#xExList input[data-i]').forEach(inp => {
          const val = parseFloat(inp.value.replace(',', '.'));
          if (val > 0) {
            const exNome = F.ex[inp.dataset.i].n;
            const historico = (this._state.hcarga[exNome] || []).filter(h => h.d !== this._today);
            const recordeAnterior = historico.length ? Math.max(...historico.map(h => h.kg)) : 0;
            const isPr = historico.length && val > recordeAnterior;

            if (isPr) {
              prs.push({ nome: exNome, kg: val, diff: val - recordeAnterior });
            }

            this._state.cargas[exNome] = val;
            historico.push({ d: this._today, kg: val, pr: isPr ? 1 : 0 });
            historico.sort((a, b) => a.d.localeCompare(b.d));
            this._state.hcarga[exNome] = historico;
          }
        });

        this.stopRestTimer();
        this._state.treinos = this._state.treinos || [];
        this._state.treinos.push({
          id: FormatUtils.uid(),
          d: this._today,
          tipo: `${F.nome}`,
          ic: 'dumb',
          min,
          kcal: estKcal
        });

        this.save();
        this._sheet.close();
        this.renderAll();

        if (prs.length) {
          this._sheet.open(`
            <div style="text-align:center;padding:10px 0">
              <h3 style="margin:8px 0;color:var(--accent)">Novo Recorde Pessoal!</h3>
              <p style="font-size:14px;color:var(--soft)">Parabéns pela dedicação! Você superou sua melhor carga:</p>
              <div class="glass list" style="margin:14px 0">
                ${prs.map(p => `
                  <div class="it" style="display:flex;justify-content:space-between;padding:10px 14px">
                    <b>${FormatUtils.escapeHtml(p.nome)}</b>
                    <span class="num" style="color:var(--accent)"><b>${FormatUtils.formatNumber(p.kg, 1)} kg</b> (+${FormatUtils.formatNumber(p.diff, 1)} kg)</span>
                  </div>
                `).join('')}
              </div>
              <button class="btn pri" id="bOkPr">Continuar</button>
            </div>
          `);
          const bOkPr = document.querySelector('#bOkPr');
          if (bOkPr) bOkPr.onclick = () => this._sheet.close();
        } else {
          this._toast.show('Treino concluído e registrado no histórico.');
        }
      };
    }
  }

  startRestTimer() {
    const rSel = document.querySelector('#rSelTime');
    const segs = parseInt(rSel ? rSel.value : 90, 10) || 90;
    this._restEnd = Date.now() + segs * 1000;
    const rGo = document.querySelector('#rGoTimer');
    if (rGo) rGo.textContent = 'Parar';

    if (this._restInterval) clearInterval(this._restInterval);
    this._restInterval = setInterval(() => this.tickRestTimer(), 500);
    this.tickRestTimer();
  }

  tickRestTimer() {
    const el = document.querySelector('#rTVal');
    if (!el) {
      this.stopRestTimer();
      return;
    }
    const left = Math.max(0, Math.round((this._restEnd - Date.now()) / 1000));
    const m = Math.floor(left / 60);
    const s = left % 60;
    el.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

    if (!left) {
      this.stopRestTimer();
      WebAudioAdapter.playPinSuccess();
      el.textContent = 'Bora!';
      this._toast.show('Descanso finalizado! Inicie a próxima série.');
    }
  }

  stopRestTimer() {
    if (this._restInterval) {
      clearInterval(this._restInterval);
      this._restInterval = null;
    }
    const rGo = document.querySelector('#rGoTimer');
    if (rGo) rGo.textContent = 'Iniciar';
  }

  sheetEditFicha(k) {
    const isNew = !k;
    const F = isNew ? { nome: 'Nova Ficha', min: 50, met: 3.5, ex: [{ n: 'Supino reto', sr: '3 × 12' }] } : structuredClone(this._state.fichas[k]);
    if (!F) return;

    this._sheet.open(`
      <h3 id="shT">${isNew ? 'Criar Nova Ficha' : 'Editar Ficha'}</h3>
      <form class="form" id="frmEditFicha">
        <div class="f">
          <label>Nome da ficha</label>
          <input id="fNomeFicha" value="${FormatUtils.escapeHtml(F.nome)}" required>
        </div>
        <div class="two" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div class="f">
            <label>Duração padrão (min)</label>
            <input id="fMinFicha" type="number" min="10" max="180" value="${F.min || 50}" required>
          </div>
          <div class="f">
            <label>Intensidade</label>
            <select id="fMetFicha">
              <option value="3" ${F.met === 3 ? 'selected' : ''}>Leve (3.0 MET)</option>
              <option value="3.5" ${F.met === 3.5 ? 'selected' : ''}>Moderada (3.5 MET)</option>
              <option value="5" ${F.met === 5 ? 'selected' : ''}>Intensa (5.0 MET)</option>
              <option value="6" ${F.met === 6 ? 'selected' : ''}>Muito Intensa (6.0 MET)</option>
            </select>
          </div>
        </div>
        
        <div class="sec-h" style="margin-top:12px"><b>Exercícios da Ficha</b></div>
        <div id="fichaExList" style="display:flex;flex-direction:column;gap:8px">
          ${F.ex.map((e, idx) => `
            <div class="ex-row glass" style="display:grid;grid-template-columns:minmax(0,1fr) 90px 32px;gap:8px;padding:8px 10px;border-radius:10px;align-items:center">
              <input type="text" class="ex-n" value="${FormatUtils.escapeHtml(e.n)}" placeholder="Nome do exercício" required>
              <input type="text" class="ex-sr" value="${FormatUtils.escapeHtml(e.sr)}" placeholder="3 × 12">
              <button type="button" class="btn sm dng rm-ex" data-rm="${idx}" style="padding:0;height:32px;width:32px">×</button>
            </div>
          `).join('')}
        </div>
        <button type="button" class="btn sec sm" id="bAddExToFicha" style="margin-top:8px">+ Adicionar Exercício</button>

        <div style="display:flex;gap:10px;margin-top:16px">
          <button class="btn pri flex1">Salvar Ficha</button>
          ${!isNew ? `<button type="button" class="btn dng sm" id="bDelFicha">Excluir</button>` : ''}
        </div>
      </form>
    `);

    const listEl = document.querySelector('#fichaExList');
    const addBtn = document.querySelector('#bAddExToFicha');
    if (addBtn && listEl) {
      addBtn.onclick = () => {
        const div = document.createElement('div');
        div.className = 'ex-row glass';
        div.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) 90px 32px;gap:8px;padding:8px 10px;border-radius:10px;align-items:center';
        div.innerHTML = `
          <input type="text" class="ex-n" placeholder="Nome do exercício" required>
          <input type="text" class="ex-sr" value="3 × 12" placeholder="3 × 12">
          <button type="button" class="btn sm dng rm-ex" style="padding:0;height:32px;width:32px">×</button>
        `;
        listEl.appendChild(div);
        div.querySelector('.rm-ex').onclick = () => div.remove();
      };
    }

    document.querySelectorAll('.rm-ex').forEach(btn => {
      btn.onclick = () => btn.closest('.ex-row').remove();
    });

    const delBtn = document.querySelector('#bDelFicha');
    if (delBtn) {
      delBtn.onclick = () => {
        delete this._state.fichas[k];
        this.save();
        this._sheet.close();
        this.renderAll();
        this._toast.show('Ficha excluída.');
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
          if (n) exs.push({ n, sr });
        });

        if (!exs.length) {
          this._toast.show('Adicione ao menos um exercício na ficha.');
          return;
        }

        this._state.fichas = this._state.fichas || {};
        const id = isNew ? FormatUtils.uid() : k;
        this._state.fichas[id] = { nome, min, met, ex: exs };
        this.save();
        this._sheet.close();
        this.renderAll();
        this._toast.show('Ficha salva com sucesso.');
      };
    }
  }

  renderPerfil() {
    const p = this._state.perfil || {};
    const nEl = document.querySelector('#fNome');
    if (nEl) nEl.value = p.nome || '';
    const altEl = document.querySelector('#fAlt');
    if (altEl) altEl.value = p.alt || 170;
    const nascEl = document.querySelector('#fNasc');
    if (nascEl) nascEl.value = p.nasc || '';
    const iniEl = document.querySelector('#fIni');
    if (iniEl) iniEl.value = p.ini || 80;
    const metaEl = document.querySelector('#fMeta');
    if (metaEl) metaEl.value = p.meta || 75;
    const ritEl = document.querySelector('#fRit');
    if (ritEl) ritEl.value = p.ritmo || 0.5;
    const atvEl = document.querySelector('#fAtv');
    if (atvEl) atvEl.value = p.atv || 1.375;
    const aguaEl = document.querySelector('#fAgua');
    if (aguaEl) aguaEl.value = p.agua || 8;

    // Seus Números (Cálculos Mifflin-St Jeor)
    const calcEl = document.querySelector('#calc');
    if (calcEl) {
      const metabolic = this._workout.getMetabolicSummary();
      calcEl.innerHTML = `
        <div class="it" style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)">
          <span>Taxa Metabólica Basal (TMB):</span>
          <b>${FormatUtils.formatNumber(metabolic.bmr)} kcal</b>
        </div>
        <div class="it" style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)">
          <span>Gasto Diário com Atividade (TDEE):</span>
          <b>${FormatUtils.formatNumber(metabolic.tdee)} kcal</b>
        </div>
        <div class="it" style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line);color:var(--accent)">
          <span>Meta Diária de Calorias:</span>
          <b>${FormatUtils.formatNumber(metabolic.targetKcal)} kcal</b>
        </div>
        <div class="it" style="display:flex;justify-content:space-between;padding:8px 0">
          <span>Déficit Diário Programado:</span>
          <b>-${FormatUtils.formatNumber(metabolic.tdee - metabolic.targetKcal)} kcal</b>
        </div>
      `;
    }
  }

  renderCard() {
    const cardEl = document.querySelector('#cardapio');
    if (!cardEl || !CARD) return;
    cardEl.innerHTML = Object.entries(CARD).map(([r, itens]) => `
      <details class="glass acc" style="margin-bottom:8px">
        <summary style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;cursor:pointer">
          <b>${r}</b>
          <span style="color:var(--accent);font-size:13px">${itens.length} opções recomendadas</span>
        </summary>
        <div style="padding:10px 14px;border-top:1px solid var(--line)">
          ${itens.map(x => `
            <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:13px">
              <span>${x[0]}</span>
              <span class="num">${x[1]} kcal</span>
            </div>
          `).join('')}
        </div>
      </details>
    `).join('');
  }

  renderCad() {
    this.renderCadastrosSubtab('ali');
  }

  renderCadastrosSubtab(tab) {
    const cBody = document.querySelector('#cBody');
    if (!cBody) return;

    if (tab === 'ali') {
      cBody.innerHTML = `
        <div class="glass pad" style="margin-top:10px">
          <div class="sec-h" style="margin-top:0"><b>Banco de Alimentos</b></div>
          <p style="font-size:13px;color:var(--soft)">Itens cadastrados para rápida seleção no diário alimentar.</p>
          <button type="button" class="btn pri sm" data-add="comida" style="margin-top:8px">+ Novo Alimento</button>
        </div>
      `;
    } else if (tab === 'ex') {
      cBody.innerHTML = `
        <div class="glass pad" style="margin-top:10px">
          <div class="sec-h" style="margin-top:0"><b>Exercícios e Atividades</b></div>
          <p style="font-size:13px;color:var(--soft)">Modalidades e fichas de treinamento.</p>
          <button type="button" class="btn pri sm" data-add="treino" style="margin-top:8px">+ Novo Treino</button>
        </div>
      `;
    } else {
      cBody.innerHTML = `
        <div class="glass pad" style="margin-top:10px">
          <p style="font-size:13px;color:var(--soft)">Listagem pronta para consulta.</p>
        </div>
      `;
    }
  }



  setThemeMode(mode) {
    this._state.mode = mode;
    this.save();
    const root = document.documentElement;
    if (mode === 'dark') {
      root.classList.add('dark');
      root.dataset.mode = 'dark';
    } else if (mode === 'light') {
      root.classList.remove('dark');
      root.dataset.mode = 'light';
    } else {
      root.dataset.mode = 'auto';
    }
  }

  // --- MODAIS DE INSERÇÃO ---

  showAddWeightSheet() {
    const cur = this._workout.getCurrentWeight();
    this._sheet.open(`
      <h3 id="shT">Registrar Peso</h3>
      <form class="form" id="frmWeight">
        <div class="f">
          <label>Peso (kg)</label>
          <input type="number" step="0.1" id="inKg" value="${cur}" required inputmode="decimal">
        </div>
        <div class="f">
          <label>Data</label>
          <input type="date" id="inD" value="${this._today}" max="${this._today}" required>
        </div>
        <button class="btn pri" style="margin-top:12px">Salvar Peso</button>
      </form>
    `);

    const frm = document.querySelector('#frmWeight');
    if (frm) {
      frm.onsubmit = e => {
        e.preventDefault();
        const kg = Number(document.querySelector('#inKg').value);
        const d = document.querySelector('#inD').value;
        if (kg > 0) {
          this._workout.addWeight(kg, d);
          this._sheet.close();
          this.renderAll();
          this._toast.show('Peso registrado com sucesso.');
        }
      };
    }
  }

  showAddFoodSheet(categoriaPadrao) {
    this._sheet.open(`
      <h3 id="shT">Registrar Refeição</h3>
      <form class="form" id="frmFood">
        <div class="f">
          <label>Descrição do Alimento</label>
          <input type="text" id="inFoodN" placeholder="Ex: Arroz, feijão e frango" required>
        </div>
        <div class="two">
          <div class="f">
            <label>Calorias (kcal)</label>
            <input type="number" id="inFoodKcal" placeholder="350" required inputmode="numeric">
          </div>
          <div class="f">
            <label>Refeição</label>
            <select id="inFoodRef">
              <option value="Café da manhã" ${categoriaPadrao === 'Café da manhã' ? 'selected' : ''}>Café da manhã</option>
              <option value="Almoço" ${!categoriaPadrao || categoriaPadrao === 'Almoço' ? 'selected' : ''}>Almoço</option>
              <option value="Lanche" ${categoriaPadrao === 'Lanche' ? 'selected' : ''}>Lanche</option>
              <option value="Jantar" ${categoriaPadrao === 'Jantar' ? 'selected' : ''}>Jantar</option>
            </select>
          </div>
        </div>
        <button class="btn pri" style="margin-top:12px">Adicionar ao Diário</button>
      </form>
    `);

    const frm = document.querySelector('#frmFood');
    if (frm) {
      frm.onsubmit = e => {
        e.preventDefault();
        const nome = document.querySelector('#inFoodN').value.trim();
        const kcal = Number(document.querySelector('#inFoodKcal').value);
        const ref = document.querySelector('#inFoodRef').value;
        if (nome && kcal >= 0) {
          if (!this._state.comidas) this._state.comidas = [];
          this._state.comidas.push({
            id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            d: this._activeDia,
            nome,
            kcal,
            ref
          });
          this.save();
          this._sheet.close();
          this.renderAll();
          this._toast.show('Alimento registrado no diário.');
        }
      };
    }
  }

  showAddWorkoutSheet() {
    this._sheet.open(`
      <h3 id="shT">Registrar Treino</h3>
      <form class="form" id="frmWorkout">
        <div class="f">
          <label>Tipo de Atividade</label>
          <input type="text" id="inTrTipo" placeholder="Ex: Musculação, Caminhada, Corrida" required>
        </div>
        <div class="two">
          <div class="f">
            <label>Duração (minutos)</label>
            <input type="number" id="inTrMin" placeholder="45" required min="1">
          </div>
          <div class="f">
            <label>Calorias Gastas (kcal)</label>
            <input type="number" id="inTrKcal" placeholder="250" required min="0">
          </div>
        </div>
        <button class="btn pri" style="margin-top:12px">Salvar Treino</button>
      </form>
    `);

    const frm = document.querySelector('#frmWorkout');
    if (frm) {
      frm.onsubmit = e => {
        e.preventDefault();
        const tipo = document.querySelector('#inTrTipo').value.trim();
        const min = Number(document.querySelector('#inTrMin').value);
        const kcal = Number(document.querySelector('#inTrKcal').value);
        if (tipo && min > 0) {
          if (!this._state.treinos) this._state.treinos = [];
          this._state.treinos.push({
            id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            d: this._today,
            tipo,
            min,
            kcal
          });
          this.save();
          this._sheet.close();
          this.renderAll();
          this._toast.show('Treino registrado com sucesso.');
        }
      };
    }
  }

  // --- SEGURANÇA & BLOQUEIO ---

  checkAppLock() {
    const lockEl = document.querySelector('#lock');
    if (!lockEl) return;
    if (this._state.pin && !this._unlocked) {
      lockEl.hidden = false;
      const box = lockEl.querySelector('.lockc');
      if (box) {
        PinPad.render(box, {
          mode: 'verify',
          title: 'Fit Systekna',
          sub: 'Digite seu PIN para desbloquear.',
          len: this._state.pinLen,
          bio: !!this._state.bio,
          check: async v => {
            const h = await BiometricsAdapter.hashPin(v);
            return h === this._state.pin;
          },
          onOk: () => {
            this._unlocked = true;
            lockEl.hidden = true;
            PinPad.clearActive();
            this._toast.show('Acesso liberado.');
          },
          onForgot: () => this.promptRecoverPin()
        });
      }
    } else {
      lockEl.hidden = true;
    }
  }

  promptRecoverPin() {
    this._sheet.open(`
      <h3 style="margin-top:0">Recuperação de Acesso</h3>
      <p style="font-size:13px;color:var(--soft);margin-bottom:12px">
        Cole as suas 12 palavras na ordem correta ou digite o código Hash de 12 caracteres do seu Certificado:
      </p>
      <div class="f" style="margin-bottom:12px">
        <textarea id="inpRecoverySecret" rows="3" style="width:100%;resize:none;font-family:monospace;font-size:13px" placeholder="ex: borbulha lotado gradual ... ou XXXX-XXXX-XXXX" spellcheck="false" autocomplete="off"></textarea>
      </div>
      <div id="recError" style="color:var(--bad);font-size:12px;margin-bottom:12px;min-height:16px"></div>
      <button type="button" class="btn pri block" id="btnValidateRecovery">Validar e Redefinir PIN</button>
      <button type="button" class="btn sec block" id="btnCancelRecovery" style="margin-top:8px">Voltar</button>
    `);

    const btnValidate = document.querySelector('#btnValidateRecovery');
    if (btnValidate) {
      btnValidate.onclick = async () => {
        const inp = document.querySelector('#inpRecoverySecret');
        const errEl = document.querySelector('#recError');
        if (!inp) return;
        const res = await SecurityRecoveryService.verifyRecoveryInput(inp.value.trim(), this._state.seedHash, this._state.seedWords);
        if (!res.ok) {
          if (errEl) errEl.textContent = res.message || 'Segredo incorreto.';
          return;
        }
        this._sheet.open(`
          <h3 style="margin-top:0;color:var(--accent)">Segredo Validado!</h3>
          <p style="font-size:13px;color:var(--soft)">Defina seu novo PIN de 4 a 6 dígitos:</p>
          <div id="pinBoxNewSmart"></div>
        `);
        const boxNew = document.querySelector('#pinBoxNewSmart');
        if (boxNew) {
          PinPad.renderCreationFlow(boxNew, {
            onDone: async newPin => {
              this._state.pin = await BiometricsAdapter.hashPin(newPin);
              this._state.pinLen = newPin.length;
              this.save();
              this._unlocked = true;
              const lockEl = document.querySelector('#lock');
              if (lockEl) lockEl.hidden = true;
              PinPad.clearActive();
              this._sheet.close();
              this._toast.show('Novo PIN definido com sucesso!');
            }
          });
        }
      };
    }
  }

  showChangePinSheet() {
    this._sheet.open(`
      <h3 style="margin-top:0">Alterar PIN de Acesso</h3>
      <p style="font-size:13px;color:var(--soft)">Defina um novo PIN de 4 a 6 dígitos:</p>
      <div id="pinBoxChangeSmart"></div>
    `);
    const box = document.querySelector('#pinBoxChangeSmart');
    if (box) {
      PinPad.renderCreationFlow(box, {
        onDone: async pinValue => {
          this._state.pin = await BiometricsAdapter.hashPin(pinValue);
          this._state.pinLen = pinValue.length;
          await this.ensureSeed();
          this.save();
          PinPad.clearActive();
          this._sheet.close();
          this._toast.show('PIN atualizado com sucesso!');
        }
      });
    }
  }

  async ensureSeed() {
    if (!this._state.seedWords || !this._state.seedHash) {
      const seed = await SecurityRecoveryService.generateSeed();
      this._state.seedWords = seed.words;
      this._state.seedHash = seed.hash;
      this.save();
    }
  }

  displayWordsModal() {
    const words = (this._state.seedWords || []).join(' ');
    this._sheet.open(`
      <h3 style="margin-top:0;color:var(--accent)">12 Palavras de Recuperação</h3>
      <p style="font-size:13px;color:var(--soft);margin-bottom:12px">
        Anote estas 12 palavras em ordem segura ou guarde o Certificado de Segurança:
      </p>
      <div style="grid-template-columns:repeat(3,1fr);display:grid;gap:8px;background:var(--surface-2, rgba(255,255,255,0.04));padding:12px;border-radius:12px;margin-bottom:14px">
        ${(this._state.seedWords || []).map((w, i) => `
          <div style="font-size:13px;font-family:monospace;padding:4px 6px;background:rgba(255,255,255,0.06);border-radius:6px">
            <span style="color:var(--soft);font-size:11px">${i + 1}.</span> <b>${w}</b>
          </div>
        `).join('')}
      </div>
      <div style="font-size:12px;color:var(--soft);margin-bottom:14px;word-break:break-all">
        Código Hash de Verificação: <b style="color:var(--ink);font-family:monospace">${this._state.seedHash || '—'}</b>
      </div>
      <button type="button" class="btn pri block" id="btnCopyWordsSmart">Copiar 12 Palavras</button>
      <button type="button" class="btn sec block" id="btnCloseWordsSmart" style="margin-top:8px">Fechar</button>
    `);

    const btnCopy = document.querySelector('#btnCopyWordsSmart');
    if (btnCopy) {
      btnCopy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(words);
          this._toast.show('Palavras copiadas.');
        } catch (_) {
          this._toast.show('Copie manualmente.');
        }
      };
    }
    const btnClose = document.querySelector('#btnCloseWordsSmart');
    if (btnClose) btnClose.onclick = () => this._sheet.close();
  }

  showPrivacySheet() {
    SecurityRecoveryService.getPrivacyPolicy('Fit Systekna').then(policy => {
      this._sheet.open(`
        <h3 style="margin-top:0">${policy.title}</h3>
        <p style="font-size:13px;color:var(--accent);margin-bottom:14px">${policy.summary}</p>
        <div style="max-height:60vh;overflow-y:auto;padding-right:6px">
          ${policy.sections.map(s => `
            <div style="margin-bottom:12px;background:var(--surface-2, rgba(255,255,255,0.04));padding:10px 12px;border-radius:10px">
              <b style="font-size:13px;display:block;margin-bottom:4px">${s.heading}</b>
              <p style="font-size:12px;color:var(--soft);margin:0;line-height:1.4">${s.text}</p>
            </div>
          `).join('')}
        </div>
        <button type="button" class="btn pri block" id="btnClosePrivSmart" style="margin-top:14px">Fechar</button>
      `);
      const btnClose = document.querySelector('#btnClosePrivSmart');
      if (btnClose) btnClose.onclick = () => this._sheet.close();
    });
  }

  exportJsonBackup() {
    const jsonStr = JSON.stringify(this._state, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fit-smart-backup-${this._today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this._toast.show('Backup JSON gerado com sucesso.');
  }

  promptImportJson() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json';
    inp.onchange = ev => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => {
        try {
          const imported = JSON.parse(e.target.result);
          if (imported && (imported.perfil || imported.pesos || imported.treinos)) {
            this._state = imported;
            this.save();
            this._toast.show('Backup restaurado! Recarregando...');
            setTimeout(() => window.location.reload(), 1000);
          } else {
            this._toast.show('Arquivo de backup inválido.');
          }
        } catch (err) {
          this._toast.show('Erro ao ler JSON: ' + err.message);
        }
      };
      reader.readAsText(file);
    };
    inp.click();
  }

  confirmWipeAllData() {
    this._sheet.open(`
      <h3 style="margin-top:0;color:var(--bad)">Apagar Todos os Dados</h3>
      <p style="color:var(--soft);font-size:13px">Esta ação apagará permanentemente todos os registros de saúde, refeições, treinos e senhas deste aparelho.</p>
      <div style="display:flex;gap:10px;margin-top:16px">
        <button type="button" class="btn sec flex1" id="btnCancelWipe">Cancelar</button>
        <button type="button" class="btn dng flex1" id="btnConfirmWipe">Sim, Apagar Tudo</button>
      </div>
    `);
    const btnCancel = document.querySelector('#btnCancelWipe');
    if (btnCancel) btnCancel.onclick = () => this._sheet.close();
    const btnConfirm = document.querySelector('#btnConfirmWipe');
    if (btnConfirm) {
      btnConfirm.onclick = () => {
        localStorage.removeItem('fit_state_v1');
        localStorage.removeItem('fit-systekna-v1');
        window.location.reload();
      };
    }
  }

  startOnboarding() {
    // Se não concluiu onboarding, marca como concluído com perfil padrão
    this._state.onb = true;
    this.save();
  }
}
