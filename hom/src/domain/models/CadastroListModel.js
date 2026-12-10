// @ts-nocheck
import { GRUPOS } from '../catalogs/WorkoutCatalog.js';
/**
 * Listas de Cadastros (Alimentos, Exercícios, Fichas, Atividades, Favoritas):
 * busca sem acento, filtro por grupo, ordenação e texto de contagem. Domínio puro:
 * recebe o estado e devolve linhas prontas, sem tocar no DOM.
 */
export class CadastroListModel {
    static KINDS = ['ali', 'ex', 'fic', 'atv', 'fav'];
    static PLACEHOLDER = {
        ali: 'Buscar alimento', ex: 'Buscar exercício', fic: 'Buscar ficha', atv: 'Buscar atividade', fav: 'Buscar favorita'
    };
    /** Rótulo do botão de criação; null quando a aba não cria itens por aqui (Favoritas). */
    static NEW_LABEL = { ali: '+ Novo', ex: '+ Novo', fic: '+ Nova', atv: '+ Nova', fav: null };
    static NOUN = {
        ali: 'alimentos', ex: 'exercícios', fic: 'fichas', atv: 'atividades', fav: 'refeições favoritas'
    };
    /** minúsculas e sem acento, para a busca achar "maca" em "Maçã" */
    static norm(text) {
        return String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    }
    static _sorter() {
        return (a, b) => String(a.nome).localeCompare(String(b.nome), 'pt');
    }
    /**
     * @param {string} kind ali | ex | fic | atv | fav
     * @param {object} state estado do app (não é alterado)
     * @param {{q?:string,g?:string}} opts busca e grupo muscular (só exercícios)
     * @returns {{rows:Array, groups:Array|null, total:number, matched:number, filtered:boolean}}
     */
    static list(kind, state, { q = '', g = '' } = {}) {
        const s = state || {};
        const needle = CadastroListModel.norm(String(q).trim());
        const hit = nome => !needle || CadastroListModel.norm(nome).includes(needle);
        const sort = CadastroListModel._sorter();
        const filtered = !!(needle || (kind === 'ex' && g));
        let all = [];
        let rows = [];
        let groups = null;
        if (kind === 'ali') {
            all = [...(s.alimentos || [])].sort(sort);
            rows = all.filter(a => hit(a.nome));
        }
        else if (kind === 'ex') {
            all = s.exercicios || [];
            rows = all.filter(x => hit(x.nome) && (!g || x.g === g));
            groups = GRUPOS
                .map(grp => ({ g: grp, items: rows.filter(x => x.g === grp).sort(sort) }))
                .filter(x => x.items.length);
        }
        else if (kind === 'fic') {
            all = Object.entries(s.fichas || {}).map(([k, f]) => ({ ...f, k }));
            rows = all.filter(f => hit(f.nome));
        }
        else if (kind === 'atv') {
            all = [...(s.atividades || [])].sort(sort);
            rows = all.filter(a => hit(a.nome));
        }
        else if (kind === 'fav') {
            all = s.favs || [];
            rows = all.filter(f => hit(f.nome));
        }
        return { rows, groups, total: all.length, matched: rows.length, filtered };
    }
    /** "25 alimentos cadastrados" ou, com busca, "3 de 25 alimentos". */
    static countText(kind, { total, matched, filtered }) {
        const noun = CadastroListModel.NOUN[kind] || 'itens';
        if (filtered)
            return `${matched} de ${total} ${noun}`;
        const fem = ['fic', 'atv', 'fav'].includes(kind);
        return `${total} ${noun} cadastrad${fem ? 'as' : 'os'}`;
    }
}
