// @ts-nocheck
import { BmrTdeeCalculatorModel } from './BmrTdeeCalculatorModel.js';
/**
 * Domínio: cadastro inicial (primeiro acesso) em 5 passos, como no bkp.
 *   0 boas-vindas · 1 perfil · 2 objetivo · 3 plano + aceite · 4 PIN opcional + biometria
 * Regras: maiores de 18 anos; peso 35 a 350 kg; meta menor que o peso atual;
 * meta que leve o IMC abaixo de 18,5 é recusada; aceite da política obrigatório.
 */
export class OnboardingModel {
    static MIN_AGE = 18;
    static MAX_AGE = 120;
    static BMI_FLOOR = 18.5;
    /** Dados do usuário que provam que o estado salvo NÃO é de um aparelho novo. */
    static hasUserData(state) {
        const s = state || {};
        const filled = v => Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? Object.keys(v).length > 0 : !!v;
        const p = s.perfil || {};
        return !!(p.nome || p.nasc || s.pin || s.seedWords) ||
            ['pesos', 'comidas', 'treinos', 'medidas', 'pressao', 'exames', 'sono', 'favs', 'agua', 'cargas', 'hcarga'].some(k => filled(s[k]));
    }
    /** Só roda o cadastro em aparelho novo: onb ausente/falso E nenhum dado do usuário. */
    static shouldRun(state) {
        return !(state && state.onb) && !this.hasUserData(state);
    }
    /** Idade completa em anos na data `todayIso` (calendário, sem aproximações). */
    static ageOn(nascIso, todayIso) {
        const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(nascIso || ''));
        const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(todayIso || ''));
        if (!b || !t)
            return NaN;
        const by = Number(b[1]), bm = Number(b[2]), bd = Number(b[3]);
        const dt = new Date(by, bm - 1, bd);
        if (dt.getFullYear() !== by || dt.getMonth() !== bm - 1 || dt.getDate() !== bd)
            return NaN;
        let age = Number(t[1]) - by;
        if (Number(t[2]) < bm || (Number(t[2]) === bm && Number(t[3]) < bd))
            age--;
        return age;
    }
    static num(raw) {
        const n = parseFloat(String(raw ?? '').replace(',', '.'));
        return Number.isFinite(n) ? n : NaN;
    }
    static validateAbout({ nasc, alt }, todayIso) {
        if (!nasc)
            return { ok: false, error: 'Informe sua data de nascimento.' };
        const age = this.ageOn(nasc, todayIso);
        if (!Number.isFinite(age) || age < 0 || age > this.MAX_AGE)
            return { ok: false, error: 'Data de nascimento inválida.' };
        if (age < this.MIN_AGE)
            return { ok: false, error: 'O app é destinado a maiores de 18 anos.' };
        const a = this.num(alt);
        if (!(a >= 120 && a <= 230))
            return { ok: false, error: 'Informe a altura em centímetros, por exemplo 175.' };
        return { ok: true };
    }
    static validateGoal({ peso, meta, alt }) {
        const p = this.num(peso), m = this.num(meta);
        if (!(p >= 35 && p <= 350))
            return { ok: false, error: 'Informe seu peso atual.' };
        if (!(m >= 35 && m < p))
            return { ok: false, error: 'A meta deve ser menor que o peso atual.' };
        const h = this.num(alt) / 100;
        if (m / (h * h) < this.BMI_FLOOR)
            return { ok: false, error: 'Essa meta deixaria seu IMC abaixo de 18,5. Escolha um peso maior.' };
        return { ok: true };
    }
    /** Estimativas mostradas no passo "Seu plano". */
    static plan(draft, todayIso) {
        const peso = this.num(draft.peso), meta = this.num(draft.meta), alt = this.num(draft.alt);
        const ritmo = this.num(draft.ritmo) || 0.5, ativ = this.num(draft.ativ) || 1.2;
        const male = draft.sexo !== 'f';
        const age = BmrTdeeCalculatorModel.calculateAge(draft.nasc, new Date(todayIso + 'T12:00:00'));
        const bmr = BmrTdeeCalculatorModel.calculateBMR(peso, alt, age, male);
        const tdee = BmrTdeeCalculatorModel.calculateTDEE(bmr, ativ);
        const targetKcal = BmrTdeeCalculatorModel.calculateTargetCalories(tdee, ritmo, male);
        const weeks = peso > meta ? Math.ceil((peso - meta) / ritmo) : 0;
        const eta = new Date(todayIso + 'T12:00:00');
        eta.setDate(eta.getDate() + weeks * 7);
        return { tdee, targetKcal, weeks, eta: weeks ? eta : null };
    }
    /**
     * Aplica o cadastro ao estado (rascunho) e devolve-o. Preserva tudo o que já existe
     * (catálogos, fichas, semana...). Só troca perfil/peso inicial/flags de cadastro.
     */
    static apply(state, draft, { todayIso, pinHash = null, pinLen = null, bio = null } = {}) {
        const peso = this.num(draft.peso);
        state.perfil = {
            ...(state.perfil || {}),
            nome: String(draft.nome || '').trim(),
            alt: this.num(draft.alt),
            nasc: draft.nasc,
            ini: peso,
            meta: this.num(draft.meta),
            sexo: draft.sexo === 'f' ? 'f' : 'm',
            ativ: this.num(draft.ativ) || 1.2,
            ritmo: this.num(draft.ritmo) || 0.5,
            agua: 8
        };
        const pesos = Array.isArray(state.pesos) ? state.pesos : [];
        if (!pesos.some(x => x.d === todayIso))
            pesos.push({ id: 'p0', d: todayIso, kg: peso });
        state.pesos = pesos;
        state.inicio = state.inicio || todayIso;
        state.mkOk = Array.isArray(state.mkOk) ? state.mkOk : [];
        state.onb = true;
        state.consentimento = { politica: true, d: todayIso };
        if (pinHash) {
            state.pin = pinHash;
            state.pinLen = pinLen;
        }
        if (bio)
            state.bio = bio;
        return state;
    }
}
