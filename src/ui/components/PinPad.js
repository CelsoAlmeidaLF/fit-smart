import { APPIC } from '../assets/AppIcon.js';

/**
 * Componente Visual de Teclado Numérico Seguro (PIN Pad)
 */
export class PinPad {
  static activePad = null;
  static _listenerRegistered = false;

  static initGlobalKeyboardListener() {
    if (this._listenerRegistered) return;
    document.addEventListener('keydown', e => {
      if (!this.activePad || !document.body.contains(this.activePad) || this.activePad.offsetParent === null) {
        return;
      }
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (this.activePad._key) {
        this.activePad._key(e);
      }
    });
    this._listenerRegistered = true;
  }

  static render(containerEl, options = {}) {
    this.initGlobalKeyboardListener();
    let v = '';
    let busy = false;

    containerEl.innerHTML = `
      <div class="pp">
        ${options.logo === false ? '' : `<img class="appic sm" src="${APPIC}" alt="">`}
        <h3 class="pp-t">${options.title || 'PIN'}</h3>
        <p class="pp-s">${options.sub || ''}</p>
        <div class="pp-d">${'<i></i>'.repeat(6)}</div>
        <div class="pp-e" role="alert"></div>
        <div class="pp-k">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9]
            .map(n => `<button type="button" data-k="${n}">${n}</button>`)
            .join('')}
          ${
            options.bio
              ? '<button type="button" data-k="bio" class="fx" aria-label="Usar biometria"><svg class="fi ms-i" width="24" height="24" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M481-779q108 0 203.5 46T843-601q3 5 2.5 8t-3.5 6q-3 3-7.5 3t-8.5-5q-59-82-150.5-126T481-759q-103 0-193 44.5T138-589q-4 5-7.5 6t-7.5-1q-4-2-4-6.5t2-8.5q62-86 157-133t203-47Zm0 96q136 0 233.5 90T812-371q0 46-34 78t-82 32q-49 0-84-32t-35-78q0-39-28.5-65T481-462q-39 0-68 26t-29 65q0 104 63 173.5T604-100q6 2 7.5 5t.5 7q-1 5-4 7t-8 0q-103-26-169.5-103T364-371q0-47 34.5-79t82.5-32q48 0 82.5 32t34.5 79q0 38 29.5 64t68.5 26q38 0 66.5-26t28.5-64q0-123-91.5-206T481-660q-127 0-218.5 83T171-371q0 24 5.5 62.5T200-221q2 5 0 7.5t-5 4.5q-4 2-8.5 1t-6.5-6q-13-38-20.5-77.5T152-371q0-129 98-220.5T481-683Zm0-197q65 0 127.5 16T728-819q5 2 5.5 6t-1.5 7q-2 3-5.5 5t-8.5 0q-55-27-115-42.5T481-859q-62 0-121 14.5T247-801q-5 2-7.5.5T235-805q-2-2-2-6t3-6q57-31 119.5-47T481-880Zm0 298q92 0 158.5 61T706-371q0 5-2.5 7.5T696-361q-5 0-8-2.5t-3-7.5q0-81-60.5-136T481-562q-83 0-142.5 55T279-371q0 85 29.5 145T396-106q4 4 3.5 7.5T396-92q-2 2-6.5 3.5T381-92q-58-60-90.5-126T258-371q0-89 65.5-150T481-582Zm-1 200q5 0 7.5 3t2.5 8q0 81 59.5 133.5T687-185q8 0 19-1t24-3q5-1 8 1.5t4 5.5q1 4-.5 7t-6.5 4q-18 5-31.5 5.5t-16.5.5q-88 0-152.5-58.5T470-371q0-5 2.5-8t7.5-3Z"/></svg></button>'
              : '<span></span>'
          }
          <button type="button" data-k="0">0</button>
          <button type="button" data-k="del" class="fx" aria-label="Apagar"><svg class="fi ms-i" width="24" height="24" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="m560-438 91 91q9 9 21 9t21-9q9-9 9-21.5t-9-21.5l-91-90 90-90q9-9 9-21t-9-21q-9-9-21.5-9t-21.5 9l-89 90-91-91q-9-9-21-9t-21 9q-9 9-9 21.5t9 21.5l91 90-91 90q-9 9-9 21t9 21q9 9 21.5 9t21.5-9l90-90ZM350-160q-14.25 0-27-6.38-12.75-6.37-21-17.62L107-444q-12-15.68-12-35.84Q95-500 107-516l194-260q8.25-11.25 21-17.63 12.75-6.37 27-6.37h472q24.75 0 42.38 17.62Q881-764.75 881-740v520q0 24.75-17.62 42.37Q845.75-160 821-160H350Zm0-60h471v-520H350L155-480l195 260Zm138-260Z"/></svg></button>
        </div>
        ${options.mode === 'create' ? '<button type="button" class="btn pri pp-ok" disabled>Continuar</button>' : ''}
        ${options.foot || ''}
        ${options.onForgot ? '<button type="button" class="link pp-forgot" style="margin-top:14px;background:none;border:none;color:var(--accent);font-size:12px;cursor:pointer;text-decoration:underline">Esqueci o PIN (Recuperar por 12 palavras)</button>' : ''}
      </div>
    `;

    const dots = [...containerEl.querySelectorAll('.pp-d i')];
    const err = containerEl.querySelector('.pp-e');
    const ok = containerEl.querySelector('.pp-ok');
    const dotBox = containerEl.querySelector('.pp-d');
    const btnForgot = containerEl.querySelector('.pp-forgot');

    if (btnForgot && options.onForgot) {
      btnForgot.onclick = () => options.onForgot();
    }

    const draw = () => {
      dots.forEach((d, i) => {
        d.className = i < v.length ? 'on' : '';
        d.style.display =
          (options.len && i >= options.len) || (!options.len && options.mode === 'verify' && i >= Math.max(4, v.length))
            ? 'none'
            : '';
      });
      if (ok) ok.disabled = v.length < 4;
    };

    const fail = m => {
      err.textContent = m;
      dotBox.classList.remove('shk');
      void dotBox.offsetWidth;
      dotBox.classList.add('shk');
      try {
        if (navigator.vibrate) navigator.vibrate(90);
      } catch (e) {}
      v = '';
      draw();
    };

    const press = async k => {
      if (busy) return;
      if (k === 'bio') {
        if (options.onBio) options.onBio();
        return;
      }
      if (k === 'del') {
        v = v.slice(0, -1);
        err.textContent = '';
        draw();
        return;
      }
      if (v.length >= 6) return;
      v += k;
      err.textContent = '';
      draw();

      if (options.mode === 'verify' && v.length >= 4) {
        busy = true;
        const result = await options.check(v);
        busy = false;
        if (result) {
          options.onOk(v);
          return;
        }
        if (v.length >= (options.len || 6)) {
          fail(options.err || 'PIN incorreto. Tente de novo.');
        }
      }
    };

    containerEl.querySelector('.pp-k').onclick = e => {
      const btn = e.target.closest('[data-k]');
      if (btn) press(btn.dataset.k);
    };

    if (ok) {
      ok.onclick = () => {
        if (v.length >= 4) options.onOk(v);
      };
    }

    containerEl._key = e => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('del');
      else if (e.key === 'Enter' && ok && !ok.disabled) ok.click();
    };

    this.activePad = containerEl;
    draw();
    return { fail };
  }

  static renderCreationFlow(containerEl, options = {}) {
    const startStepOne = msg => {
      this.render(containerEl, {
        mode: 'create',
        title: options.title || 'Crie seu PIN',
        sub: options.sub || 'Escolha de 4 a 6 números.',
        logo: options.logo,
        foot: options.foot,
        onOk: p1 => {
          this.render(containerEl, {
            mode: 'verify',
            len: p1.length,
            title: 'Confirme o PIN',
            sub: 'Digite o mesmo PIN novamente.',
            logo: options.logo,
            err: 'Os PINs não conferem.',
            check: async v => v === p1,
            onOk: () => options.onDone(p1),
            foot: '<button type="button" class="link pp-back">Voltar</button>'
          });
          const backBtn = containerEl.querySelector('.pp-back');
          if (backBtn) backBtn.onclick = () => startStepOne();
        }
      });
      if (options.bindFoot) options.bindFoot(containerEl);
      if (msg) containerEl.querySelector('.pp-e').textContent = msg;
    };
    startStepOne();
  }

  static clearActive() {
    this.activePad = null;
  }
}
