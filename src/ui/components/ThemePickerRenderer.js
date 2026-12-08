import { DesignSystemThemeCatalog } from '../../domain/models/DesignSystemThemeCatalog.js';
import { escapeHtml } from '../../domain/utils/HtmlSanitizer.js';

/**
 * Componente Compartilhado de UI (SSOT — stk-fit-core):
 * Seletor Visual de Temas de Design System para a tela de Configurações
 * do Fit Força e do Fit Smart. Zero emojis (100% SVG vetorial), zero handlers inline.
 */
export class ThemePickerRenderer {
  static CHECK_SVG =
    '<svg class="fi fi-check" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

  static PALETTE_SVG =
    '<svg class="fi fi-palette" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1"/><circle cx="12" cy="7.8" r="1"/><circle cx="15.5" cy="10" r="1"/><circle cx="14.8" cy="14.5" r="1.3"/></svg>';

  /**
   * Renderiza a galeria interativa dos 11 temas (00 Aero Padrão + 10 Design Systems).
   */
  static renderGalleryMarkup(activeThemeId, resolvedMode = 'light') {
    const currentId = DesignSystemThemeCatalog.normalize(activeThemeId);
    const currentTheme = DesignSystemThemeCatalog.getById(currentId);
    const isDark = resolvedMode === 'dark';

    const cards = DesignSystemThemeCatalog.THEMES.map(t => {
      const pal = isDark ? t.dark : t.light;
      const isSelected = t.id === currentId;
      return `
        <button
          type="button"
          class="ds-theme-card${isSelected ? ' on' : ''}"
          data-ds-pick="${escapeHtml(t.id)}"
          aria-pressed="${isSelected}"
          aria-label="Aplicar tema ${escapeHtml(t.name)}">
          <span class="ds-theme-mini" style="background:${escapeHtml(pal.bg)}">
            <span class="ds-theme-mini-card" style="background:${escapeHtml(pal.surface)}">
              <i class="ds-theme-mini-bar" style="background:${escapeHtml(pal.accent)}"></i>
              <span class="ds-theme-mini-dots">
                <i style="background:${escapeHtml(pal.accent2)}"></i>
                <i style="background:${escapeHtml(pal.ok)}"></i>
              </span>
            </span>
          </span>
          <span class="ds-theme-meta">
            <span class="ds-theme-top">
              <span class="ds-theme-num num">${escapeHtml(t.num)}</span>
              <b class="ds-theme-name">${escapeHtml(t.name)}</b>
              <span class="ds-theme-chk" aria-hidden="true">${this.CHECK_SVG}</span>
            </span>
            <small class="ds-theme-badge">${escapeHtml(t.badge)}</small>
            <small class="ds-theme-sub">${escapeHtml(t.subtitle)}</small>
          </span>
        </button>`;
    }).join('');

    return `
      <div class="f ds-theme-picker-block">
        <div class="ds-theme-hdr">
          <label class="ds-theme-lbl">${this.PALETTE_SVG}<span>Design System do aplicativo</span></label>
          <span class="ds-theme-active-pill" id="dsActiveThemeBadge">${escapeHtml(currentTheme.num)} · ${escapeHtml(currentTheme.name)}</span>
        </div>
        <div class="ds-theme-grid" role="group" aria-label="Escolher Design System do aplicativo">
          ${cards}
        </div>
      </div>`;
  }

  /**
   * Conecta os eventos de clique na galeria de temas sem atributos inline.
   */
  static bindGalleryEvents(rootContainer, { onSelect }) {
    if (!rootContainer) return;
    const grid = rootContainer.querySelector('.ds-theme-grid');
    if (!grid || grid.dataset.dsBound === '1') return;
    grid.dataset.dsBound = '1';

    grid.addEventListener('click', ev => {
      const btn = ev.target.closest('button[data-ds-pick]');
      if (!btn) return;
      const nextId = DesignSystemThemeCatalog.normalize(btn.dataset.dsPick);
      const nextTheme = DesignSystemThemeCatalog.getById(nextId);

      grid.querySelectorAll('button[data-ds-pick]').forEach(b => {
        const match = b.dataset.dsPick === nextId;
        b.classList.toggle('on', match);
        b.setAttribute('aria-pressed', String(match));
      });

      const badge = rootContainer.querySelector('#dsActiveThemeBadge');
      if (badge) badge.textContent = `${nextTheme.num} · ${nextTheme.name}`;

      if (typeof onSelect === 'function') {
        onSelect(nextId, nextTheme);
      }
    });
  }
}
