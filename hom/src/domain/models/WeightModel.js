// @ts-nocheck
/**
 * Domínio: regras de registro de peso (validação, substituição no mesmo dia, exclusão reversível).
 * Funções puras: não tocam em DOM nem em storage; nunca mutam os argumentos.
 */
export class WeightModel {
    static MIN_KG = 30;
    static MAX_KG = 350;
    /** Converte "80,5" / "80.5" / 80.5 em número; devolve NaN se não for numérico. */
    static parseKg(raw) {
        if (typeof raw === 'number')
            return raw;
        const txt = String(raw ?? '').trim().replace(',', '.');
        if (!/^\d+(\.\d+)?$/.test(txt))
            return NaN;
        return Number(txt);
    }
    /** Aceita pesos de 30 a 350 kg (como o bkp). */
    static validateKg(raw) {
        const kg = this.parseKg(raw);
        if (!Number.isFinite(kg) || !(kg >= this.MIN_KG && kg <= this.MAX_KG)) {
            return { ok: false, error: `Informe um peso entre ${this.MIN_KG} e ${this.MAX_KG} kg.` };
        }
        return { ok: true, kg };
    }
    /** Data ISO válida (AAAA-MM-DD) e não futura. */
    static validateDate(iso, todayIso) {
        const txt = String(iso || '');
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(txt);
        if (!m)
            return { ok: false, error: 'Informe uma data válida.' };
        const y = Number(m[1]), mo = Number(m[2]), da = Number(m[3]);
        const dt = new Date(y, mo - 1, da);
        const real = dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === da;
        if (!real)
            return { ok: false, error: 'Informe uma data válida.' };
        if (todayIso && txt > todayIso)
            return { ok: false, error: 'A data não pode estar no futuro.' };
        return { ok: true, d: txt };
    }
    /**
     * Insere o peso substituindo qualquer registro do mesmo dia (regra do bkp).
     * Devolve uma nova lista; os demais campos de cada registro são preservados.
     */
    static upsert(pesos, entry) {
        const list = (Array.isArray(pesos) ? pesos : []).filter(p => p && p.d !== entry.d);
        list.push({ id: entry.id, d: entry.d, kg: entry.kg });
        return list;
    }
    /** Remove por id e informa onde estava, para permitir "Desfazer". */
    static removeById(list, id) {
        const src = Array.isArray(list) ? list : [];
        const index = src.findIndex(x => x && x.id === id);
        if (index < 0)
            return { list: src, removed: null, index: -1 };
        const next = src.slice();
        const [removed] = next.splice(index, 1);
        return { list: next, removed, index };
    }
    /** Reinsere um item removido na posição original (sem duplicar o id). */
    static restoreAt(list, item, index) {
        const src = Array.isArray(list) ? list.slice() : [];
        if (!item || src.some(x => x && x.id === item.id))
            return src;
        src.splice(Math.max(0, Math.min(index, src.length)), 0, item);
        return src;
    }
    /**
     * Calcula a média móvel de janela temporal (padrão 7 dias) sobre a série de pesos.
     * Filtra oscilações diárias de retenção hídrica sem mutar o array de entrada.
     * @param {Array<{d:string, kg:number}>} pesos
     * @param {number} windowDays
     * @returns {Array<{d:string, kg:number, avg:number}>}
     */
    static movingAverage7d(pesos, windowDays = 7) {
        const DAY_MS = 86400000;
        const winMs = Math.max(1, Number(windowDays) || 7) * DAY_MS;
        const sorted = (Array.isArray(pesos) ? pesos : [])
            .filter(p => p && typeof p.d === 'string' && Number.isFinite(Number(p.kg)))
            .map(p => ({ ...p, kg: Number(p.kg), _ts: Date.parse(p.d + 'T12:00:00Z') }))
            .filter(p => Number.isFinite(p._ts))
            .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
        return sorted.map((p, idx) => {
            const minTs = p._ts - (winMs - DAY_MS);
            let sum = 0;
            let count = 0;
            for (let j = idx; j >= 0; j--) {
                if (sorted[j]._ts < minTs)
                    break;
                sum += sorted[j].kg;
                count++;
            }
            const avg = Math.round((sum / Math.max(1, count)) * 100) / 100;
            const { _ts, ...rest } = p;
            return { ...rest, avg };
        });
    }
    /**
     * Converte uma sequência de pontos [x, y] em um path SVG suavizado (Catmull-Rom -> Bézier cúbica).
     */
    static smoothPath(points = []) {
        if (!Array.isArray(points) || !points.length)
            return '';
        if (points.length === 1)
            return `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
        if (points.length === 2) {
            return `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)} L${points[1][0].toFixed(1)} ${points[1][1].toFixed(1)}`;
        }
        let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
        for (let i = 0; i < points.length - 1; i++) {
            const p0 = points[Math.max(0, i - 1)];
            const p1 = points[i];
            const p2 = points[i + 1];
            const p3 = points[Math.min(points.length - 1, i + 2)];
            const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
            const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
            const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
            const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
            d += ` C${cp1x.toFixed(1)} ${cp1y.toFixed(1)} ${cp2x.toFixed(1)} ${cp2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
        }
        return d;
    }
}
