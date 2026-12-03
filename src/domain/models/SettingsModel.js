/** Domínio: preferências do app (tema e tela inicial) com valores sempre válidos. */
export class SettingsModel {
  static THEME_MODES = ['auto', 'light', 'dark'];
  static HOME_VIEWS = ['inicio', 'diario', 'treino', 'peso'];

  static normalizeMode(mode) {
    return this.THEME_MODES.includes(mode) ? mode : 'auto';
  }

  static normalizeHome(home) {
    return this.HOME_VIEWS.includes(home) ? home : 'inicio';
  }

  /** "auto" segue o sistema; os demais valem como estão. */
  static resolveTheme(mode, systemPrefersDark) {
    const m = this.normalizeMode(mode);
    return m === 'auto' ? (systemPrefersDark ? 'dark' : 'light') : m;
  }
}
