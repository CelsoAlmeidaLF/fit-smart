// @ts-nocheck
/**
 * Modelo Matemático de Fadiga Muscular e Recuperação por Volume
 */
export class MuscleRecoveryModel {
    static STATUS_LABELS = {
        ok: 'Pronto',
        warn: 'Quase pronto',
        bad: 'Recuperando',
        new: 'Sem registro'
    };
    static STATUS_ICONS = {
        ok: 'check',
        warn: 'hourglass',
        bad: 'moon',
        new: 'minus'
    };
    static MUSCLE_IMAGE_MAP = {
        'peitoral-maior': 'assets/musculos/04_peitoral_ombros_pescoco/14_peitoral_maior.jpg',
        'deltoides-geral': 'assets/musculos/04_peitoral_ombros_pescoco/15_deltoides_geral.jpg',
        'deltoide-anterior': 'assets/musculos/04_peitoral_ombros_pescoco/16_deltoide_anterior.jpg',
        'deltoide-lateral': 'assets/musculos/04_peitoral_ombros_pescoco/17_deltoide_lateral.jpg',
        'esternocleidomastoideo-pescoco': 'assets/musculos/04_peitoral_ombros_pescoco/18_esternocleidomastoideo_pescoco.jpg',
        'latissimo-do-dorso': 'assets/musculos/05_costas_manguito_rotador/19_latissimo_do_dorso.jpg',
        'trapezio': 'assets/musculos/05_costas_manguito_rotador/20_trapezio.jpg',
        'romboides': 'assets/musculos/05_costas_manguito_rotador/21_romboides.jpg',
        'eretor-da-espinha': 'assets/musculos/05_costas_manguito_rotador/22_eretor_da_espinha.jpg',
        'quadrado-lombar': 'assets/musculos/05_costas_manguito_rotador/23_quadrado_lombar.jpg',
        'redondo-maior-deltoide-posterior': 'assets/musculos/05_costas_manguito_rotador/24_redondo_maior_deltoide_posterior.jpg',
        'supraespinal': 'assets/musculos/05_costas_manguito_rotador/25_supraespinal.jpg',
        'infraespinal': 'assets/musculos/05_costas_manguito_rotador/26_infraespinal.jpg',
        'redondo-menor': 'assets/musculos/05_costas_manguito_rotador/27_redondo_menor.jpg',
        'reto-abdominal': 'assets/musculos/06_abdomen_core/28_reto_abdominal.jpg',
        'obliquos-externos': 'assets/musculos/06_abdomen_core/29_obliquos_externos.jpg',
        'transverso-do-abdomen': 'assets/musculos/06_abdomen_core/30_transverso_do_abdomen.jpg',
        'serratil-anterior': 'assets/musculos/06_abdomen_core/31_serratil_anterior.jpg',
        'biceps-braquial': 'assets/musculos/07_bracos_antebracos/32_biceps_braquial.jpg',
        'coracobraquial-cabeca-curta-biceps': 'assets/musculos/07_bracos_antebracos/33_coracobraquial_cabeca_curta_biceps.jpg',
        'braquial': 'assets/musculos/07_bracos_antebracos/34_braquial.jpg',
        'triceps-braquial-geral': 'assets/musculos/07_bracos_antebracos/35_triceps_braquial_geral.jpg',
        'cabeca-longa-triceps': 'assets/musculos/07_bracos_antebracos/36_cabeca_longa_triceps.jpg',
        'antebraco-geral': 'assets/musculos/07_bracos_antebracos/37_antebraco_geral.jpg',
        'braquiorradial': 'assets/musculos/07_bracos_antebracos/38_braquiorradial.jpg',
        'flexores-do-antebraco': 'assets/musculos/07_bracos_antebracos/39_flexores_do_antebraco.jpg',
        'extensores-do-antebraco': 'assets/musculos/07_bracos_antebracos/40_extensores_do_antebraco.jpg',
        'gluteo-maximo': 'assets/musculos/08_gluteos_quadril_coxas/41_gluteo_maximo.jpg',
        'gluteo-medio': 'assets/musculos/08_gluteos_quadril_coxas/42_gluteo_medio.jpg',
        'tensor-da-fascia-lata': 'assets/musculos/08_gluteos_quadril_coxas/43_tensor_da_fascia_lata.jpg',
        'quadriceps-geral': 'assets/musculos/08_gluteos_quadril_coxas/44_quadriceps_geral.jpg',
        'vasto-medial': 'assets/musculos/08_gluteos_quadril_coxas/45_vasto_medial.jpg',
        'isquiotibiais-geral': 'assets/musculos/08_gluteos_quadril_coxas/46_isquiotibiais_geral.jpg',
        'biceps-femoral': 'assets/musculos/08_gluteos_quadril_coxas/47_biceps_femoral.jpg',
        'adutores-da-coxa': 'assets/musculos/08_gluteos_quadril_coxas/48_adutores_da_coxa.jpg',
        'gracil': 'assets/musculos/08_gluteos_quadril_coxas/49_gracil.jpg',
        'sartorio': 'assets/musculos/08_gluteos_quadril_coxas/50_sartorio.jpg',
        'gastrocnemio': 'assets/musculos/09_pernas_panturrilhas/51_gastrocnemio.jpg',
        'soleo': 'assets/musculos/09_pernas_panturrilhas/52_soleo.jpg',
        'tibial-anterior': 'assets/musculos/09_pernas_panturrilhas/53_tibial_anterior.jpg',
        'fibulares-longo-e-curto': 'assets/musculos/09_pernas_panturrilhas/54_fibulares_longo_e_curto.jpg'
    };
    static getMuscleIconPath(muscleId) {
        return this.MUSCLE_IMAGE_MAP[muscleId] || null;
    }
    /** Vistas do corpo inteiro (data.zip > 02_vistas_corporais_isoladas) */
    static BODY_VIEW_IMAGES = {
        front: 'assets/musculos/02_vistas_corporais_isoladas/05_vista_anterior_frente.jpg',
        back: 'assets/musculos/02_vistas_corporais_isoladas/08_vista_posterior_costas.jpg'
    };
    static BODY_VIEW_LABELS = { front: 'anterior (frente)', back: 'posterior (costas)' };
    /** Ícone original de data/icones_musculos_app_fitness por músculo (o do próprio ou o do grupo mais próximo) */
    static MUSCLE_ICON_MAP = {
        'peitoral-maior': 'assets/icones_musculos/01_peitoral_ombros_pescoco/01_icone_peitoral_maior.jpg',
        'deltoides-geral': 'assets/icones_musculos/01_peitoral_ombros_pescoco/02_icone_deltoides.jpg',
        'deltoide-anterior': 'assets/icones_musculos/01_peitoral_ombros_pescoco/02_icone_deltoides.jpg',
        'deltoide-lateral': 'assets/icones_musculos/01_peitoral_ombros_pescoco/02_icone_deltoides.jpg',
        'esternocleidomastoideo-pescoco': 'assets/icones_musculos/01_peitoral_ombros_pescoco/03_icone_pescoco.jpg',
        'latissimo-do-dorso': 'assets/icones_musculos/02_costas_manguito_rotador/04_icone_latissimo_do_dorso.jpg',
        'trapezio': 'assets/icones_musculos/02_costas_manguito_rotador/05_icone_trapezio.jpg',
        'romboides': 'assets/icones_musculos/02_costas_manguito_rotador/05_icone_trapezio.jpg',
        'eretor-da-espinha': 'assets/icones_musculos/02_costas_manguito_rotador/06_icone_lombar_eretor_espinha.jpg',
        'quadrado-lombar': 'assets/icones_musculos/02_costas_manguito_rotador/06_icone_lombar_eretor_espinha.jpg',
        'redondo-maior-deltoide-posterior': 'assets/icones_musculos/02_costas_manguito_rotador/07_icone_manguito_rotador.jpg',
        'supraespinal': 'assets/icones_musculos/02_costas_manguito_rotador/07_icone_manguito_rotador.jpg',
        'infraespinal': 'assets/icones_musculos/02_costas_manguito_rotador/07_icone_manguito_rotador.jpg',
        'redondo-menor': 'assets/icones_musculos/02_costas_manguito_rotador/07_icone_manguito_rotador.jpg',
        'reto-abdominal': 'assets/icones_musculos/03_abdomen_core/08_icone_reto_abdominal.jpg',
        'transverso-do-abdomen': 'assets/icones_musculos/03_abdomen_core/08_icone_reto_abdominal.jpg',
        'obliquos-externos': 'assets/icones_musculos/03_abdomen_core/09_icone_obliquos.jpg',
        'serratil-anterior': 'assets/icones_musculos/03_abdomen_core/09_icone_obliquos.jpg',
        'biceps-braquial': 'assets/icones_musculos/04_bracos_antebracos/10_icone_biceps.jpg',
        'coracobraquial-cabeca-curta-biceps': 'assets/icones_musculos/04_bracos_antebracos/10_icone_biceps.jpg',
        'braquial': 'assets/icones_musculos/04_bracos_antebracos/10_icone_biceps.jpg',
        'triceps-braquial-geral': 'assets/icones_musculos/04_bracos_antebracos/11_icone_triceps.jpg',
        'cabeca-longa-triceps': 'assets/icones_musculos/04_bracos_antebracos/11_icone_triceps.jpg',
        'antebraco-geral': 'assets/icones_musculos/04_bracos_antebracos/12_icone_antebraco.jpg',
        'braquiorradial': 'assets/icones_musculos/04_bracos_antebracos/12_icone_antebraco.jpg',
        'flexores-do-antebraco': 'assets/icones_musculos/04_bracos_antebracos/12_icone_antebraco.jpg',
        'extensores-do-antebraco': 'assets/icones_musculos/04_bracos_antebracos/12_icone_antebraco.jpg',
        'gluteo-maximo': 'assets/icones_musculos/05_gluteos_coxas_pernas/13_icone_gluteo_maximo.jpg',
        'gluteo-medio': 'assets/icones_musculos/05_gluteos_coxas_pernas/13_icone_gluteo_maximo.jpg',
        'tensor-da-fascia-lata': 'assets/icones_musculos/05_gluteos_coxas_pernas/13_icone_gluteo_maximo.jpg',
        'quadriceps-geral': 'assets/icones_musculos/05_gluteos_coxas_pernas/14_icone_quadriceps.jpg',
        'vasto-medial': 'assets/icones_musculos/05_gluteos_coxas_pernas/14_icone_quadriceps.jpg',
        'sartorio': 'assets/icones_musculos/05_gluteos_coxas_pernas/14_icone_quadriceps.jpg',
        'isquiotibiais-geral': 'assets/icones_musculos/05_gluteos_coxas_pernas/15_icone_isquiotibiais.jpg',
        'biceps-femoral': 'assets/icones_musculos/05_gluteos_coxas_pernas/15_icone_isquiotibiais.jpg',
        'adutores-da-coxa': 'assets/icones_musculos/05_gluteos_coxas_pernas/16_icone_adutores_da_coxa.jpg',
        'gracil': 'assets/icones_musculos/05_gluteos_coxas_pernas/16_icone_adutores_da_coxa.jpg',
        'gastrocnemio': 'assets/icones_musculos/05_gluteos_coxas_pernas/17_icone_gastrocnemio.jpg',
        'soleo': 'assets/icones_musculos/05_gluteos_coxas_pernas/17_icone_gastrocnemio.jpg',
        'tibial-anterior': 'assets/icones_musculos/05_gluteos_coxas_pernas/18_icone_tibial_anterior.jpg',
        'fibulares-longo-e-curto': 'assets/icones_musculos/05_gluteos_coxas_pernas/18_icone_tibial_anterior.jpg'
    };
    static getRegionalIconPath(muscle) {
        return (muscle && this.MUSCLE_ICON_MAP[muscle.id]) || null;
    }
    /** Foto própria do músculo; se não houver, ícone regional; nunca desenho por código */
    static getMuscleImage(muscle) {
        if (!muscle || !muscle.id)
            return null;
        return this.getMuscleIconPath(muscle.id) || this.getRegionalIconPath(muscle);
    }
    /** Nome do ícone Lucide de cada status: ok = check, warn = hourglass, bad = moon (descanso), novo = minus. */
    static getStatusIconName(key) {
        return { ok: 'check', warn: 'hourglass', bad: 'moon' }[key] || 'minus';
    }
    /** <svg> Lucide (18 px) do status, via fachada global FinancIcons (vazio fora do navegador). */
    static getStatusIconSvg(key, size = 18) {
        return globalThis.FinancIcons?.svg(this.getStatusIconName(key), { size }) ?? '';
    }
    /**
     * Calcula a fadiga acumulada em cada músculo a partir do histórico de treinos
     */
    static computeFatigue(workouts = [], musclesById = {}, customRecoveryHours = {}) {
        const fatigue = {};
        for (const w of workouts) {
            if (!w || typeof w !== 'object')
                continue;
            const rawTime = w.timestamp ?? w.t;
            let wTime = Number(rawTime);
            if (!Number.isFinite(wTime) || wTime <= 0) {
                if (typeof rawTime === 'string') {
                    const parsed = Date.parse(rawTime);
                    wTime = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
                }
                else {
                    wTime = 0;
                }
            }
            if (!wTime)
                continue;
            const volume = Object.create(null);
            const exList = w.exercises || w.ex || [];
            exList.forEach(e => {
                if (!e)
                    return;
                const setsCount = Array.isArray(e.sets) ? e.sets.length : (Number.isFinite(Number(e.sets)) ? Math.max(0, Number(e.sets)) : 0);
                if (!setsCount)
                    return;
                const pMuscle = e.primaryMuscleId || e.m;
                if (pMuscle) {
                    volume[pMuscle] = (volume[pMuscle] || 0) + setsCount;
                }
                const secMuscles = e.secondaryMuscleIds || e.sec || [];
                secMuscles.forEach(x => {
                    if (x)
                        volume[x] = (volume[x] || 0) + setsCount * 0.5; // Sinérgicos recebem 50% de volume
                });
            });
            for (const id of Object.keys(volume)) {
                const muscle = Object.prototype.hasOwnProperty.call(musclesById, id) ? musclesById[id] : null;
                if (!muscle)
                    continue;
                const rawCustom = Object.prototype.hasOwnProperty.call(customRecoveryHours, id) ? Number(customRecoveryHours[id]) : NaN;
                const baseHours = Number.isFinite(rawCustom) && rawCustom >= 1
                    ? rawCustom
                    : (muscle.h || muscle.recoveryHours || 48);
                // Fator de escala volumétrica: entre 0.6x (baixo volume) e 1.4x (alto volume)
                const scaleFactor = Math.max(0.6, Math.min(1.4, 0.45 + 0.18 * volume[id]));
                const recoveryEnd = wTime + baseHours * 3600 * 1000 * scaleFactor;
                if (!fatigue[id]) {
                    fatigue[id] = {
                        timestamp: wTime,
                        end: recoveryEnd,
                        volume: volume[id]
                    };
                }
                else {
                    const isNewerWorkout = wTime >= fatigue[id].timestamp;
                    if (recoveryEnd > fatigue[id].end) {
                        fatigue[id].end = recoveryEnd;
                    }
                    if (isNewerWorkout) {
                        fatigue[id].timestamp = wTime;
                        fatigue[id].volume = volume[id];
                    }
                }
            }
        }
        return fatigue;
    }
    /**
     * Obtém o estado de prontidão de um músculo específico considerando overrides manuais
     */
    static getMuscleStatus(muscleId, fatigueMap = {}, manualOverrides = {}, now = Date.now()) {
        const override = manualOverrides[muscleId];
        const fatigue = fatigueMap[muscleId];
        // Verificar se override expirou ou foi superado por novo treino
        if (override) {
            const overrideAt = Number(override.t) || 0;
            if ((fatigue && fatigue.timestamp > overrideAt) || (override.ate && now > override.ate)) {
                // Expirou
            }
            else {
                const remainingHours = override.ate ? Math.max(1, Math.ceil((override.ate - now) / 3600000)) : null;
                return {
                    key: override.k,
                    label: `${this.STATUS_LABELS[override.k] || override.k} (ajustado${remainingHours ? ', ' + remainingHours + ' h' : ''})`,
                    percent: override.k === 'ok' ? 1.0 : override.k === 'warn' ? 0.75 : override.k === 'new' ? 0 : 0.25,
                    remainingHours,
                    isManual: true,
                    volume: fatigue && fatigue.volume
                };
            }
        }
        if (!fatigue) {
            return { key: 'new', label: 'Sem registro', percent: 0, remainingHours: 0, isManual: false };
        }
        const left = fatigue.end - now;
        if (left <= 0) {
            return { key: 'ok', label: 'Pronto', percent: 1.0, remainingHours: 0, isManual: false, volume: fatigue.volume };
        }
        const totalDuration = fatigue.end - fatigue.timestamp;
        const progress = totalDuration > 0 ? Math.max(0, Math.min(1, 1 - left / totalDuration)) : 1;
        const remainingHours = Math.ceil(left / 3600000);
        const isBad = progress < 0.5;
        const key = isBad ? 'bad' : 'warn';
        const label = `${isBad ? 'Recuperando' : 'Quase pronto'} · ${remainingHours} h`;
        return {
            key,
            label,
            percent: progress,
            remainingHours,
            isManual: false,
            volume: fatigue.volume
        };
    }
}
