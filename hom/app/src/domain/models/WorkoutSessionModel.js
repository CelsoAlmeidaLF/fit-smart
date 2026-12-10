// @ts-nocheck
/**
 * Domínio: conclusão de um treino de ficha (cargas, histórico, recordes e registro do treino).
 * Função pura: recebe o que existe e devolve o que deve ser gravado, SEM mutar nada.
 * Quem chama aplica o resultado de uma vez só (transação), então uma falha nunca
 * deixa estado parcial ("fantasma") em memória.
 */
export class WorkoutSessionModel {
    static MAX_MIN = 300;
    static parseLoad(raw) {
        const v = parseFloat(String(raw ?? '').replace(',', '.'));
        return Number.isFinite(v) && v > 0 ? v : 0;
    }
    /**
     * @param {object} p
     * @param {{nome:string, ex:{n:string, sr:string}[]}} p.ficha
     * @param {{index:number, raw:string}[]} p.loads  campos de carga preenchidos na tela
     * @param {number} p.doneCount  exercícios marcados como concluídos
     * @param {number} p.min        duração em minutos
     * @param {number} p.kcal       gasto estimado
     * @param {string} p.today      AAAA-MM-DD
     * @param {string} p.id         id do registro do treino
     * @param {object} p.cargas     carga atual por exercício (não é alterado)
     * @param {object} p.hcarga     histórico de carga por exercício (não é alterado)
     */
    static record({ ficha, loads, doneCount, min, kcal, today, id, cargas, hcarga }) {
        if (!ficha || !Array.isArray(ficha.ex))
            return { ok: false, error: 'Ficha inválida.' };
        if (!(Number.isFinite(min) && min > 0 && min <= this.MAX_MIN)) {
            return { ok: false, error: 'Informe a duração do treino (1 a 300 minutos).' };
        }
        const nextCargas = { ...(cargas || {}) };
        const nextH = {};
        for (const [k, v] of Object.entries(hcarga || {}))
            nextH[k] = Array.isArray(v) ? v.map(h => ({ ...h })) : [];
        const prs = [];
        for (const { index, raw } of loads || []) {
            const val = this.parseLoad(raw);
            const ex = ficha.ex[index];
            if (!(val > 0) || !ex)
                continue;
            const nome = ex.n;
            const antes = (nextH[nome] || []).filter(h => h.d !== today);
            const kgs = antes.map(h => Number(h.kg)).filter(Number.isFinite);
            const recorde = kgs.length ? Math.max(...kgs) : 0;
            const isPr = antes.length > 0 && val > recorde;
            if (isPr)
                prs.push({ nome, kg: val, diff: val - recorde });
            nextCargas[nome] = val;
            antes.push({ d: today, kg: val, pr: isPr ? 1 : 0 });
            antes.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
            nextH[nome] = antes;
        }
        const total = ficha.ex.length;
        const treino = {
            id,
            d: today,
            tipo: `${ficha.nome} (${Math.max(0, doneCount | 0)}/${total} exercícios)`,
            ic: 'dumb',
            min,
            kcal
        };
        return { ok: true, cargas: nextCargas, hcarga: nextH, treino, prs };
    }
}
