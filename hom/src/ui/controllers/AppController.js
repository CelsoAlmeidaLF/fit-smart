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
import { StateTransactionService } from '../../application/services/StateTransactionService.js';
import { WorkoutSessionModel } from '../../domain/models/WorkoutSessionModel.js';
import { WeightModel } from '../../domain/models/WeightModel.js';
import { MilestoneModel } from '../../domain/models/MilestoneModel.js';
import { SettingsModel } from '../../domain/models/SettingsModel.js';
import { OnboardingModel } from '../../domain/models/OnboardingModel.js';
import { OnboardingController } from './OnboardingController.js';
import { CadastrosController } from './CadastrosController.js';
import { RegistroSheets } from './RegistroSheets.js';
import { DiaryShortcutsModel } from '../../domain/models/DiaryShortcutsModel.js';
import { BODY } from '../assets/BodyMap.js';
import { iconBadge, ico } from '../assets/IconNames.js';

/**
 * Controller Central da Interface de Fit Smart (MVC / Hexagonal Presentation Layer)
 * Coordena navegação, renderização reativa, abas de configuração, onboarding e segurança
 */
export class AppController {
  constructor({ storageAdapter, healthService, workoutDietService, bottomSheet, toast, stateTransaction }) {
    this._storage = storageAdapter;
    this._tx = stateTransaction || new StateTransactionService(storageAdapter);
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
    this._mapPhoto = '';
    this._restInterval = null;
    this._restEnd = 0;
    this._activeDia = this._today;
    this._activeCfgTab = 'perfil';
    this._evoEx = '';
  }

  init() {
    const appIconEl = document.querySelector('#appIc');
    if (appIconEl) appIconEl.src = APPIC;
    this._cad = new CadastrosController(this);
    this._reg = new RegistroSheets(this);
    this._bindGlobalEvents();
    // Aplica o tema salvo SEM gravar: abrir o app não pode escrever nada no aparelho de um usuário novo.
    this.applyTheme(this._state.mode);
    this.renderAll();
    this.handleRoute();

    if (OnboardingModel.shouldRun(this._state)) {
      this.startOnboarding();
    } else {
      this._state.onb = true; // estado antigo com dados do usuário: nunca passa pelo cadastro
      this.checkAppLock();
    }
  }

  getState() {
    return this._state;
  }

  save() {
    this._storage.saveState(this._state);
  }

  /**
   * Muda o estado de forma transacional (cópia -> grava -> só então vira o estado em memória).
   * Falha de gravação ou exceção na mudança deixam o estado atual intacto e avisam o usuário.
   */
  commit(mutator, falha = 'Não foi possível salvar. Verifique o espaço livre do aparelho.') {
    const r = this._tx.commit(this._state, mutator);
    if (r.ok) {
      this._state = r.state;
    } else if (r.reason !== 'cancelled') {
      console.error('[Fit Smart] Falha ao salvar:', r.reason, r.error || '');
      this._toast.show(falha);
    }
    return r;
  }

