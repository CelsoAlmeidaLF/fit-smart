// @ts-nocheck
/**
 * Utilitário Canônico de Blindagem XSS para templates HTML (Domain, puro e sem I/O)
 * Fonte canônica: stk-fit-core
 */
const HTML_ENTITIES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '`': '&#96;'
};
const UNSAFE_HTML_RE = /[&<>"'`]/g;
const SAFE_RAW_SYMBOL = Symbol('stk.safeHtmlRaw');
export class HtmlSanitizer {
    /** Escapa qualquer texto dinâmico para uso seguro em conteúdo ou atributos HTML. */
    static escapeHtml(value) {
        if (value === null || value === undefined)
            return '';
        return String(value).replace(UNSAFE_HTML_RE, ch => HTML_ENTITIES[ch]);
    }
    /** Alias explícito para interpolação dentro de atributos HTML. */
    static escapeAttr(value) {
        return this.escapeHtml(value);
    }
    /**
     * Marca um fragmento HTML já validado/confiável (ex.: SVG Lucide estático ou sub-template já sanitizado)
     * para não sofrer double-escape dentro de `safeHtml`.
     */
    static raw(trustedMarkup) {
        return { [SAFE_RAW_SYMBOL]: true, html: String(trustedMarkup ?? '') };
    }
    static isRaw(val) {
        return !!(val && typeof val === 'object' && val[SAFE_RAW_SYMBOL] === true);
    }
    /**
     * Tagged template literal que escapa automaticamente todas as expressões interpoladas,
     * exceto objetos explícitos criados com `HtmlSanitizer.raw(...)`.
     */
    static safeHtml(strings, ...values) {
        let out = '';
        for (let i = 0; i < strings.length; i++) {
            out += strings[i];
            if (i < values.length) {
                const v = values[i];
                if (Array.isArray(v)) {
                    out += v.map(item => (this.isRaw(item) ? item.html : this.escapeHtml(item))).join('');
                }
                else if (this.isRaw(v)) {
                    out += v.html;
                }
                else {
                    out += this.escapeHtml(v);
                }
            }
        }
        return out;
    }
    /** Sanitiza URLs para bloquear protocolos perigosos (`javascript:`, `data:text/html`, `data:image/svg+xml`, `vbscript:`, `//evil`). */
    static safeUrl(url) {
        const clean = String(url ?? '').trim();
        if (!clean || /[\u0000-\u001F\u007F"'<>]/.test(clean))
            return '#';
        if (clean.startsWith('//'))
            return '#';
        if (/^(https?:|mailto:|tel:|\/(?!\/)|\.\/|#)/i.test(clean))
            return clean;
        if (/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(clean))
            return clean;
        return '#';
    }
}
export const escapeHtml = HtmlSanitizer.escapeHtml.bind(HtmlSanitizer);
export const escapeAttr = HtmlSanitizer.escapeAttr.bind(HtmlSanitizer);
export const safeHtml = HtmlSanitizer.safeHtml.bind(HtmlSanitizer);
export const rawHtml = HtmlSanitizer.raw.bind(HtmlSanitizer);
