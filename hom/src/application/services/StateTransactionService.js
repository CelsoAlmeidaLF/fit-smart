// @ts-nocheck
/**
 * Serviço de Aplicação: transação atômica sobre o estado do app.
 * Aplica a mudança numa CÓPIA, grava, e só devolve o novo estado se a gravação deu certo.
 * Se a mudança falhar (exceção, validação) ou o storage recusar (cota cheia), o estado
 * em memória do chamador permanece intacto: não existe "estado fantasma".
 * Fonte canônica: stk-fit-core
 */
export class StateTransactionService {
    constructor(storagePort) {
        this._storage = storagePort;
    }
    /**
     * @param {object} current estado atual (não é alterado)
     * @param {(draft:object)=>any} mutator altera o rascunho; retornar false cancela sem erro
     * @returns {{ok:true,state:object,value:any}|{ok:false,reason:string,error?:Error}}
     */
    commit(current, mutator) {
        let draft;
        try {
            draft = structuredClone(current);
        }
        catch (error) {
            return { ok: false, reason: 'clone', error };
        }
        let value;
        try {
            value = mutator(draft);
        }
        catch (error) {
            return { ok: false, reason: 'mutator', error };
        }
        if (value === false)
            return { ok: false, reason: 'cancelled' };
        let saved = false;
        try {
            saved = this._storage.saveState(draft) !== false;
        }
        catch (error) {
            return { ok: false, reason: 'storage', error };
        }
        if (!saved)
            return { ok: false, reason: 'storage' };
        return { ok: true, state: draft, value };
    }
    async commitAsync(current, mutator) {
        let draft;
        try {
            draft = structuredClone(current);
        }
        catch (error) {
            return { ok: false, reason: 'clone', error };
        }
        let value;
        try {
            value = await mutator(draft);
        }
        catch (error) {
            return { ok: false, reason: 'mutator', error };
        }
        if (value === false)
            return { ok: false, reason: 'cancelled' };
        let saved = false;
        try {
            saved = (await this._storage.saveState(draft)) !== false;
        }
        catch (error) {
            return { ok: false, reason: 'storage', error };
        }
        if (!saved)
            return { ok: false, reason: 'storage' };
        return { ok: true, state: draft, value };
    }
}
