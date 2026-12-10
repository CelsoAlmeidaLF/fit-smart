// @ts-nocheck
/**
 * Domínio Compartilhado (SSOT — stk-fit-core):
 * Catálogo Canônico dos Temas de Design System para Fit Força & Fit Smart.
 * Inclui o tema original Aero Blue (00-original) e os 10 sistemas baseados
 * em benchmarks globais de Fitness/Esportes e Adobe Spectrum 2 (W3C DTCG).
 * Todos os pares cromáticos Claro/Escuro respeitam contraste WCAG 2.1 AA.
 */
export class DesignSystemThemeCatalog {
    static DEFAULT_ID = '00-original';
    static THEMES = Object.freeze([
        Object.freeze({
            id: '00-original',
            num: '00',
            name: 'Aero Blue',
            badge: 'Padrão',
            subtitle: 'Cristal Aero 3.0 original do ecossistema Fit',
            light: Object.freeze({ bg: '#EAF2FB', surface: '#FFFFFF', accent: '#1A7AD4', accent2: '#3BA0EA', ok: '#23863A', themeColor: '#DCEBFA' }),
            dark: Object.freeze({ bg: '#071120', surface: '#142440', accent: '#5DB4F5', accent2: '#7ACBF8', ok: '#5CCB76', themeColor: '#0B1B33' })
        }),
        Object.freeze({
            id: '01-kinetic-orange',
            num: '01',
            name: 'Kinetic Endurance',
            badge: 'Corrida & GPS',
            subtitle: 'Contraste solar cinético e tarjas de ritmo',
            light: Object.freeze({ bg: '#F6F7F9', surface: '#FFFFFF', accent: '#C73800', accent2: '#E0480B', ok: '#157F52', themeColor: '#F6F7F9' }),
            dark: Object.freeze({ bg: '#0C0E12', surface: '#161A22', accent: '#FF621F', accent2: '#FF7D45', ok: '#36D399', themeColor: '#0C0E12' })
        }),
        Object.freeze({
            id: '02-biometric-stealth',
            num: '02',
            name: 'Biometric Stealth',
            badge: 'Fisiologia 24/7',
            subtitle: 'Grade tática plana 1px e verde recuperação',
            light: Object.freeze({ bg: '#F1F5F8', surface: '#FFFFFF', accent: '#007A53', accent2: '#009968', ok: '#007A53', themeColor: '#F1F5F8' }),
            dark: Object.freeze({ bg: '#07090C', surface: '#11171F', accent: '#00E599', accent2: '#33EDAF', ok: '#00E599', themeColor: '#07090C' })
        }),
        Object.freeze({
            id: '03-iron-hypertrophy',
            num: '03',
            name: 'Iron Hypertrophy',
            badge: 'Musculação',
            subtitle: 'Ardósia de academia, cobalto e coral térmico',
            light: Object.freeze({ bg: '#F3F6FB', surface: '#FFFFFF', accent: '#185ADB', accent2: '#2E72F2', ok: '#137E50', themeColor: '#F3F6FB' }),
            dark: Object.freeze({ bg: '#0B1018', surface: '#151E2E', accent: '#5CA3FF', accent2: '#7EB7FF', ok: '#38D996', themeColor: '#0B1018' })
        }),
        Object.freeze({
            id: '04-circadian-aura',
            num: '04',
            name: 'Circadian Aura',
            badge: 'Sono & Zen',
            subtitle: 'Índigo noturno, lavanda neural e curvas suaves',
            light: Object.freeze({ bg: '#F6F5FB', surface: '#FFFFFF', accent: '#593CD9', accent2: '#7357EE', ok: '#0E7C6B', themeColor: '#F6F5FB' }),
            dark: Object.freeze({ bg: '#0B0C16', surface: '#17192E', accent: '#B4A5FF', accent2: '#C8BDFF', ok: '#4FE3C9', themeColor: '#0B0C16' })
        }),
        Object.freeze({
            id: '05-volt-velocity',
            num: '05',
            name: 'Volt Studio HIIT',
            badge: 'Alta Intensidade',
            subtitle: 'Estúdio escuro de alto choque Hyper-Volt',
            light: Object.freeze({ bg: '#F7F8F4', surface: '#FFFFFF', accent: '#3E6100', accent2: '#527D00', ok: '#137A4B', themeColor: '#F7F8F4' }),
            dark: Object.freeze({ bg: '#09090B', surface: '#16161C', accent: '#D4FF2A', accent2: '#E1FF66', ok: '#3EE68A', themeColor: '#09090B' })
        }),
        Object.freeze({
            id: '06-macro-precision',
            num: '06',
            name: 'Macro Precision',
            badge: 'Nutrição & TDEE',
            subtitle: 'Clareza editorial analítica para tabelas e macros',
            light: Object.freeze({ bg: '#F5F7FA', surface: '#FFFFFF', accent: '#0E7A56', accent2: '#15966B', ok: '#0E7A56', themeColor: '#F5F7FA' }),
            dark: Object.freeze({ bg: '#0E1115', surface: '#181D24', accent: '#2EE0A2', accent2: '#55E7B4', ok: '#2EE0A2', themeColor: '#0E1115' })
        }),
        Object.freeze({
            id: '07-watts-arcade',
            num: '07',
            name: 'Watts HUD Virtual',
            badge: 'Potência & HUD',
            subtitle: 'Cockpit saturado com chama de potência e ciano',
            light: Object.freeze({ bg: '#EEF3FA', surface: '#FFFFFF', accent: '#BF4500', accent2: '#DC5508', ok: '#117A4B', themeColor: '#EEF3FA' }),
            dark: Object.freeze({ bg: '#070B14', surface: '#121A2E', accent: '#FF7A1A', accent2: '#FF9447', ok: '#33E68A', themeColor: '#070B14' })
        }),
        Object.freeze({
            id: '08-alpine-expedition',
            num: '08',
            name: 'Alpine Expedition',
            badge: 'Outdoor & Trail',
            subtitle: 'Pinho topográfico, âmbar resgate e moldura GPS',
            light: Object.freeze({ bg: '#F2F5F1', surface: '#FFFFFF', accent: '#9E5400', accent2: '#BD6706', ok: '#1B734A', themeColor: '#F2F5F1' }),
            dark: Object.freeze({ bg: '#0A100E', surface: '#15211D', accent: '#FFA726', accent2: '#FFB952', ok: '#5CE0A0', themeColor: '#0A100E' })
        }),
        Object.freeze({
            id: '09-atelier-luxe',
            num: '09',
            name: 'Atelier Luxe',
            badge: 'Boutique & Ouro',
            subtitle: 'Ônix escovado, pedra quente e ouro arquitetônico',
            light: Object.freeze({ bg: '#F8F6F2', surface: '#FFFFFF', accent: '#7A5E00', accent2: '#997600', ok: '#16794B', themeColor: '#F8F6F2' }),
            dark: Object.freeze({ bg: '#0E0E0D', surface: '#1C1B19', accent: '#F5C400', accent2: '#FFD22B', ok: '#5CE09B', themeColor: '#0E0E0D' })
        }),
        Object.freeze({
            id: '10-spectrum-aero-stk',
            num: '10',
            name: 'Spectrum Emerald',
            badge: 'Adobe S2 + STK',
            subtitle: 'Padrão unificado Systekna Esmeralda & Spectrum 2',
            light: Object.freeze({ bg: '#F7FAF8', surface: '#FFFFFF', accent: '#237A4B', accent2: '#2E995F', ok: '#237A4B', themeColor: '#F7FAF8' }),
            dark: Object.freeze({ bg: '#0E1210', surface: '#171D1A', accent: '#6FCF97', accent2: '#88D9AA', ok: '#6FCF97', themeColor: '#0E1210' })
        })
    ]);
    static isValid(themeId) {
        return this.THEMES.some(t => t.id === themeId);
    }
    static normalize(themeId) {
        return this.isValid(themeId) ? themeId : this.DEFAULT_ID;
    }
    static getById(themeId) {
        const id = this.normalize(themeId);
        return this.THEMES.find(t => t.id === id) || this.THEMES[0];
    }
    static getThemeColor(themeId, resolvedMode = 'light') {
        const t = this.getById(themeId);
        const pal = resolvedMode === 'dark' ? t.dark : t.light;
        return pal.themeColor;
    }
    /**
     * Aplica o tema visual e sincroniza stops do gradiente SVG (#gRing) e meta theme-color.
     */
    static applyToDocument(themeId, resolvedMode = 'light', doc = typeof document !== 'undefined' ? document : null) {
        const normalized = this.normalize(themeId);
        if (!doc || !doc.documentElement)
            return normalized;
        const theme = this.getById(normalized);
        const pal = resolvedMode === 'dark' ? theme.dark : theme.light;
        doc.documentElement.dataset.dsTheme = normalized;
        const meta = doc.querySelector('meta[name=theme-color]');
        if (meta)
            meta.content = pal.themeColor;
        const stops = doc.querySelectorAll('#gRing stop');
        if (stops && stops.length >= 2) {
            stops[0].setAttribute('stop-color', pal.accent2);
            stops[1].setAttribute('stop-color', pal.accent);
        }
        return normalized;
    }
}
