/**
 * Domínio: regras de registro de peso (validação, substituição no mesmo dia, exclusão reversível).
 * Funções puras: não tocam em DOM nem em storage; nunca mutam os argumentos.
 */
export class WeightModel {
  static MIN_KG = 30;
  static MAX_KG = 350;

  /** Converte "80,5" / "80.5" / 80.5 em número; devolve NaN se não for numérico. */
  static parseKg(raw) {
    if (typeof raw === 'number') return raw;
    const txt = String(raw ?? '').trim().replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(txt)) return NaN;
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
    if (!m) return { ok: false, error: 'Informe uma data válida.' };
    const y = Number(m[1]), mo = Number(m[2]), da = Number(m[3]);
    const dt = new Date(y, mo - 1, da);
    const real = dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === da;
    if (!real) return { ok: false, error: 'Informe uma data válida.' };
    if (todayIso && txt > todayIso) return { ok: false, error: 'A data não pode estar no futuro.' };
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
    if (index < 0) return { list: src, removed: null, index: -1 };
    const next = src.slice();
    const [removed] = next.splice(index, 1);
    return { list: next, removed, index };
  }

  /** Reinsere um item removido na posição original (sem duplicar o id). */
  static restoreAt(list, item, index) {
    const src = Array.isArray(list) ? list.slice() : [];
    if (!item || src.some(x => x && x.id === item.id)) return src;
    src.splice(Math.max(0, Math.min(index, src.length)), 0, item);
    return src;
  }
}
