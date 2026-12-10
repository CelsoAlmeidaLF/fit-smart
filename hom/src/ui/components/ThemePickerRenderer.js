// @ts-nocheck
import { DesignSystemThemeCatalog } from '../../domain/models/DesignSystemThemeCatalog.js';
import { escapeHtml } from '../../domain/utils/HtmlSanitizer.js';
/**
 * Componente Compartilhado de UI Mobile-Native (SSOT — stk-fit-core):
 * Carrossel horizontal tátil (swipe com snap) de mini-telas de smartphone
 * para seleção instantânea de Tema em Configurações (estilo nativo iOS / Android).
 * Zero emojis (100% SVG vetorial), zero handlers inline.
 */
export class ThemePickerRenderer {
    static CHECK_SVG = '<svg class="fi fi-check" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
    static PALETTE_SVG = '<svg class="fi fi-palette" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1"/><circle cx="12" cy="7.8" r="1"/><circle cx="15.5" cy="10" r="1"/><circle cx="14.8" cy="14.5" r="1.3"/></svg>';
    /**
     * Renderiza o carrossel horizontal nativo de mini-smartphones para os 11 temas.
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
          <span class="ds-phone-mock" style="background:${escapeHtml(pal.bg)}">
            <i class="ds-phone-notch"></i>
            <span class="ds-phone-hero" style="background:${escapeHtml(pal.surface)}">
              <i class="ds-phone-ring" style="border-color:${escapeHtml(pal.accent)}"></i>
              <span class="ds-phone-lines">
                <i style="background:${escapeHtml(pal.accent2)}"></i>
                <i style="background:${escapeHtml(pal.ok)};width:65%"></i>
              </span>
            </span>
            <i class="ds-phone-cta" style="background:${escapeHtml(pal.accent)}"></i>
            <span class="ds-phone-dock" style="background:${escapeHtml(pal.surface)}">
              <i style="background:${escapeHtml(pal.accent)}"></i>
              <i></i>
              <i></i>
            </span>
            <span class="ds-theme-chk" aria-hidden="true">${this.CHECK_SVG}</span>
          </span>
          <span class="ds-theme-meta">
            <b class="ds-theme-name">${escapeHtml(t.name)}</b>
            <small class="ds-theme-badge">${escapeHtml(t.badge)}</small>
          </span>
        </button>`;
        }).join('');
        return `
      <div class="f ds-theme-picker-block">
        <div class="ds-theme-hdr">
          <label class="ds-theme-lbl">${this.PALETTE_SVG}<span>Tema do aplicativo</span></label>
          <span class="ds-theme-active-pill" id="dsActiveThemeBadge">${escapeHtml(currentTheme.num)} · ${escapeHtml(currentTheme.name)}</span>
        </div>
        <div class="ds-theme-grid" role="group" aria-label="Deslize para escolher o tema do aplicativo">
          ${cards}
        </div>
      </div>`;
    }
    /**
     * Conecta os eventos de toque/clique no carrossel de temas e centraliza o item ativo.
     */
    static bindGalleryEvents(rootContainer, { onSelect }) {
        if (!rootContainer)
            return;
        const grid = rootContainer.querySelector('.ds-theme-grid');
        if (!grid || grid.dataset.dsBound === '1')
            return;
        grid.dataset.dsBound = '1';
        const activeBtn = grid.querySelector('button.ds-theme-card.on');
        if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
            try {
                activeBtn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
            }
            catch (_) { }
        }
        grid.addEventListener('click', ev => {
            const btn = ev.target.closest('button[data-ds-pick]');
            if (!btn)
                return;
            const nextId = DesignSystemThemeCatalog.normalize(btn.dataset.dsPick);
            const nextTheme = DesignSystemThemeCatalog.getById(nextId);
            grid.querySelectorAll('button[data-ds-pick]').forEach(b => {
                const match = b.dataset.dsPick === nextId;
                b.classList.toggle('on', match);
                b.setAttribute('aria-pressed', String(match));
            });
            if (typeof btn.scrollIntoView === 'function') {
                try {
                    btn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
                }
                catch (_) { }
            }
            const badge = rootContainer.querySelector('#dsActiveThemeBadge');
            if (badge)
                badge.textContent = `${nextTheme.num} · ${nextTheme.name}`;
            if (typeof onSelect === 'function') {
                onSelect(nextId, nextTheme);
            }
        });
    }
}
