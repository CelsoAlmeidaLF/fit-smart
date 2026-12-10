// @ts-nocheck
import { FormatUtils } from '../../domain/utils/FormatUtils.js';
import { SettingsModel } from '../../domain/models/SettingsModel.js';
import { BiometricsAdapter } from '../../infrastructure/security/BiometricsAdapter.js';
import { PinGuardService } from '../../application/services/PinGuardService.js';
import { PinLockPolicy } from '../../domain/models/PinLockPolicy.js';
import { SecurityRecoveryService } from '../../infrastructure/security/SecurityRecoveryService.js';
import { PinPad } from '../components/PinPad.js';
import { ThemePickerRenderer } from '../components/ThemePickerRenderer.js';
import { escapeHtml } from '../../domain/utils/HtmlSanitizer.js';
import { ico } from '../assets/IconNames.js';
const SECURITY_FIELDS = ['pin', 'pinLen', 'pinFails', 'pinLockUntil', 'bio', 'seedWords', 'seedHash'];
/**
 * Controller de Configurações, Segurança (PBKDF2 + PinGuard + Cofre AES-GCM),
 * Backup Seguro e Sincronização Cross-App (Fit Smart)
 */
export class SettingsViewController {
    constructor(app) {
        this._app = app;
    }
    static stripSecurityFields(state) {
        const clean = structuredClone(state || {});
        SECURITY_FIELDS.forEach(k => delete clean[k]);
        return clean;
    }
    static keepLocalSecurity(imported, current) {
        const next = structuredClone(imported || {});
        const cur = current || {};
        SECURITY_FIELDS.forEach(k => {
            if (cur[k] !== undefined)
                next[k] = structuredClone(cur[k]);
            else
                delete next[k];
        });
        return next;
    }
    bindSettingsEvents() {
        const app = this._app;
        const pinBtn = document.querySelector('#bPin');
        if (pinBtn)
            pinBtn.onclick = () => this.showChangePinSheet();
        const certBtn = document.querySelector('#bCert');
        if (certBtn) {
            certBtn.onclick = () => {
                this.requirePin('Certificado de Segurança', 'Digite seu PIN para emitir o certificado.', async () => {
                    app._sheet.close();
                    await this.ensureSeed();
                    try {
                        const st = app.getState();
                        await SecurityRecoveryService.downloadSecurityCertificate({
                            appName: 'Fit Systekna',
                            words: st.seedWords,
                            hash: st.seedHash
                        });
                        app._toast.show('Certificado de Segurança baixado.');
                    }
                    catch (e) {
                        app._toast.show('Erro ao emitir PDF: ' + e.message);
                    }
                });
            };
        }
        const wordsBtn = document.querySelector('#bWords');
        if (wordsBtn) {
            wordsBtn.onclick = () => {
                this.requirePin('Confirmação de Segurança', 'Digite seu PIN para visualizar suas 12 palavras de recuperação.', async () => {
                    await this.ensureSeed();
                    this.displayWordsModal();
                });
            };
        }
        const privBtn = document.querySelector('#bPriv');
        if (privBtn)
            privBtn.onclick = () => this.showPrivacySheet();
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
                        if (choiceResult.outcome === 'accepted')
                            app._toast.show('Instalação iniciada com sucesso!');
                        window.deferredPwaPrompt = null;
                    });
                }
                else {
                    app._sheet.open(`
            <h3 style="margin-top:0">Instalação do Aplicativo</h3>
            <p style="font-size:14px;color:var(--soft);line-height:1.5">Este aplicativo funciona como um PWA offline de alta performance. Para adicioná-lo:</p>
            <div class="glass pad" style="margin:12px 0;font-size:13px;line-height:1.6">
              <b>No Chrome / Android:</b> Toque no menu do navegador (três pontos) e selecione <b>"Instalar aplicativo"</b> ou <b>"Adicionar à tela inicial"</b>.<br><br>
              <b>No Safari / iOS:</b> Toque no botão de <b>Compartilhar</b> e selecione <b>"Adicionar à Tela de Início"</b>.
            </div>
            <button class="btn pri block" id="bOkInst">Entendido</button>
          `);
                    const bOkInst = document.querySelector('#bOkInst');
                    if (bOkInst)
                        bOkInst.onclick = () => app._sheet.close();
                }
            };
        }
        const bindDoacao = (sel, tab, msg) => {
            const btn = document.querySelector(sel);
            if (!btn)
                return;
            btn.onclick = () => {
                if (window.Doacao && typeof window.Doacao.abrir === 'function')
                    window.Doacao.abrir(tab);
                else
                    app._toast.show(msg);
            };
        };
        bindDoacao('#bApoiarSmart', undefined, 'Módulo de doação indisponível');
        bindDoacao('#bAvaliarSmart', 'avaliar', 'Módulo de avaliação indisponível');
        bindDoacao('#bSugerirSmart', 'sugerir', 'Módulo de sugestões indisponível');
        const bExp = document.querySelector('#bExp');
        if (bExp)
            bExp.onclick = () => this.exportJsonBackup();
        const bImp = document.querySelector('#bImp');
        if (bImp)
            bImp.onclick = () => this.promptImportJson();
        const bClr = document.querySelector('#bClr');
        if (bClr)
            bClr.onclick = () => this.confirmWipeAllData();
        const formPf = document.querySelector('#pf');
        if (formPf) {
            formPf.onsubmit = e => {
                e.preventDefault();
                const old = app.getState().perfil || {};
                const val = id => {
                    const el = document.querySelector(id);
                    return el ? el.value : '';
                };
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
                delete perfil.atv;
                if (!(perfil.alt >= 120 && perfil.alt <= 230) || !(perfil.ini >= 30 && perfil.ini <= 350) || !(perfil.meta >= 30 && perfil.meta <= 350)) {
                    app._toast.show('Confira altura (120–230 cm) e pesos (30–350 kg).');
                    return;
                }
                const hM = perfil.alt / 100;
                if (perfil.meta / (hM * hM) < 18.5) {
                    app._toast.show('Essa meta deixaria seu IMC abaixo de 18,5. Escolha um peso maior.');
                    return;
                }
                if (!app.commit(d => { d.perfil = perfil; }).ok)
                    return;
                app.renderAll();
                app._toast.show('Perfil e metas salvos com sucesso.');
            };
        }
    }
    renderPerfil() {
        const st = this._app.getState();
        const p = st.perfil || {};
        const setVal = (sel, v) => {
            const el = document.querySelector(sel);
            if (el)
                el.value = v;
        };
        setVal('#fNome', p.nome || '');
        setVal('#fAlt', p.alt || 170);
        setVal('#fNasc', p.nasc || '');
        setVal('#fIni', p.ini || 80);
        setVal('#fMeta', p.meta || 75);
        setVal('#fRit', p.ritmo || 0.5);
        setVal('#fAtv', String(p.ativ || 1.2));
        setVal('#fAgua', p.agua || 8);
        setVal('#fSexo', p.sexo === 'f' ? 'f' : 'm');
        setVal('#fTema', SettingsModel.normalizeMode(st.mode));
        setVal('#fHome', SettingsModel.normalizeHome(st.home));
        this.syncSegments();
        this.renderThemeGallery();
        this.renderBiometrics();
        this._renderVaultAndCrossSyncControls();
        const calcEl = document.querySelector('#calc');
        if (calcEl) {
            const m = this._app._workout.getMetabolicSummary();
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
            calcEl.innerHTML = rows
                .map(r => `<div class="it"><div class="t"><b>${escapeHtml(r[0])}</b></div><span class="v num">${escapeHtml(r[1])}</span></div>`)
                .join('');
        }
    }
    renderThemeGallery() {
        const host = document.querySelector('#dsThemeGalleryHost');
        if (!host)
            return;
        const st = this._app.getState();
        const prefersDark = !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        const resolvedMode = SettingsModel.resolveTheme(st.mode, prefersDark);
        host.innerHTML = ThemePickerRenderer.renderGalleryMarkup(st.dsTheme, resolvedMode);
        ThemePickerRenderer.bindGalleryEvents(host, {
            onSelect: (nextId, nextTheme) => {
                this._app.setDesignTheme(nextId);
                this._app._toast.show('Tema aplicado: ' + nextTheme.name);
            }
        });
    }
    /** Injeta controles de Cofre AES-256-GCM e Sync Cross-App caso existam containers no DOM. */
    _renderVaultAndCrossSyncControls() {
        const stg = this._app._storage;
        const swVault = document.querySelector('#fVaultEnc');
        if (swVault && typeof stg.isVaultEncrypted === 'function') {
            swVault.checked = stg.isVaultEncrypted();
            swVault.onchange = () => {
                if (swVault.checked) {
                    this.promptEnableVault(() => this.renderPerfil());
                }
                else {
                    this.requirePin('Desativar Cofre Cifrado', 'Confirme seu PIN para retornar ao armazenamento padrão.', async () => {
                        await stg.disableVaultEncryption();
                        this._app._sheet.close();
                        this._app._toast.show('Cofre cifrado desativado.');
                        this.renderPerfil();
                    }, () => this.renderPerfil());
                }
            };
        }
        const btnExpSync = document.querySelector('#bExpCrossSync');
        if (btnExpSync)
            btnExpSync.onclick = () => this.exportCrossAppSync();
        const btnImpSync = document.querySelector('#bImpCrossSync');
        if (btnImpSync)
            btnImpSync.onclick = () => this.promptImportCrossAppSync();
    }
    syncSegments() {
        document.querySelectorAll('.segc[data-for], .tabs[data-for]').forEach(g => {
            const hidden = document.getElementById(g.dataset.for);
            if (!hidden)
                return;
            g.querySelectorAll('button[data-v]').forEach(b => {
                const on = b.dataset.v === hidden.value;
                b.setAttribute('aria-pressed', on);
                b.classList.toggle('on', on);
            });
        });
    }
    async renderBiometrics() {
        const sw = document.querySelector('#fBio');
        if (!sw)
            return;
        const st = this._app.getState();
        const tx = document.querySelector('#bioTx');
        sw.checked = !!st.bio;
        const available = await BiometricsAdapter.isAvailable();
        const hasPin = !!st.pin;
        sw.disabled = !st.bio && (!available || !hasPin);
        if (tx) {
            tx.textContent =
                !hasPin && !st.bio
                    ? 'Crie um PIN para poder usar a biometria'
                    : available || st.bio
                        ? 'Digital ou reconhecimento facial do aparelho'
                        : 'Disponível no app instalado, em aparelhos com digital ou reconhecimento facial';
        }
    }
    async toggleBiometrics(sw) {
        const st = this._app.getState();
        if (sw.checked) {
            try {
                if (!st.pin)
                    throw new Error('sem-pin');
                const credId = await BiometricsAdapter.registerCredential();
                if (!this._app.commit(d => { d.bio = credId; }).ok)
                    throw new Error('sem-gravacao');
                this._app._toast.show('Biometria ativada.');
            }
            catch (err) {
                sw.checked = false;
                this._app._toast.show(st.pin ? 'Não foi possível ativar a biometria.' : 'Crie um PIN antes de ativar a biometria.');
            }
        }
        else {
            if (this._app.commit(d => { delete d.bio; }).ok)
                this._app._toast.show('Biometria desativada.');
            else
                sw.checked = true;
        }
    }
    requirePin(title, sub, onOk, onCancel = null) {
        const st = this._app._storage.loadState();
        if (!st.pin) {
            onOk();
            return;
        }
        let confirmed = false;
        this._app._sheet.open(`<h3 style="margin-top:0">${escapeHtml(title)}</h3><div id="pinBoxGuardSmart"></div>`, () => {
            if (!confirmed && onCancel)
                onCancel();
        });
        const box = document.querySelector('#pinBoxGuardSmart');
        if (!box)
            return;
        PinPad.render(box, {
            mode: 'verify',
            title: 'Confirmar PIN',
            sub,
            ...PinGuardService.padOptions(this._app._storage),
            onOk: () => {
                confirmed = true;
                PinGuardService.registerSuccess(this._app._storage);
                this._app._state = this._app._storage.loadState();
                PinPad.clearActive();
                onOk();
            }
        });
    }
    checkAppLock() {
        const lockEl = document.querySelector('#lock');
        if (!lockEl)
            return;
        const st = this._app.getState();
        if (st.pin && !this._app._unlocked) {
            lockEl.hidden = false;
            const box = lockEl.querySelector('.lockc');
            if (box) {
                const unlock = () => {
                    PinGuardService.registerSuccess(this._app._storage);
                    this._app._state = this._app._storage.loadState();
                    this._app._unlocked = true;
                    try {
                        sessionStorage.setItem('fit_smart_unlock_ts', String(Date.now()));
                    }
                    catch (_) { }
                    lockEl.hidden = true;
                    PinPad.clearActive();
                    this._app._toast.show('Acesso liberado.');
                };
                const tryBio = async () => {
                    if (st.bio && (await BiometricsAdapter.verifyCredential(st.bio)))
                        unlock();
                };
                PinPad.render(box, {
                    mode: 'verify',
                    title: 'Fit Systekna',
                    sub: 'Digite seu PIN para desbloquear.',
                    bio: !!st.bio,
                    onBio: tryBio,
                    ...PinGuardService.padOptions(this._app._storage),
                    onOk: unlock,
                    onForgot: () => this.promptRecoverPin()
                });
                if (st.bio)
                    setTimeout(tryBio, 350);
            }
        }
        else {
            lockEl.hidden = true;
        }
    }
    promptRecoverPin() {
        const st = this._app.getState();
        this._app._sheet.open(`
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
        const btnCancel = document.querySelector('#btnCancelRecovery');
        if (btnCancel)
            btnCancel.onclick = () => this._app._sheet.close();
        const btnValidate = document.querySelector('#btnValidateRecovery');
        if (btnValidate) {
            btnValidate.onclick = async () => {
                const inp = document.querySelector('#inpRecoverySecret');
                const errEl = document.querySelector('#recError');
                if (!inp)
                    return;
                const res = await SecurityRecoveryService.verifyRecoveryInput(inp.value.trim(), st.seedHash, st.seedWords);
                if (!res.ok) {
                    if (errEl)
                        errEl.textContent = res.message || 'Segredo incorreto.';
                    return;
                }
                this._app._sheet.open(`
          <h3 style="margin-top:0;color:var(--accent)">Segredo Validado!</h3>
          <p style="font-size:13px;color:var(--soft)">Defina seu novo PIN de 4 a 6 dígitos:</p>
          <div id="pinBoxNewSmart"></div>
        `);
                const boxNew = document.querySelector('#pinBoxNewSmart');
                if (boxNew) {
                    PinPad.renderCreationFlow(boxNew, {
                        onDone: async (newPin) => {
                            const cur = this._app.getState();
                            cur.pin = await BiometricsAdapter.createPinRecord(newPin);
                            cur.pinLen = newPin.length;
                            PinLockPolicy.registerSuccess(cur);
                            this._app.save();
                            this._app._unlocked = true;
                            const lockEl = document.querySelector('#lock');
                            if (lockEl)
                                lockEl.hidden = true;
                            PinPad.clearActive();
                            this._app._sheet.close();
                            this._app._toast.show('Novo PIN definido com sucesso!');
                        }
                    });
                }
            };
        }
    }
    showChangePinSheet() {
        this.requirePin('Alterar PIN de Acesso', 'Digite o PIN atual para criar um novo.', () => {
            this._app._sheet.open(`
        <h3 style="margin-top:0">Alterar PIN de Acesso</h3>
        <p style="font-size:13px;color:var(--soft)">Defina um novo PIN de 4 a 6 dígitos:</p>
        <div id="pinBoxChangeSmart"></div>
      `);
            const box = document.querySelector('#pinBoxChangeSmart');
            if (box) {
                PinPad.renderCreationFlow(box, {
                    onDone: async (pinValue) => {
                        const st = this._app.getState();
                        st.pin = await BiometricsAdapter.createPinRecord(pinValue);
                        st.pinLen = pinValue.length;
                        PinLockPolicy.registerSuccess(st);
                        await this.ensureSeed();
                        this._app.save();
                        PinPad.clearActive();
                        this._app._sheet.close();
                        this._app._toast.show('PIN atualizado com sucesso!');
                        this.renderBiometrics();
                    }
                });
            }
        });
    }
    promptEnableVault(onDone) {
        let saved = false;
        this._app._sheet.open(`
      <h3 style="margin-top:0">Ativar Cofre Cifrado (AES-256-GCM)</h3>
      <p style="font-size:13px;color:var(--soft)">Crie uma senha para cifrar seus dados no IndexedDB. Ela será solicitada ao abrir o app.</p>
      <div class="f" style="position:relative;margin:12px 0">
        <input type="password" id="inpVaultPassSmart" placeholder="Senha do cofre (mín. 4 caracteres)" autocomplete="new-password" style="padding-right:42px">
        <button type="button" id="btnToggleVaultPassSmart" aria-label="Mostrar senha" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:0;color:var(--soft);cursor:pointer;display:flex;align-items:center">${ico('eye', 18)}</button>
      </div>
      <div style="display:flex;gap:10px;margin-top:12px">
        <button type="button" class="btn sec flex1" id="btnCancelVaultSmart">Cancelar</button>
        <button type="button" class="btn pri flex1" id="btnConfirmVaultSmart">Cifrar Cofre</button>
      </div>
    `, () => {
            if (!saved && onDone)
                onDone();
        });
        const inp = document.querySelector('#inpVaultPassSmart');
        const tog = document.querySelector('#btnToggleVaultPassSmart');
        if (tog && inp) {
            tog.onclick = () => {
                const show = inp.type === 'password';
                inp.type = show ? 'text' : 'password';
                tog.innerHTML = ico(show ? 'eye-off' : 'eye', 18);
                tog.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
            };
        }
        const cancel = document.querySelector('#btnCancelVaultSmart');
        if (cancel)
            cancel.onclick = () => this._app._sheet.close();
        const confirm = document.querySelector('#btnConfirmVaultSmart');
        if (confirm && inp) {
            confirm.onclick = async () => {
                try {
                    await this._app._storage.enableVaultEncryption(inp.value);
                    saved = true;
                    this._app._sheet.close();
                    this._app._toast.show('Cofre AES-256-GCM ativado com sucesso.');
                    if (onDone)
                        onDone();
                }
                catch (e) {
                    this._app._toast.show(e.message || 'Não foi possível ativar o cofre.');
                }
            };
        }
    }
    async ensureSeed() {
        const st = this._app.getState();
        if (!st.seedWords || !st.seedHash) {
            const seed = await SecurityRecoveryService.generateSeed();
            st.seedWords = seed.words;
            st.seedHash = seed.hash;
            this._app.save();
        }
    }
    displayWordsModal() {
        const st = this._app.getState();
        const words = (st.seedWords || []).join(' ');
        this._app._sheet.open(`
      <h3 style="margin-top:0;color:var(--accent)">12 Palavras de Recuperação</h3>
      <p style="font-size:13px;color:var(--soft);margin-bottom:12px">
        Anote estas 12 palavras em ordem segura ou guarde o Certificado de Segurança:
      </p>
      <div style="grid-template-columns:repeat(3,1fr);display:grid;gap:8px;background:var(--surface-2, rgba(255,255,255,0.04));padding:12px;border-radius:12px;margin-bottom:14px">
        ${(st.seedWords || [])
            .map((w, i) => `
          <div style="font-size:13px;font-family:monospace;padding:4px 6px;background:rgba(255,255,255,0.06);border-radius:6px">
            <span style="color:var(--soft);font-size:11px">${i + 1}.</span> <b>${escapeHtml(w)}</b>
          </div>
        `)
            .join('')}
      </div>
      <div style="font-size:12px;color:var(--soft);margin-bottom:14px;word-break:break-all">
        Código Hash de Verificação: <b style="color:var(--ink);font-family:monospace">${escapeHtml(st.seedHash || '—')}</b>
      </div>
      <button type="button" class="btn pri block" id="btnCopyWordsSmart">Copiar 12 Palavras</button>
      <button type="button" class="btn sec block" id="btnCloseWordsSmart" style="margin-top:8px">Fechar</button>
    `);
        const btnCopy = document.querySelector('#btnCopyWordsSmart');
        if (btnCopy) {
            btnCopy.onclick = async () => {
                try {
                    await navigator.clipboard.writeText(words);
                    this._app._toast.show('Palavras copiadas.');
                }
                catch (_) {
                    this._app._toast.show('Copie manualmente.');
                }
            };
        }
        const btnClose = document.querySelector('#btnCloseWordsSmart');
        if (btnClose)
            btnClose.onclick = () => this._app._sheet.close();
    }
    showPrivacySheet() {
        SecurityRecoveryService.getPrivacyPolicy('Fit Systekna').then(policy => {
            this._app._sheet.open(`
        <h3 style="margin-top:0">${escapeHtml(policy.title)}</h3>
        <p style="font-size:13px;color:var(--accent);margin-bottom:14px">${escapeHtml(policy.summary)}</p>
        <div style="max-height:60vh;overflow-y:auto;padding-right:6px">
          ${policy.sections
                .map(s => `
            <div style="margin-bottom:12px;background:var(--surface-2, rgba(255,255,255,0.04));padding:10px 12px;border-radius:10px">
              <b style="font-size:13px;display:block;margin-bottom:4px">${escapeHtml(s.heading)}</b>
              <p style="font-size:12px;color:var(--soft);margin:0;line-height:1.4">${escapeHtml(s.text)}</p>
            </div>
          `)
                .join('')}
        </div>
        <button type="button" class="btn pri block" id="btnClosePrivSmart" style="margin-top:14px">Fechar</button>
      `);
            const btnClose = document.querySelector('#btnClosePrivSmart');
            if (btnClose)
                btnClose.onclick = () => this._app._sheet.close();
        });
    }
    exportJsonBackup() {
        // Nunca exporta PIN, biometria ou 12 palavras no backup JSON comum.
        const clean = SettingsViewController.stripSecurityFields(this._app.getState());
        const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fit-smart-backup-${this._app._today}.json`;
        a.click();
        URL.revokeObjectURL(url);
        this._app._toast.show('Backup JSON gerado com sucesso.');
    }
    async exportCrossAppSync() {
        try {
            const env = await this._app._storage.exportCrossAppEnvelope();
            const blob = new Blob([JSON.stringify(env, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `fit-smart-sync-${this._app._today}.json`;
            a.click();
            URL.revokeObjectURL(url);
            this._app._toast.show('Pacote de sincronização exportado para o Fit Força.');
        }
        catch (e) {
            this._app._toast.show('Erro ao gerar pacote de sincronização.');
        }
    }
    promptImportCrossAppSync() {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.json';
        inp.onchange = ev => {
            const file = ev.target.files && ev.target.files[0];
            if (!file)
                return;
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const res = await this._app._storage.importCrossAppEnvelope(String(e.target.result));
                    this._app._state = this._app._storage.loadState();
                    this._app.renderAll();
                    this._app._toast.show(`Sincronizado: +${res.added} novo(s), ${res.updated} atualizado(s).`);
                }
                catch (err) {
                    this._app._toast.show(err.message || 'Pacote de sincronização inválido.');
                }
            };
            reader.readAsText(file);
        };
        inp.click();
    }
    promptImportJson() {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.json';
        inp.onchange = ev => {
            const file = ev.target.files && ev.target.files[0];
            if (!file)
                return;
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const dangerous = new Set(['__proto__', 'constructor', 'prototype']);
                    const imported = JSON.parse(String(e.target.result), (k, v) => (dangerous.has(k) ? undefined : v));
                    if (imported && imported.schema === 'stk-fitness-sync-v1') {
                        let pass = null;
                        if (imported.encrypted) {
                            pass = window.prompt('Este pacote está cifrado. Digite a senha para importar:');
                            if (!pass)
                                return;
                        }
                        const res = await this._app._storage.importCrossAppEnvelope(imported, pass);
                        this._app._state = this._app._storage.loadState();
                        this._app.renderAll();
                        this._app._toast.show(`Sincronizado do Fit Força: +${res.added} treino(s).`);
                        return;
                    }
                    if (imported && typeof imported === 'object' && !Array.isArray(imported) && (imported.perfil || imported.pesos || imported.treinos)) {
                        const restored = SettingsViewController.keepLocalSecurity(imported, this._app.getState());
                        if (typeof this._app._storage._applyMigrations === 'function') {
                            this._app._storage._applyMigrations(restored, true);
                        }
                        this._app._state = restored;
                        this._app.save();
                        if (typeof this._app._storage.flushVault === 'function') {
                            await this._app._storage.flushVault();
                        }
                        this._app._toast.show('Backup restaurado! Recarregando...');
                        setTimeout(() => window.location.reload(), 600);
                    }
                    else {
                        this._app._toast.show('Arquivo de backup inválido.');
                    }
                }
                catch (err) {
                    this._app._toast.show('Erro ao ler JSON: ' + err.message);
                }
            };
            reader.readAsText(file);
        };
        inp.click();
    }
    confirmWipeAllData() {
        this._app._sheet.open(`
      <h3 style="margin-top:0;color:var(--bad)">Apagar Todos os Dados</h3>
      <p style="color:var(--soft);font-size:13px">Esta ação apagará permanentemente todos os registros de saúde, refeições, treinos e senhas deste aparelho.</p>
      <div style="display:flex;gap:10px;margin-top:16px">
        <button type="button" class="btn sec flex1" id="btnCancelWipe">Cancelar</button>
        <button type="button" class="btn dng flex1" id="btnConfirmWipe">Sim, Apagar Tudo</button>
      </div>
    `);
        const btnCancel = document.querySelector('#btnCancelWipe');
        if (btnCancel)
            btnCancel.onclick = () => this._app._sheet.close();
        const btnConfirm = document.querySelector('#btnConfirmWipe');
        if (btnConfirm) {
            btnConfirm.onclick = () => {
                this.requirePin('Confirmar Exclusão Total', 'Digite seu PIN para apagar permanentemente todos os dados deste aparelho.', async () => {
                    if (typeof this._app._storage.wipeAllData === 'function') {
                        await this._app._storage.wipeAllData();
                    }
                    else {
                        localStorage.removeItem('fit_state_v1');
                        localStorage.removeItem('fit-systekna-v1');
                        localStorage.removeItem('fit-systekna-v1.corrompido');
                        localStorage.removeItem('fit-systekna-v1.vault-meta');
                    }
                    window.location.reload();
                });
            };
        }
    }
}
