// @ts-nocheck
import { DesignSystemThemeCatalog } from './DesignSystemThemeCatalog.js';
/** Domínio: preferências do app (modo de luz, Design System e tela inicial) com valores sempre válidos. */
export class SettingsModel {
    static THEME_MODES = ['auto', 'light', 'dark'];
    static HOME_VIEWS = ['inicio', 'diario', 'treino', 'peso'];
    static normalizeMode(mode) {
        return this.THEME_MODES.includes(mode) ? mode : 'auto';
    }
    static normalizeHome(home) {
        return this.HOME_VIEWS.includes(home) ? home : 'inicio';
    }
    static normalizeDsTheme(themeId) {
        return DesignSystemThemeCatalog.normalize(themeId);
    }
    static getDsThemeById(themeId) {
        return DesignSystemThemeCatalog.getById(themeId);
    }
    static applyDsTheme(themeId, resolvedMode, doc) {
        return DesignSystemThemeCatalog.applyToDocument(themeId, resolvedMode, doc);
    }
    /** "auto" segue o sistema; os demais valem como estão. */
    static resolveTheme(mode, systemPrefersDark) {
        const m = this.normalizeMode(mode);
        return m === 'auto' ? (systemPrefersDark ? 'dark' : 'light') : m;
    }
}