  renderAll() {
    this.renderInicio();
    this.renderMarcos();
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
        if (group.classList.contains('tabs') && sb.scrollIntoView) sb.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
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

        // Sub-abas de Saúde (Peso | IMC)
        if (forId === 'hSeg') {
          this.showSaude(sb.dataset.v);
        }
        // Sub-abas de Diário
        else if (forId === 'dSeg') {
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
        this.deleteRecord(k, id);
        return;
      }

      // Ações Especiais de Treino e Gestão
      const actBtn = e.target.closest('[data-act]');
      if (actBtn) {
        const act = actBtn.dataset.act;
        if (act === 'semana') this.sheetSemana();
        else if (act === 'novaficha') this.sheetEditFicha();
        else if (act === 'novoex') this._cad.sheetExerc(null);
        else if (act === 'novaativ') this._cad.sheetAtiv(null);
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

      // Favoritar uma refeição do Diário [data-fav]
      const favBtn = e.target.closest('[data-fav]');
      if (favBtn) {
        this.sheetFavNew(favBtn.dataset.fav);
        return;
      }

      // Região do desenho do Mapa Muscular [data-bm]
      const bmBtn = e.target.closest('[data-bm]');
      if (bmBtn) {
        this._mapSel = this._mapSel === bmBtn.dataset.bm ? '' : bmBtn.dataset.bm;
        this.renderMapa();
        return;
      }

      // Cartão de foto do músculo [data-mp]
      const mpBtn = e.target.closest('[data-mp]');
      if (mpBtn) {
        this._mapPhoto = this._mapPhoto === mpBtn.dataset.mp ? '' : mpBtn.dataset.mp;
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
        const old = this._state.perfil || {};
        const val = id => { const el = document.querySelector(id); return el ? el.value : ''; };
        const num = id => parseFloat(String(val(id)).replace(',', '.'));
        const perfil = {
          ...old,
          nome: val('#fNome').trim(),
          alt: num('#fAlt'),
          nasc: val('#fNasc') || old.nasc || '',
          sexo: val('#fSexo') === 'f' ? 'f' : 'm',
          ini: num('#fIni'),
          meta: num('#fMeta'),
          ritmo: num('#fRit') || 0.5,
          ativ: num('#fAtv') || 1.2,
          agua: Math.max(4, Math.min(16, parseInt(val('#fAgua'), 10) || 8))
        };
        delete perfil.atv; // campo antigo (gravado por engano); o cálculo sempre usou "ativ"
        if (!(perfil.alt > 120 && perfil.alt < 230) || !(perfil.ini > 30) || !(perfil.meta > 30)) {
          this._toast.show('Confira altura e pesos.');
          return;
        }
        if (!this.commit(d => { d.perfil = perfil; }).ok) return;
        this.renderAll();
        this._toast.show('Perfil e metas salvos com sucesso.');
      };
    }

    // 8. Aparência e preferências (valem na hora e continuam valendo após recarregar)
    document.addEventListener('change', e => {
      const t = e.target;
      if (!t || !t.id) return;
      if (t.id === 'fTema') this.setThemeMode(t.value);
      else if (t.id === 'fHome') this.setHomeView(t.value);
      else if (t.id === 'fBio') this.toggleBiometrics(t);
    });
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onSys = () => { if ((this._state.mode || 'auto') === 'auto') this.applyTheme('auto'); };
      if (mq.addEventListener) mq.addEventListener('change', onSys);
    }
  }

  handleRoute() {
    let h = (location.hash || '').replace('#', '').trim();
    if (h === 'perfil') h = 'config';
    // Sem hash válido, abre na tela escolhida em Configurações ("Abrir o app em").
    const v = this._views.includes(h) ? h : SettingsModel.normalizeHome(this._state.home);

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

  /** Exclui um registro (peso, refeição ou treino) com "Desfazer" por 5 segundos. */
  deleteRecord(kind, id) {
    if (!['pesos', 'comidas', 'treinos'].includes(kind)) return;
    const probe = WeightModel.removeById(this._state[kind], id);
    if (!probe.removed) return;
    const r = this.commit(d => { d[kind] = WeightModel.removeById(d[kind], id).list; });
    if (!r.ok) return;
    this.renderAll();
    this._toast.show('Registro excluído.', () => {
      const back = this.commit(d => { d[kind] = WeightModel.restoreAt(d[kind], probe.removed, probe.index); });
      if (back.ok) {
        this.renderAll();
        this._toast.show('Registro restaurado.');
      }
    });
  }

  /** Cartão "Marcos da jornada" (um marco a cada 5 kg até a meta). */
  renderMarcos() {
    const sec = document.querySelector('#mkSec');
    const card = document.querySelector('#jMk');
    if (!sec || !card) return;
    const J = MilestoneModel.journey(this._state, this._workout.getCurrentWeight());
    sec.hidden = !J;
    if (!J) return;
    const p = this._state.perfil;
    const fmt = m => FormatUtils.formatNumber(m, m % 1 ? 1 : 0);
    const cnt = document.querySelector('#mkCnt');
    if (cnt) cnt.textContent = `${J.reached} de ${J.total}`;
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
      <ol class="stp" style="--n:${J.window.length};--p:${J.stepProgress}">${J.window.map(w => `
        <li class="${w.status}"><span class="dot">${w.status === 'ok' ? ico('check', 22) : w.isGoal && w.status === 'fu' ? ico('flag', 22) : ''}</span><b class="num">${fmt(w.kg)}</b><small>${w.isGoal ? 'meta' : 'kg'}</small></li>`).join('')}
      </ol>
      <div class="mkfoot"><span class="num">Início ${fmt(Number(p.ini))} kg</span><span class="num">${J.total > J.window.length ? (J.hiddenBefore ? '… ' : '') + 'mostrando ' + J.window.length + ' de ' + J.total + (J.hiddenAfter ? ' …' : '') : 'Um marco a cada 5 kg'}</span><span class="num">Meta ${fmt(Number(p.meta))} kg</span></div>`;
  }

  /**
   * Celebra os marcos recém-alcançados e os marca em mkOk para não repetir.
   * Devolve true se abriu a celebração.
   */
  celebrateMilestones() {
    const c = MilestoneModel.celebration(this._state);
    if (!c) return false;
    const r = this.commit(d => {
      d.mkOk = Array.isArray(d.mkOk) ? d.mkOk : [];
      d.mkOk.push(...c.novos.filter(m => !d.mkOk.includes(m)));
    });
    if (!r.ok) return false;
    const m = c.marco;
    this._sheet.open(`
      <div style="text-align:center">
        <div class="logo">${ico(c.fim ? 'award' : 'trophy', 40)}</div>
        <h3 id="shT" style="margin:16px 0 4px;font-size:22px;font-weight:600">${c.fim ? 'Meta alcançada!' : 'Marco de ' + FormatUtils.formatNumber(m, m % 1 ? 1 : 0) + ' kg!'}</h3>
        <p class="note" style="font-size:15px;margin:0 0 6px">Você já perdeu <b class="num">${FormatUtils.formatNumber(c.perdidos, 1)} kg</b> desde o início.</p>
        <p class="note" style="font-size:14px;margin:0 0 16px">${c.fim ? 'Parabéns pela dedicação. Agora o foco é manter.' : 'Continue assim: o próximo marco está a 5 kg.'}</p>
      </div>
      <button type="button" class="btn pri block" id="mkOk">Continuar</button>`);
    const ok = document.querySelector('#mkOk');
    if (ok) ok.onclick = () => this._sheet.close();
    return true;
  }

  renderInicio() {
    const p = this._state.perfil || { nome: '', ini: 80, meta: 75, ritmo: 0.5, agua: 8 };
    const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
    const energy = this._workout.getDailyEnergyBalance(this._today);
    const m = energy.targetKcal || 2000;
    const c = energy.consumedKcal || 0;
    const e = energy.burnedKcal || 0;
    const left = m + e - c;
    const set = (sel, txt) => { const el = document.querySelector(sel); if (el) el.textContent = txt; };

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

    // Jornada de peso
    const now = this._workout.getCurrentWeight();
    const tot = p.ini - p.meta;
    const lost = p.ini - now;
    const falta = Math.max(0, now - p.meta);
    const pct = tot > 0 ? Math.max(0, Math.min(100, (lost / tot) * 100)) : 0;
    const jNowEl = document.querySelector('#jNow');
    if (jNowEl) jNowEl.innerHTML = nf(now, 1) + '<small>kg</small>';
    set('#jLeft', nf(falta, 1) + ' kg');
    const jBarEl = document.querySelector('#jBar');
    if (jBarEl) jBarEl.style.setProperty('--v', pct + '%');
    set('#jPct', nf(pct) + '%');
    set('#jStart', 'Início ' + nf(p.ini, 1) + ' kg');
    set('#jGoal', 'Meta ' + nf(p.meta, 1) + ' kg');
    set('#jLost', (lost >= 0 ? '' : '+') + nf(Math.abs(lost), 1) + ' kg');
    set('#jImc', nf(BmrTdeeCalculatorModel.calculateBMI(now, Number(p.alt) || 170), 1));
    if (falta <= 0) {
      set('#jEta', 'Meta batida!');
    } else {
      const dt = new Date();
      dt.setDate(dt.getDate() + Math.ceil((falta / (p.ritmo || 0.5)) * 7));
      set('#jEta', dt.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', ''));
    }

    // Copos de água
    const w = (this._state.agua && this._state.agua[this._today]) || 0;
    const n = p.agua || 8;
    const cupsEl = document.querySelector('#cups');
    if (cupsEl) {
      cupsEl.innerHTML = Array.from({ length: n }, (_, i) =>
        `<button type="button" class="cup${i < w ? ' on' : ''}" data-c="${i}" aria-label="Copo ${i + 1}" aria-pressed="${i < w}"></button>`
      ).join('');
    }
    set('#wTxt', `${w} de ${n} copos · ${nf(w * 0.25, 2)} L`);

    // Hoje no plano
    const planoEl = document.querySelector('#hojePlano');
    if (planoEl) {
      const pt = this.planoDia(this._today);
      const okT = this.treinoFeito(this._today);
      planoEl.innerHTML = `<div class="it">${this.ico(pt.ic, pt.t === 'des' ? 't-acc' : 't-fire')}<div class="t"><b>${FormatUtils.escapeHtml(pt.n)}</b><small class="num">${pt.t === 'des' ? 'Recupere: sono e água em dia' : pt.min + ' min · ~' + nf(pt.kcal) + ' kcal'}</small></div>${okT ? '<span class="badge ok">Feito</span>' : pt.t === 'des' ? '' : `<button type="button" class="btn pri sm" data-go="${this.goKey(pt)}">Começar</button>`}</div>`;
    }
  }

  renderBars() {
    const kBars = document.querySelector('#kBars');
    if (!kBars) return;
    const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
    const dias = Array.from({ length: 7 }, (_, i) => {
      const x = new Date(this._today + 'T12:00');
      x.setDate(x.getDate() - 6 + i);
      return x.toISOString().slice(0, 10);
    });
    const m = this._workout.getDailyEnergyBalance(this._today).targetKcal || 2000;
    const V = dias.map(d => {
      const e = this._workout.getDailyEnergyBalance(d);
      return { d, c: e.consumedKcal, g: m + e.burnedKcal };
    });
    const mx = Math.max(...V.map(v => Math.max(v.c, v.g))) * 1.1 || 1;
    const wd = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

    kBars.innerHTML = V.map(v => `<div class="bar${v.d === this._today ? ' hoje' : ''}" title="${FormatUtils.formatDateBr(v.d)}: ${nf(v.c)} de ${nf(v.g)} kcal"><span class="val num">${v.c ? nf(v.c / 1000, 1) + 'k' : ''}</span><div class="col"><div class="fill${!v.c ? ' zero' : v.c > v.g ? ' over' : ''}" style="--h:${(v.c / mx) * 100}%"></div><span class="goal" style="--g:${(v.g / mx) * 100}%"></span></div><small>${wd[new Date(v.d + 'T12:00').getDay()]}</small></div>`).join('');

    const reg = V.filter(v => v.c);
    const avg = document.querySelector('#kAvg');
    if (avg) avg.textContent = reg.length ? 'Média ' + nf(reg.reduce((a, v) => a + v.c, 0) / reg.length) + ' kcal' : 'Sem registros';
  }

  renderPeso() {
    const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
    const set = (sel, txt) => { const el = document.querySelector(sel); if (el) el.textContent = txt; };
    const p = this._state.perfil || {};
    const height = Number(p.alt) || 170;
    const weight = this._workout.getCurrentWeight();
    const bmi = BmrTdeeCalculatorModel.calculateBMI(weight, height);
    const category = BmrTdeeCalculatorModel.classifyBMI(bmi);

    // Faixa ideal OMS (IMC 18,5 a 24,9)
    const hM = height / 100;
    const minIdeal = Math.round(18.5 * hM * hM * 10) / 10;
    const maxIdeal = Math.round(24.9 * hM * hM * 10) / 10;
    let diffText = 'Dentro da faixa normal';
    let diffColor = 'var(--ok)';
    if (weight > maxIdeal) {
      diffText = `${nf(Math.round((weight - maxIdeal) * 10) / 10, 1)} kg acima do limite da faixa normal`;
      diffColor = 'var(--warn)';
    } else if (weight < minIdeal) {
      diffText = `${nf(Math.round((minIdeal - weight) * 10) / 10, 1)} kg abaixo do limite da faixa normal`;
      diffColor = 'var(--warn)';
    }

    set('#imcBigVal', nf(bmi, 1));
    const badge = document.querySelector('#imcCategoryBadge');
    if (badge) {
      const rotulo = { 'abaixo do peso': ['warn', 'Abaixo do peso'], normal: ['ok', 'Peso normal'], sobrepeso: ['warn', 'Sobrepeso'] }[category]
        || ['bad', category.charAt(0).toUpperCase() + category.slice(1)];
      badge.className = 'tag ' + rotulo[0];
      badge.textContent = rotulo[1];
    }
    const pin = document.querySelector('#imcIndicator');
    if (pin) pin.style.left = Math.max(3, Math.min(97, ((bmi - 15) / 25) * 100)) + '%';
    set('#imcHeightVal', `${nf(height, height % 1 ? 1 : 0)} cm`);
    set('#imcWeightVal', `${nf(weight, 1)} kg`);
    set('#imcIdealRange', `${nf(minIdeal, 1)} a ${nf(maxIdeal, 1)} kg`);
    const dist = document.querySelector('#imcDistanceVal');
    if (dist) { dist.textContent = diffText; dist.style.color = diffColor; }

    // Registros de peso (mais recente primeiro, com a variação sobre o anterior)
    const pList = document.querySelector('#pList');
    if (pList) {
      const L = (this._state.pesos || []).slice().sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
      pList.innerHTML = L.length ? L.map((x, i) => {
        const prev = L[i + 1];
        const df = prev ? x.kg - prev.kg : 0;
        return `<div class="it"><div class="t"><b class="num">${nf(x.kg, 1)} kg</b><small>${FormatUtils.formatDateBr(x.d)}</small></div>${prev ? `<span class="v num" style="color:var(${df <= 0 ? '--ok' : '--bad'})">${df > 0 ? '+' : ''}${nf(df, 1)}</span>` : ''}<button type="button" class="del" data-del="pesos:${x.id}" aria-label="Apagar registro de ${nf(x.kg, 1)} kg">${ico('x', 22)}</button></div>`;
      }).join('') : '<div class="empty">Nenhum peso registrado ainda.</div>';
    }
    this.drawWeightChart();
  }

  drawWeightChart() {
    const s = document.querySelector('#chart');
    if (!s) return;
    const W = s.clientWidth;
    const H = s.clientHeight;
    if (!W) return;
    const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
    const range = Number((document.querySelector('#range') || {}).value) || 0;
    let P = (this._state.pesos || []).slice().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    if (range) {
      const c = new Date();
      c.setDate(c.getDate() - range);
      const ci = new Date(c.getTime() - c.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      P = P.filter(x => x.d >= ci);
    }
    const meta = Number((this._state.perfil || {}).meta) || 0;
    if (!P.length) {
      s.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle">Sem registros no período</text>`;
      return;
    }
    const ks = P.map(x => x.kg).concat(meta || []);
    const lo = Math.floor(Math.min(...ks) - 2);
    const hi = Math.ceil(Math.max(...ks) + 2);
    const t0 = new Date(P[0].d).getTime();
    const t1 = Math.max(t0 + 864e5, new Date(P[P.length - 1].d).getTime());
    const L = 34, R = 12, T = 10, B = 24;
    const X = d => L + (new Date(d).getTime() - t0) / (t1 - t0) * (W - L - R);
    const Y = k => T + (hi - k) / (hi - lo) * (H - T - B);
    const pts = P.map(x => [P.length === 1 ? W / 2 : X(x.d), Y(x.kg)]);
    const line = pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ');
    const area = line + ` L${pts[pts.length - 1][0]} ${H - B} L${pts[0][0]} ${H - B} Z`;
    const ticks = [lo, Math.round((lo + hi) / 2), hi];
    s.innerHTML = `<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3BA0EA" stop-opacity=".35"/><stop offset="1" stop-color="#3BA0EA" stop-opacity="0"/></linearGradient></defs>
      ${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
      ${meta ? `<line x1="${L}" x2="${W - R}" y1="${Y(meta)}" y2="${Y(meta)}" stroke="var(--ok)" stroke-dasharray="5 5"/><text x="${W - R}" y="${Y(meta) - 6}" text-anchor="end" style="fill:var(--ok)">meta ${nf(meta, 1)}</text>` : ''}
      <path d="${area}" fill="url(#ga)"/><path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>
      ${W > 380 ? pts.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="3.5" fill="var(--accent)"/>`).join('') : `<circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="4" fill="var(--accent)"/>`}
      <text x="${L}" y="${H - 6}">${FormatUtils.formatDateBr(P[0].d).slice(0, 5)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${FormatUtils.formatDateBr(P[P.length - 1].d).slice(0, 5)}</text>`;
  }

  /** Alterna os painéis da aba Saúde (Peso | IMC). */
  showSaude(sub) {
    const peso = document.querySelector('#hPeso');
    const imc = document.querySelector('#hImc');
    if (peso) peso.hidden = sub !== 'peso';
    if (imc) imc.hidden = sub !== 'imc';
    if (sub === 'peso') this.drawWeightChart();
  }

  renderDiario() {
    const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
    const esc = s => FormatUtils.escapeHtml(s);
    const dia = this._activeDia;
    const energy = this._workout.getDailyEnergyBalance(dia);
    const m = energy.targetKcal || 2000;
    const c = energy.consumedKcal || 0;
    const e = energy.burnedKcal || 0;
    const left = m + e - c;

    const dLbl = document.querySelector('#dLbl');
    if (dLbl) dLbl.textContent = dia === this._today ? 'Hoje' : new Date(dia + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
    const dNext = document.querySelector('#dNext');
    if (dNext) dNext.disabled = dia >= this._today;
    const set = (sel, txt) => { const el = document.querySelector(sel); if (el) el.textContent = txt; };
    set('#dMeta', nf(m + e));
    set('#dCons', nf(c));
    set('#dLeft', nf(left));
    const dLeft = document.querySelector('#dLeft');
    if (dLeft) dLeft.style.color = left < 0 ? 'var(--bad)' : '';

    const MIC = { 'Café da manhã': 'coffee', 'Almoço': 'utensils', Lanche: 'sandwich', Jantar: 'soup' };
    const dMeals = document.querySelector('#dMeals');
    if (dMeals) {
      const comidas = this._state.comidas || [];
      dMeals.innerHTML = DiaryShortcutsModel.REFEICOES.map(r => {
        const it = comidas.filter(x => x.d === dia && x.ref === r);
        const k = DiaryShortcutsModel.sumKcal(it);
        return `<div class="mb"><div class="mh"><span class="ic t-acc">${ico(MIC[r], 22)}</span><b>${r}</b><span class="k num">${k ? nf(k) + ' kcal' : ''}</span>${it.length ? `<button type="button" class="del" data-fav="${r}" aria-label="Salvar ${r} como favorita" title="Salvar como favorita">${ico('star', 22)}</button>` : ''}</div>${it.length ? it.map(x => `<div class="mi"><span class="t">${esc(x.nome || x.desc || '')}</span><span class="v num">${nf(x.kcal)}</span><button type="button" class="del" data-del="comidas:${x.id}" aria-label="Apagar ${esc(x.nome || x.desc || '')}">${ico('x', 22)}</button></div>`).join('') : '<div class="m0">Nada registrado</div>'}</div>`;
      }).join('');
    }

    // Atalhos: copiar o dia anterior e lançar uma favorita
    const atal = document.querySelector('#dAtal');
    if (!atal) return;
    const favs = this._state.favs || [];
    const pd = DiaryShortcutsModel.previousDay(dia);
    const prev = DiaryShortcutsModel.mealsOn(this._state.comidas, pd);
    const prevTotal = prev.reduce((t, x) => t + x.kcal, 0);
    atal.innerHTML = `<div class="tool" style="margin:0"><div class="f"><label for="cpSel">Copiar do dia anterior (${FormatUtils.formatDateBr(pd).slice(0, 5)})</label><select id="cpSel">${prev.length ? `<option value="*">Dia inteiro · ${nf(prevTotal)} kcal</option>${prev.map(x => `<option value="${x.ref}">${x.ref} · ${nf(x.kcal)} kcal</option>`).join('')}` : '<option value="">Nada registrado no dia anterior</option>'}</select></div><button type="button" class="btn sec" id="cpGo" ${prev.length ? '' : 'disabled'}>Copiar</button></div>
      <div class="tool" style="margin:0"><div class="f"><label for="fvSel">Refeição favorita</label><select id="fvSel">${favs.length ? favs.map(f => `<option value="${esc(f.id)}">${esc(f.nome)} · ${nf(DiaryShortcutsModel.sumKcal(f.it))} kcal</option>`).join('') : '<option value="">Nenhuma favorita ainda</option>'}</select></div><button type="button" class="btn sec" id="fvGo" ${favs.length ? '' : 'disabled'}>Lançar</button></div>
      ${favs.length ? '' : '<p class="note" style="margin:0">Toque na estrela de uma refeição registrada para salvá-la como favorita.</p>'}`;

    const addEntries = (novos, msg) => {
      if (!novos.length) return;
      const ids = novos.map(x => x.id);
      const r = this.commit(d => { d.comidas = [...(d.comidas || []), ...novos]; });
      if (!r.ok) return;
      this.renderAll();
      this._toast.show(msg, () => {
        this.commit(d => { d.comidas = (d.comidas || []).filter(x => !ids.includes(x.id)); });
        this.renderAll();
      });
    };
    const cp = document.querySelector('#cpGo');
    if (cp) cp.onclick = () => {
      const v = document.querySelector('#cpSel').value;
      if (!v) return;
      addEntries(DiaryShortcutsModel.copyFromPrevious(this._state.comidas, dia, v, FormatUtils.generateUid), (v === '*' ? 'Dia anterior' : v) + ' copiado');
    };
    const fv = document.querySelector('#fvGo');
    if (fv) fv.onclick = () => {
      const f = favs.find(x => x.id === document.querySelector('#fvSel').value);
      if (!f) return;
      addEntries(DiaryShortcutsModel.launchFavorite(f, dia, FormatUtils.generateUid), f.nome + ' lançado em ' + f.ref);
    };
  }

  /** Folha "Salvar como favorita" a partir de uma refeição do dia aberto no Diário. */
  sheetFavNew(ref) {
    const dia = this._activeDia;
    const it = (this._state.comidas || []).filter(x => x.d === dia && x.ref === ref);
    if (!it.length) return;
    const sug = 'Meu ' + (ref === 'Café da manhã' ? 'café da manhã' : ref.toLowerCase());
    this._sheet.open(`<h3 id="shT">Salvar como favorita</h3><form class="form" id="frm"><div class="f"><label for="xNome">Nome da refeição favorita</label><input id="xNome" type="text" value="${FormatUtils.escapeHtml(sug)}"></div><div class="glass list">${it.map(x => `<div class="xr"><b style="font-weight:500">${FormatUtils.escapeHtml(x.nome || x.desc || '')}</b><span class="num">${FormatUtils.formatNumber(x.kcal)} kcal</span></div>`).join('')}</div><div class="err" id="xErr" role="alert"></div><button class="btn pri">Salvar favorita</button></form>`);
    document.querySelector('#frm').onsubmit = e => {
      e.preventDefault();
      const fav = DiaryShortcutsModel.buildFavorite(this._state.comidas, dia, ref, document.querySelector('#xNome').value, FormatUtils.generateUid);
      if (!fav) { document.querySelector('#xErr').textContent = 'Dê um nome.'; return; }
      if (!this.commit(d => { d.favs = [...(d.favs || []), fav]; }).ok) return;
      this._sheet.close();
      this.renderAll();
      this._toast.show('Favorita salva');
    };
  }

  renderTreino() {
    const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
    const esc = s => FormatUtils.escapeHtml(s);
    const c = new Date();
    c.setDate(c.getDate() - 6);
    const ci = new Date(c.getTime() - c.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const wk = (this._state.treinos || []).filter(t => t.d >= ci);
    const set = (sel, txt) => { const el = document.querySelector(sel); if (el) el.textContent = txt; };
    set('#tWk', wk.length);
    set('#tMin', nf(wk.reduce((a, t) => a + (t.min || 0), 0)));
    set('#tKcal', nf(wk.reduce((a, t) => a + (t.kcal || 0), 0)));

    const tList = document.querySelector('#tList');
    if (!tList) return;
    const L = (this._state.treinos || []).slice().sort((a, b) => (a.d < b.d ? 1 : -1));
    if (!L.length) {
      tList.innerHTML = '<div class="glass empty">Nenhum treino ainda. Uma caminhada de 30 minutos já conta!</div>';
      return;
    }
    const g = {};
    L.forEach(t => { (g[t.d] = g[t.d] || []).push(t); });
    const icoTreino = t => t.ic || (/Ficha|Muscula/.test(t.tipo || '') ? 'dumb' : ((this._state.atividades || []).find(a => a.nome === t.tipo) || { ic: 'run' }).ic);
    tList.innerHTML = Object.keys(g).map(d => `<div class="grp"><span>${d === this._today ? 'Hoje' : FormatUtils.formatDateBr(d)}</span></div><div class="glass list">${g[d].map(t => `<div class="it">${this.ico(icoTreino(t))}<div class="t"><b>${esc(t.tipo || 'Treino')}</b><small class="num">${t.min || 0} min</small></div><span class="v num">${nf(t.kcal || 0)} kcal</span><button type="button" class="del" data-del="treinos:${t.id}" aria-label="Apagar">${ico('x', 22)}</button></div>`).join('')}</div>`).join('');
  }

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

  /** Selo quadrado com ícone (Lucide), como nas listas do app original. */
  ico(k, tone = 't-fire') {
    return iconBadge(k, tone);
  }

  getIcoSvg(ic) {
    return ico(ic, 22);
  }

  renderPlano() {
    const tPlano = document.querySelector('#tPlano');
    if (!tPlano) return;
    const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
    const esc = s => FormatUtils.escapeHtml(s);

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
    const dDieta = BmrTdeeCalculatorModel.calculateDailyDeficit(metabolic.weight, metabolic.height, metabolic.age, (this._state.perfil || {}).sexo === 'm', (this._state.perfil || {}).ativ || 1.2, metabolic.targetKcal) * 7;

    tPlano.innerHTML = `<div class="sec-h" style="margin-top:8px"><b>Sua semana</b><button type="button" class="link" data-act="semana">Editar semana</button></div>
  <div class="glass"><div class="week">${dias.map((d, i) => {
    const p = P[i];
    const f = this.treinoFeito(d);
    return `<div class="wd${d === this._today ? ' hoje' : ''}${p.t === 'des' ? ' des' : ''}${f ? ' ok' : ''}" title="${esc(p.n)}"><span>${nome[new Date(d + 'T12:00').getDay()]}</span><span class="ic t-fire">${this.getIcoSvg(f ? 'check' : p.ic)}</span><b class="num">${p.kcal ? nf(p.kcal) : '—'}</b></div>`;
  }).join('')}</div>
    <div class="foot">${this.ico(pt.ic, pt.t === 'des' ? 't-acc' : 't-fire')}<div class="t"><b>Hoje · ${esc(pt.n)}</b><small class="num">${pt.t === 'des' ? 'Recupere: sono e água em dia' : pt.min + ' min · ~' + nf(pt.kcal) + ' kcal'}</small></div>${okT ? '<span class="badge ok">Feito</span>' : pt.t === 'des' ? '' : `<button type="button" class="btn pri sm" style="width:auto;padding:0 16px" data-go="${this.goKey(pt)}">Começar</button>`}</div>
    <div class="foot">${this.ico('calendar', 't-acc')}<div class="t"><b>Total da semana</b><small class="num">${nf(tMin)} min de treino</small></div><b class="num">~${nf(tTr)} kcal</b></div></div>
  <div class="sec-h"><b>Projeção semanal</b></div>
  <div class="glass pad"><div class="mini" style="margin-top:0"><div><small>Dieta</small><b class="num">−${nf(dDieta)}</b></div><div><small>Treinos</small><b class="num">−${nf(tTr)}</b></div><div><small>Perda</small><b class="num">~${nf((dDieta + tTr) / 7700, 2)} kg</b></div></div>
  <p class="note" style="margin:10px 2px 0">Em kcal por semana; 7.700 kcal ≈ 1 kg de gordura. Só com a dieta: ~${nf(dDieta / 7700, 2)} kg. Vale se você não comer de volta o gasto dos treinos.</p></div>`;
  }

  renderFichas() {
    const tFichas = document.querySelector('#tFichas');
    if (!tFichas) return;
    const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
    const esc = s => FormatUtils.escapeHtml(s);
    const fichas = Object.entries(this._state.fichas || {});
    const cargas = this._state.cargas || {};

    tFichas.innerHTML = `<div class="sec-h" style="margin-top:8px"><b>${fichas.length} fichas</b><a class="link" href="#cadastros" data-cad="fic">Gerenciar</a></div>
  ${fichas.map(([k, F]) => `<details class="glass acc"><summary>${this.ico('dumb')}<div class="t"><b>${esc(F.nome)}</b><small class="num">${F.ex.length} exercícios · ${F.min} min · ~${nf(this.kcalDe(F.met, F.min))} kcal</small></div>${ico('chevron-down', 22, 'chev')}</summary>
    <div class="bd">${F.ex.map(e => `<div class="xr"><b style="font-weight:500">${esc(e.n)}</b><span class="num">${esc(e.sr)}</span>${cargas[e.n] ? `<small class="num">Última carga: ${nf(cargas[e.n], 1)} kg</small>` : ''}</div>`).join('')}
    <div style="padding:10px 14px 0"><button type="button" class="btn pri sm" data-go="f:${k}">Começar treino</button></div></div></details>`).join('') || '<div class="glass empty">Nenhuma ficha. Crie a sua em Cadastros, na aba Fichas.</div>'}
  <p class="note">Carga: termine cada série com 2 repetições de folga e aumente quando ficar fácil. Descanse 60–90 s entre séries.</p>`;
  }

  renderTreinoEvo() {
    const tEvo = document.querySelector('#tEvo');
    if (!tEvo) return;
    const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
    const esc = s => FormatUtils.escapeHtml(s);
    const hcarga = this._state.hcarga || {};
    const nomes = Object.keys(hcarga).filter(n => hcarga[n] && hcarga[n].length).sort((a, b) => a.localeCompare(b, 'pt'));
    if (!this._evoEx || !nomes.includes(this._evoEx)) this._evoEx = nomes[0] || '';
    const H = this._evoEx ? (hcarga[this._evoEx] || []) : [];
    const ini = H[0];
    const ult = H[H.length - 1];
    const gan = ini && ult ? ult.kg - ini.kg : 0;

    tEvo.innerHTML = `<div class="f" style="margin-top:12px"><label for="evSel">Exercício</label><select id="evSel">${nomes.length ? nomes.map(n => `<option${n === this._evoEx ? ' selected' : ''}>${esc(n)}</option>`).join('') : '<option value="">Nenhuma carga registrada ainda</option>'}</select></div>
  ${H.length ? `<div class="glass pad" style="margin-top:12px"><div class="mini" style="margin:0 0 14px"><div><small>Inicial</small><b class="num">${nf(ini.kg, 1)} kg</b></div><div><small>Atual</small><b class="num">${nf(ult.kg, 1)} kg</b></div><div><small>Evolução</small><b class="num" style="color:var(${gan >= 0 ? '--ok' : '--bad'})">${gan >= 0 ? '+' : ''}${nf(gan, 1)} kg</b></div></div><div class="evo"><svg id="evoSvg"></svg></div></div>
  <div class="sec-h"><b>Registros</b><span style="color:var(--soft);font-size:13px">${H.length} treinos</span></div>
  <div class="glass list">${[...H].reverse().slice(0, 8).map((h, i, a) => { const p = a[i + 1]; const df = p ? h.kg - p.kg : 0; return `<div class="it"><div class="t"><b class="num">${nf(h.kg, 1)} kg${h.pr ? ' <span class="tag ok" style="margin-left:6px">Recorde</span>' : ''}</b><small>${FormatUtils.formatDateBr(h.d)}</small></div>${p && df ? `<span class="v num" style="color:var(${df > 0 ? '--ok' : '--bad'})">${df > 0 ? '+' : ''}${nf(df, 1)}</span>` : ''}</div>`; }).join('')}</div>`
    : '<div class="glass empty" style="margin-top:12px">Ao concluir um treino da ficha, anote a carga de cada exercício. A evolução aparece aqui.</div>'}`;

    const evSel = document.querySelector('#evSel');
    if (evSel) evSel.onchange = () => { this._evoEx = evSel.value; this.renderTreinoEvo(); };
    if (H.length) setTimeout(() => this.drawEvo(), 50);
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
    const esc = s => FormatUtils.escapeHtml(s);
    const B = BODY[this._mapV] || BODY.front;
    const sel = B.m.find(m => m.id === this._mapSel);
    if (!sel) this._mapSel = '';
    const st = this._state;
    const exBy = n => (st.exercicios || []).find(x => x.nome === n);
    const fg = new Set(this._mapF && st.fichas && st.fichas[this._mapF] ? st.fichas[this._mapF].ex.map(e => (exBy(e.n) || {}).g).filter(Boolean) : []);
    const W = 361.156;
    const H = 541.867;
    let pill = '';
    if (sel) {
      const tw = sel.pt.length * 7.4 + 22;
      const x = Math.min(W - tw / 2 - 4, Math.max(tw / 2 + 4, sel.a[0]));
      const y = sel.a[1] - 30;
      pill = `<g class="pill"><rect x="${x - tw / 2}" y="${y - 13}" width="${tw}" height="24" rx="12"/><text x="${x}" y="${y + 4}">${esc(sel.pt)}</text></g>`;
    }
    const exs = sel ? (st.exercicios || []).filter(x => x.g === sel.g).sort((a, b) => a.nome.localeCompare(b.nome, 'pt')) : [];

    // Fotos individuais (data.zip): cartões por músculo da vista atual; selecionar um abre o detalhe com a foto.
    const side = this._mapV === 'back' ? 'posterior' : 'anterior';
    const photoSel = MUSCLE_CATALOG.find(m => m.id === this._mapPhoto && m.v === side);
    if (!photoSel) this._mapPhoto = '';
    const marked = MUSCLE_CATALOG.filter(m => m.v === side && fg.has(m.g)).map(m => m.id);

    tMapa.innerHTML = `<div class="two" style="margin-top:12px"><div class="f"><label>Vista</label><div class="segc" data-for="mapVLocal" role="group"><button type="button" data-v="front" aria-pressed="${this._mapV === 'front'}">Frente</button><button type="button" data-v="back" aria-pressed="${this._mapV === 'back'}">Costas</button></div></div>
  <div class="f"><label for="mF">Destacar ficha</label><select id="mF"><option value="">Nenhuma</option>${Object.entries(st.fichas || {}).map(([k, f]) => `<option value="${k}"${k === this._mapF ? ' selected' : ''}>${esc(f.nome)}</option>`).join('')}</select></div></div>
  <div class="f" style="margin-top:12px"><label for="mS">Músculo</label><select id="mS"><option value="">Selecione ou toque no desenho…</option>${B.m.map((m, i) => `<option value="${m.id}"${m.id === this._mapSel ? ' selected' : ''}>${i + 1}. ${esc(m.pt)}</option>`).join('')}</select></div>
  <div class="glass pad" style="margin-top:12px"><div class="body"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa muscular, vista ${this._mapV === 'front' ? 'frontal' : 'posterior'}">
    <image class="lt" href="${B.img.light}" width="${W}" height="${H}"/><image class="dk" href="${B.img.dark}" width="${W}" height="${H}"/>
    ${B.m.map(m => `<path data-bm="${m.id}" d="${m.d}" transform="translate(${m.t[0]} ${m.t[1]})" class="${m.id === this._mapSel ? 'on' : fg.has(m.g) ? 'fic' : ''}"><title>${esc(m.pt)}</title></path>`).join('')}
    ${B.m.map((m, i) => `<g class="mk${m.id === this._mapSel ? ' on' : ''}" data-bm="${m.id}"><circle cx="${m.a[0]}" cy="${m.a[1]}" r="10"/><text x="${m.a[0]}" y="${m.a[1] + 4}">${i + 1}</text></g>`).join('')}${pill}
  </svg></div>
  ${this._mapF ? `<p class="note" style="text-align:center;margin-top:6px"><span style="color:var(--fire);font-weight:600">Laranja</span>: músculos trabalhados na ${esc(st.fichas[this._mapF].nome)}</p>` : ''}</div>
  <div class="sec-h"><b>Músculos · ${this._mapV === 'front' ? 'frente' : 'costas'}</b></div>
  <div class="glass leg">${B.m.map((m, i) => `<div class="${m.id === this._mapSel ? 'on' : ''}"><i>${i + 1}</i><span>${esc(m.pt)}<small>${esc(m.la)}</small></span></div>`).join('')}</div>
  ${sel ? `<div class="sec-h"><b>Exercícios · ${esc(sel.g)}</b><button type="button" class="link" data-newex="${esc(sel.g)}">+ Cadastrar</button></div><div class="glass list">${exs.length ? exs.map(x => `<div class="it"><div class="t"><b>${esc(x.nome)}</b><small>${esc(x.sr)}</small></div></div>`).join('') : '<div class="empty">Nenhum exercício cadastrado para este grupo.</div>'}</div>` : ''}
  <div class="sec-h"><b>Fotos dos músculos</b></div>
  ${photoSel ? `<div class="glass pad mapfig-sel" style="margin-bottom:12px"><div class="dhero dsm s-new">${MuscleFigureRenderer.renderMuscleImage(photoSel, { size: 'detail' })}</div><div><b>${esc(photoSel.n)}</b><small style="display:block;color:var(--soft)">${esc(photoSel.r)}</small><p style="font-size:12px;line-height:1.4;margin:6px 0 0">${esc(photoSel.d || '')}</p></div></div>` : ''}
  <div class="mlegbox" style="margin-bottom:12px">${MuscleFigureRenderer.renderLegend(MUSCLE_CATALOG, {}, { viewKey: this._mapV, selectedId: this._mapPhoto, markedIds: marked, attr: 'data-mp', showStatus: false })}</div>
  <p class="note">Toque num músculo do desenho para ver o nome e os exercícios. Ilustração: js-rich-body-highlighter (licença MIT).</p>`;

    const mF = document.querySelector('#mF');
    if (mF) mF.onchange = () => { this._mapF = mF.value; this.renderMapa(); };
    const mS = document.querySelector('#mS');
    if (mS) mS.onchange = () => { this._mapSel = mS.value; this.renderMapa(); };
    tMapa.querySelectorAll('.segc[data-for="mapVLocal"] button').forEach(btn => {
      btn.onclick = () => { this._mapV = btn.dataset.v; this._mapSel = ''; this._mapPhoto = ''; this.renderMapa(); };
    });
  }

  handleStartWorkout(goKey) {
    if (!goKey) return;
    const [t, id] = goKey.split(':');
    const pt = this.planoDia(this._today);
    const min = (pt.t === t && pt.id === id) ? pt.min : 0;
    if (t === 'f') {
      this.sheetFicha(id, min);
    } else {
      this.showAddWorkoutSheet(id, min);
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

    const nfm = (n, d = 0) => FormatUtils.formatNumber(n, d);
    this._sheet.open(`<h3 id="shT">Plano da semana</h3><form class="form" id="frmSemana">${ord.map(g => {
      const e = sem[g] || { t: 'des' };
      return `<div class="exr" style="grid-template-columns:minmax(0,1fr) 84px"><div class="f"><label for="sd${g}">${nome[g]}</label><select id="sd${g}">${optsPlano(e)}</select></div><div class="f"><label for="sm${g}">Min</label><input id="sm${g}" type="number" inputmode="numeric" min="5" max="300" value="${e.min || (e.t === 'a' ? 30 : 50)}"></div><small class="num" id="sk${g}" style="grid-column:1/-1;color:var(--soft);margin:-4px 2px 0"></small></div>`;
    }).join('')}
      <div class="glass pad" style="display:flex;justify-content:space-between;align-items:baseline"><span style="color:var(--soft)">Total da semana</span><b class="num" style="font-size:20px" id="sTot">0 kcal</b></div><button class="btn pri">Salvar plano</button></form>`);

    const read = g => {
      const v = document.querySelector('#sd' + g).value;
      const min = parseInt(document.querySelector('#sm' + g).value, 10) || 0;
      if (v === 'des') return { t: 'des' };
      const [tp, id] = v.split(':');
      return { t: tp, id, min };
    };
    const kc = e => {
      const fichas = this._state.fichas || {};
      const ats = this._state.atividades || [];
      if (e.t === 'f' && fichas[e.id]) return this.kcalDe(fichas[e.id].met, e.min);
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
      if (!this.commit(d => { d.semana = novaSem; }).ok) return;
      this._sheet.close();
      this.renderAll();
      this._toast.show('Plano salvo');
    };
  }

  sheetFicha(k, minP) {
    const F = (this._state.fichas || {})[k];
    if (!F) return;
    const esc = s => FormatUtils.escapeHtml(s);
    const fmtT = v => Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0');
    const rest = this._state.rest || 90;
    const INT = [[3.5, 'Leve'], [5, 'Moderada'], [6, 'Intensa']];
    const met = INT.some(x => x[0] === Number(F.met)) ? Number(F.met) : 3.5;

    this._sheet.open(`<h3 id="shT">${esc(F.nome)}</h3><div class="rest glass" id="restBox">${ico('timer', 22)}<div class="t"><small>Descanso</small><b class="num" id="rTVal">${fmtT(rest)}</b></div><select id="rSelTime" aria-label="Tempo de descanso">${[45, 60, 90, 120, 180].map(v => `<option value="${v}"${v === rest ? ' selected' : ''}>${fmtT(v)}</option>`).join('')}</select><button type="button" class="btn pri sm" id="rGoTimer">Iniciar</button></div><p class="note" style="margin:-4px 2px 10px">Marque o exercício ao terminar cada série; o descanso começa sozinho.</p><div id="xExList">${F.ex.map((e, i) => `<div class="ex"><button type="button" class="ck" data-ck="${i}" aria-pressed="false" aria-label="Concluir ${esc(e.n)}">${ico('check', 22)}</button><div><b>${esc(e.n)}</b><small>${esc(e.sr)}</small></div><input inputmode="decimal" placeholder="kg" aria-label="Carga em kg de ${esc(e.n)}" data-i="${i}" value="${(this._state.cargas && this._state.cargas[e.n]) ?? ''}"></div>`).join('')}</div>
      <form class="form" id="frmFinishFicha" style="margin-top:14px"><div class="f"><label for="xMinFicha">Duração (min)</label><input id="xMinFicha" type="number" inputmode="numeric" min="1" value="${minP || F.min || 50}"></div><div class="f"><label>Intensidade</label><div class="segc" data-for="xInt" role="group">${INT.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === met}">${l}</button>`).join('')}</div><input type="hidden" id="xInt" value="${met}"></div><div class="glass pad" style="text-align:center"><small style="color:var(--soft)">Gasto estimado</small><div style="font:300 30px var(--font)" class="num" id="xEstFicha">0 kcal</div></div><div class="err" id="xErr" role="alert"></div><button class="btn pri">Concluir treino</button></form>`);

    // Cálculo do gasto pela intensidade escolhida
    const minInput = document.querySelector('#xMinFicha');
    const estEl = document.querySelector('#xEstFicha');
    const intens = () => Number(document.querySelector('#xInt').value) || met;
    const kcalAtual = () => this.kcalDe(intens(), parseInt(minInput.value, 10) || 0);
    const updateEst = () => { estEl.textContent = FormatUtils.formatNumber(kcalAtual()) + ' kcal'; };
    minInput.oninput = updateEst;
    document.querySelector('#xInt').onchange = updateEst;
    updateEst();

    const rSel = document.querySelector('#rSelTime');
    if (rSel) rSel.onchange = () => {
      this.commit(d => { d.rest = Number(rSel.value); });
      if (!this._restInterval) document.querySelector('#rTVal').textContent = fmtT(Number(rSel.value));
    };

    // Exercício concluído: marca e dispara o descanso
    document.querySelectorAll('.ck[data-ck]').forEach(btn => {
      btn.onclick = () => {
        const on = btn.getAttribute('aria-pressed') !== 'true';
        btn.setAttribute('aria-pressed', on);
        if (on) this.startRestTimer();
      };
    });

    const rGoBtn = document.querySelector('#rGoTimer');
    if (rGoBtn) rGoBtn.onclick = () => { if (this._restInterval) this.stopRestTimer(); else this.startRestTimer(); };

    const frm = document.querySelector('#frmFinishFicha');
    if (frm) {
      frm.onsubmit = e => {
        e.preventDefault();
        const min = parseInt(document.querySelector('#xMinFicha').value, 10);
        const loads = [...document.querySelectorAll('#xExList input[data-i]')]
          .map(inp => ({ index: Number(inp.dataset.i), raw: inp.value }));
        const doneCount = document.querySelectorAll('#xExList .ck[aria-pressed="true"]').length;

        // 1) Calcula tudo sem tocar no estado (regra de domínio pura).
        const res = WorkoutSessionModel.record({
          ficha: F,
          loads,
          doneCount,
          min,
          kcal: kcalAtual(),
          today: this._today,
          id: FormatUtils.generateUid(),
          cargas: this._state.cargas,
          hcarga: this._state.hcarga
        });
        if (!res.ok) {
          this._toast.show(res.error);
          return;
        }

        // 2) Grava de uma vez: se falhar, nada muda em memória nem no aparelho.
        const saved = this.commit(d => {
          d.cargas = res.cargas;
          d.hcarga = res.hcarga;
          d.treinos = d.treinos || [];
          d.treinos.push(res.treino);
        });
        if (!saved.ok) return; // a folha continua aberta para tentar de novo

        const prs = res.prs;
        this.stopRestTimer();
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

  _fmtRest(v) {
    return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0');
  }

  startRestTimer() {
    const rSel = document.querySelector('#rSelTime');
    const segs = parseInt(rSel ? rSel.value : 90, 10) || 90;
    this._restEnd = Date.now() + segs * 1000;
    const rGo = document.querySelector('#rGoTimer');
    if (rGo) rGo.textContent = 'Parar';
    const box = document.querySelector('#restBox');
    if (box) { box.classList.add('run'); box.classList.remove('done'); }
    if (this._restInterval) clearInterval(this._restInterval);
    this._restInterval = setInterval(() => this.tickRestTimer(), 250);
    this.tickRestTimer();
  }

  tickRestTimer() {
    const el = document.querySelector('#rTVal');
    if (!el) {
      this.stopRestTimer();
      return;
    }
    const left = Math.max(0, Math.round((this._restEnd - Date.now()) / 1000));
    el.textContent = this._fmtRest(left);
    if (!left) {
      this.stopRestTimer();
      const box = document.querySelector('#restBox');
      if (box) box.classList.add('done');
      WebAudioAdapter.beep();
      el.textContent = 'Bora!';
      setTimeout(() => {
        const b2 = document.querySelector('#restBox');
        const t2 = document.querySelector('#rTVal');
        const sel = document.querySelector('#rSelTime');
        if (b2) b2.classList.remove('done');
        if (t2 && sel) t2.textContent = this._fmtRest(parseInt(sel.value, 10) || 90);
      }, 4000);
    }
  }

  stopRestTimer() {
    if (this._restInterval) {
      clearInterval(this._restInterval);
      this._restInterval = null;
    }
    const rGo = document.querySelector('#rGoTimer');
    if (rGo) rGo.textContent = 'Iniciar';
    const box = document.querySelector('#restBox');
    if (box) box.classList.remove('run');
    const el = document.querySelector('#rTVal');
    const sel = document.querySelector('#rSelTime');
    if (el && sel && el.textContent !== 'Bora!') el.textContent = this._fmtRest(parseInt(sel.value, 10) || 90);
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
              <button type="button" class="btn sm dng rm-ex" data-rm="${idx}" aria-label="Remover exercício" style="padding:0;height:32px;width:32px;display:inline-grid;place-items:center">${ico('x', 18)}</button>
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
          <button type="button" class="btn sm dng rm-ex" aria-label="Remover exercício" style="padding:0;height:32px;width:32px;display:inline-grid;place-items:center">${ico('x', 18)}</button>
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

        const r = this.commit(d => {
          d.fichas = d.fichas || {};
          let id = isNew ? FormatUtils.generateUid() : k;
          while (isNew && d.fichas[id]) id = FormatUtils.generateUid();
          d.fichas[id] = { nome, min, met, ex: exs };
        });
        if (!r.ok) return;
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
    if (atvEl) atvEl.value = String(p.ativ || 1.2);
    const aguaEl = document.querySelector('#fAgua');
    if (aguaEl) aguaEl.value = p.agua || 8;
    const sexoEl = document.querySelector('#fSexo');
    if (sexoEl) sexoEl.value = p.sexo === 'f' ? 'f' : 'm';
    const temaEl = document.querySelector('#fTema');
    if (temaEl) temaEl.value = SettingsModel.normalizeMode(this._state.mode);
    const homeEl = document.querySelector('#fHome');
    if (homeEl) homeEl.value = SettingsModel.normalizeHome(this._state.home);
    this.syncSegments();
    this.renderBiometrics();

    // Seus números (Mifflin-St Jeor)
    const calcEl = document.querySelector('#calc');
    if (calcEl) {
      const m = this._workout.getMetabolicSummary();
      const nf = (n, d = 0) => FormatUtils.formatNumber(n, d);
      const alt = Number(p.alt) || 170;
      const rows = [
        ['Idade', m.age + ' anos'],
        ['Gasto em repouso (TMB)', nf(m.bmr) + ' kcal'],
        ['Gasto diário estimado', nf(m.tdee) + ' kcal'],
        ['Meta diária para emagrecer', nf(m.targetKcal) + ' kcal'],
        ['IMC atual', nf(m.bmi, 1) + ' · ' + m.bmiCategory],
        ['Peso ideal (IMC 25)', nf(25 * (alt / 100) ** 2, 1) + ' kg']
      ];
      calcEl.innerHTML = rows.map(r => `<div class="it"><div class="t"><b>${r[0]}</b></div><span class="v num">${r[1]}</span></div>`).join('');
    }
  }

  /** Alinha os botões segmentados (Sexo, Tema...) com o valor do campo oculto. */
  syncSegments() {
    document.querySelectorAll('.segc[data-for], .tabs[data-for]').forEach(g => {
      const hidden = document.getElementById(g.dataset.for);
      if (!hidden) return;
      g.querySelectorAll('button[data-v]').forEach(b => {
        const on = b.dataset.v === hidden.value;
        b.setAttribute('aria-pressed', on);
        b.classList.toggle('on', on);
      });
    });
  }

  /** Estado do interruptor de biometria em Configurações. */
  async renderBiometrics() {
    const sw = document.querySelector('#fBio');
    if (!sw) return;
    const tx = document.querySelector('#bioTx');
    sw.checked = !!this._state.bio;
    const available = await BiometricsAdapter.isAvailable();
    const hasPin = !!this._state.pin;
    sw.disabled = !this._state.bio && (!available || !hasPin);
    if (tx) {
      tx.textContent = !hasPin && !this._state.bio
        ? 'Crie um PIN para poder usar a biometria'
        : available || this._state.bio
        ? 'Digital ou reconhecimento facial do aparelho'
        : 'Disponível no app instalado, em aparelhos com digital ou reconhecimento facial';
    }
  }

  /** Liga/desliga o desbloqueio por biometria (WebAuthn do próprio aparelho; o PIN continua valendo). */
  async toggleBiometrics(sw) {
    if (sw.checked) {
      try {
        if (!this._state.pin) throw new Error('sem-pin');
        const credId = await BiometricsAdapter.registerCredential();
        if (!this.commit(d => { d.bio = credId; }).ok) throw new Error('sem-gravacao');
        this._toast.show('Biometria ativada.');
      } catch (err) {
        sw.checked = false;
        this._toast.show(this._state.pin ? 'Não foi possível ativar a biometria.' : 'Crie um PIN antes de ativar a biometria.');
      }
    } else {
      if (this.commit(d => { delete d.bio; }).ok) this._toast.show('Biometria desativada.');
      else sw.checked = true;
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
    this._cad.render();
  }

  renderCadastrosSubtab(tab) {
    this._cad.setKind(tab);
  }

  /** Aplica o tema na tela. "auto" segue o sistema (prefers-color-scheme). Não grava. */
  applyTheme(mode) {
    const prefersDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const resolved = SettingsModel.resolveTheme(mode, prefersDark);
    const root = document.documentElement;
    root.dataset.mode = resolved;
    root.classList.toggle('dark', resolved === 'dark');
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = resolved === 'dark' ? '#0B1B33' : '#DCEBFA';
  }

  /** Escolha do usuário em Configurações: grava e aplica. */
  setThemeMode(mode) {
    const m = SettingsModel.normalizeMode(mode);
    if (this.commit(d => { d.mode = m; }).ok) this.applyTheme(m);
  }

  setHomeView(view) {
    const h = SettingsModel.normalizeHome(view);
    this.commit(d => { d.home = h; });
  }

  // --- MODAIS DE INSERÇÃO ---

  showAddWeightSheet() {
    const cur = this._workout.getCurrentWeight();
    this._sheet.open(`
      <h3 id="shT">Registrar Peso</h3>
      <form class="form" id="frmWeight" novalidate>
        <div class="f">
          <label for="inKg">Peso (kg)</label>
          <input type="number" step="0.1" id="inKg" value="${FormatUtils.escapeHtml(cur)}" required inputmode="decimal">
        </div>
        <div class="f">
          <label for="inD">Data</label>
          <input type="date" id="inD" value="${this._today}" max="${this._today}" required>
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
        const showErr = msg => { if (errEl) errEl.textContent = msg; };
        const kgRes = WeightModel.validateKg(document.querySelector('#inKg').value);
        if (!kgRes.ok) return showErr(kgRes.error);
        const dRes = WeightModel.validateDate(document.querySelector('#inD').value, this._today);
        if (!dRes.ok) return showErr(dRes.error);

        // Mesmo dia = substitui o registro anterior (regra do bkp).
        const r = this.commit(d => {
          d.pesos = WeightModel.upsert(d.pesos, { id: FormatUtils.generateUid(), d: dRes.d, kg: kgRes.kg });
        });
        if (!r.ok) return showErr('Não foi possível salvar o peso.');
        this.renderAll();
        if (!this.celebrateMilestones()) {
          this._sheet.close();
          this._toast.show('Peso registrado com sucesso.');
        }
      };
    }
  }

  showAddFoodSheet(categoriaPadrao) {
    this._reg.comida(categoriaPadrao);
  }

  showAddWorkoutSheet(id, minP) {
    this._reg.treino(id, minP);
  }

  // --- SEGURANÇA & BLOQUEIO ---

  checkAppLock() {
    const lockEl = document.querySelector('#lock');
    if (!lockEl) return;
    if (this._state.pin && !this._unlocked) {
      lockEl.hidden = false;
      const box = lockEl.querySelector('.lockc');
      if (box) {
        const unlock = () => {
          this._unlocked = true;
          lockEl.hidden = true;
          PinPad.clearActive();
          this._toast.show('Acesso liberado.');
        };
        // Biometria é só atalho: o PIN continua valendo e é o único caminho se ela falhar.
        const tryBio = async () => {
          if (this._state.bio && await BiometricsAdapter.verifyCredential(this._state.bio)) unlock();
        };
        PinPad.render(box, {
          mode: 'verify',
          title: 'Fit Systekna',
          sub: 'Digite seu PIN para desbloquear.',
          len: this._state.pinLen,
          bio: !!this._state.bio,
          onBio: tryBio,
          check: async v => {
            const h = await BiometricsAdapter.hashPin(v);
            return h === this._state.pin;
          },
          onOk: unlock,
          onForgot: () => this.promptRecoverPin()
        });
        if (this._state.bio) setTimeout(tryBio, 350);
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
        localStorage.removeItem('fit-systekna-v1.corrompido');
        window.location.reload();
      };
    }
  }

  /**
   * Cadastro inicial em 5 passos (aparelho novo). Só chega aqui quando OnboardingModel.shouldRun():
   * sem flag de cadastro E sem nenhum dado do usuário.
   */
  startOnboarding() {
    const onb = new OnboardingController({
      getState: () => this._state,
      commit: fn => this.commit(fn),
      today: this._today,
      toast: this._toast,
      onShowPolicy: () => this.showPrivacySheet(),
      onDone: () => {
        this._unlocked = true; // acabou de criar o PIN: não pede de novo
        this.renderAll();
        this.handleRoute();
      }
    });
    onb.start();
  }
}
