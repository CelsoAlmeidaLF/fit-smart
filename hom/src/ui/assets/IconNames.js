// @ts-nocheck
/**
 * Ícones de interface: Lucide (ISC) pela fachada global FinancIcons (src/apoio/stk-pkt-financ-icons.js,
 * carregada no index.html antes dos módulos). SVG inline, stroke currentColor; nunca emoji nem fonte de ícones.
 */
/** Chave do ícone de atividade (guardada nos dados do usuário) -> nome do ícone Lucide. */
export const ICON_NAMES = {
    walk: 'person-walking', hike: 'mountain', run: 'person-running', bike: 'person-cycling', dumb: 'dumbbell',
    swim: 'person-swimming', ball: 'goal', basket: 'basketball', tennis: 'tennis-ball', music: 'music',
    step: 'footprints', yoga: 'flower-2', martial: 'boxing-glove', bolt: 'zap', rest: 'moon',
    check: 'check', calendar: 'calendar-days'
};
/** Opções do seletor de ícone de atividade: [chave, rótulo] */
export const ICON_OPTIONS = [
    ['walk', 'Caminhada'], ['hike', 'Trilha'], ['run', 'Corrida'], ['bike', 'Bicicleta'], ['dumb', 'Musculação'],
    ['swim', 'Natação'], ['ball', 'Futebol'], ['basket', 'Basquete'], ['tennis', 'Tênis'], ['music', 'Dança'],
    ['step', 'Escada / elíptico'], ['yoga', 'Yoga / alongamento'], ['martial', 'Luta'], ['bolt', 'Outro']
];
export const iconName = k => ICON_NAMES[k] || k;
/** <svg> Lucide decorativo pelo nome Lucide (ou pela chave de atividade). `cls` opcional. */
export const ico = (name, size = 22, cls) => globalThis.FinancIcons?.svg(iconName(name), { size, cls }) ?? '';
/** Selo quadrado com ícone de atividade, como nas listas do app original */
export const iconBadge = (k, tone = 't-fire') => `<span class="stat"><span class="ic ${tone}">${ico(k)}</span></span>`;
