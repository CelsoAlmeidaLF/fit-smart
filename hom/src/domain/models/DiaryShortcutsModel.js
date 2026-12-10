// @ts-nocheck
/**
 * Atalhos do Diário: copiar o dia anterior (inteiro ou uma refeição) e lançar/salvar refeições favoritas.
 * Funções puras: devolvem os novos lançamentos e deixam a gravação para quem chamou.
 */
export class DiaryShortcutsModel {
    static REFEICOES = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar'];
    /** Dia anterior de uma data ISO (usa meio-dia para não sofrer com horário de verão). */
    static previousDay(iso) {
        const d = new Date(iso + 'T12:00');
        d.setDate(d.getDate() - 1);
        return d.toISOString().slice(0, 10);
    }
    static sumKcal(list) {
        return (list || []).reduce((t, x) => t + (Number(x.kcal) || 0), 0);
    }
    /** Refeições do dia com lançamentos, na ordem do dia (café, almoço, lanche, jantar). */
    static mealsOn(comidas, day) {
        const list = (comidas || []).filter(x => x.d === day);
        return DiaryShortcutsModel.REFEICOES
            .filter(r => list.some(x => x.ref === r))
            .map(r => {
            const items = list.filter(x => x.ref === r);
            return { ref: r, items, kcal: DiaryShortcutsModel.sumKcal(items) };
        });
    }
    /** Lançamentos copiados do dia anterior para `to`. `ref` = '*' copia o dia inteiro. */
    static copyFromPrevious(comidas, to, ref, uid) {
        const from = DiaryShortcutsModel.previousDay(to);
        return (comidas || [])
            .filter(x => x.d === from && (ref === '*' || x.ref === ref))
            .map((x, i) => ({ ...x, id: uid() + i, d: to }));
    }
    /** Favorita criada a partir de uma refeição já lançada em `day`; null se não houver itens. */
    static buildFavorite(comidas, day, ref, nome, uid) {
        const items = (comidas || []).filter(x => x.d === day && x.ref === ref);
        const n = String(nome || '').trim();
        if (!items.length || !n)
            return null;
        return { id: uid(), nome: n, ref, it: items.map(x => ({ nome: x.nome, kcal: x.kcal, aid: x.aid || null })) };
    }
    /** Lançamentos de uma favorita em `day`, na refeição da própria favorita. */
    static launchFavorite(fav, day, uid) {
        if (!fav || !Array.isArray(fav.it))
            return [];
        return fav.it.map((x, i) => ({ id: uid() + i, d: day, ref: fav.ref, aid: x.aid || null, nome: x.nome, kcal: x.kcal }));
    }
    /**
     * Seleciona a refeição de ontem mais relevante para repetir hoje em 1 toque:
     * prioriza `preferredRef` (ex.: refeição do horário atual); se não existir ontem, devolve a primeira disponível.
     */
    static pickYesterdayMeal(comidas, todayIso, preferredRef = '') {
        const prev = DiaryShortcutsModel.previousDay(todayIso);
        const meals = DiaryShortcutsModel.mealsOn(comidas, prev);
        if (!meals.length)
            return null;
        if (preferredRef) {
            const match = meals.find(m => m.ref === preferredRef);
            if (match)
                return match;
        }
        return meals[0];
    }
}
