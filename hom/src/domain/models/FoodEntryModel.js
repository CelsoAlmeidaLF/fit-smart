// @ts-nocheck
/**
 * Lançamento de alimento no Diário: recentes para a busca, validação e montagem do registro.
 * Domínio puro (sem DOM): recebe valores e devolve o resultado ou a mensagem de erro.
 */
export class FoodEntryModel {
    /** Até `max` alimentos usados por último nos lançamentos (mais recente primeiro, sem repetir). */
    static recentFoods(comidas, alimentos, max = 6) {
        const out = [];
        const list = comidas || [];
        for (let i = list.length - 1; i >= 0 && out.length < max; i--) {
            const a = (alimentos || []).find(x => x.id === list[i].aid);
            if (a && !out.includes(a))
                out.push(a);
        }
        return out;
    }
    /** Alimento cadastrado ou digitado na hora; `kcal` é por porção e `qty` o número de porções. */
    static validate({ nome, kcal, qty }) {
        const n = String(nome ?? '').trim();
        const k = Number(kcal);
        const q = Number(qty);
        if (!n || !(k > 0))
            return { ok: false, error: 'Informe o nome e as calorias.' };
        if (!(q > 0 && q <= 20))
            return { ok: false, error: 'Informe a quantidade.' };
        return { ok: true, nome: n, kcal: k, qty: q, total: Math.round(k * q) };
    }
    /** Registro do diário; com mais de uma porção o nome ganha o sufixo "(2×)". */
    static buildEntry({ id, d, ref, aid, nome, kcal, qty }, fmt = n => String(n)) {
        return { id, d, ref, aid: aid || null, nome: nome + (qty !== 1 ? ` (${fmt(qty)}×)` : ''), kcal: Math.round(kcal * qty) };
    }
    /** Refeição sugerida pelo horário: café até 10h, almoço até 15h, lanche até 18h, jantar depois. */
    static defaultRef(hour = new Date().getHours(), refs = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar']) {
        const h = Number.isFinite(Number(hour)) ? Number(hour) : new Date().getHours();
        const list = Array.isArray(refs) && refs.length >= 4 ? refs : ['Café da manhã', 'Almoço', 'Lanche', 'Jantar'];
        return h < 10 ? list[0] : h < 15 ? list[1] : h < 18 ? list[2] : list[3];
    }
}
