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
    warn: 'clock',
    bad: 'moon',
    new: 'minus'
  };

  static MUSCLE_IMAGE_MAP = {
    'peitoral-maior': 'assets/musculos/04_peitoral_ombros_pescoco/14_peitoral_maior.webp',
    'deltoides-geral': 'assets/musculos/04_peitoral_ombros_pescoco/15_deltoides_geral.webp',
    'deltoide-anterior': 'assets/musculos/04_peitoral_ombros_pescoco/16_deltoide_anterior.webp',
    'deltoide-lateral': 'assets/musculos/04_peitoral_ombros_pescoco/17_deltoide_lateral.webp',
    'esternocleidomastoideo-pescoco': 'assets/musculos/04_peitoral_ombros_pescoco/18_esternocleidomastoideo_pescoco.webp',
    'latissimo-do-dorso': 'assets/musculos/05_costas_manguito_rotador/19_latissimo_do_dorso.webp',
    'trapezio': 'assets/musculos/05_costas_manguito_rotador/20_trapezio.webp',
    'romboides': 'assets/musculos/05_costas_manguito_rotador/21_romboides.webp',
    'eretor-da-espinha': 'assets/musculos/05_costas_manguito_rotador/22_eretor_da_espinha.webp',
    'quadrado-lombar': 'assets/musculos/05_costas_manguito_rotador/23_quadrado_lombar.webp',
    'redondo-maior-deltoide-posterior': 'assets/musculos/05_costas_manguito_rotador/24_redondo_maior_deltoide_posterior.webp',
    'supraespinal': 'assets/musculos/05_costas_manguito_rotador/25_supraespinal.webp',
    'infraespinal': 'assets/musculos/05_costas_manguito_rotador/26_infraespinal.webp',
    'redondo-menor': 'assets/musculos/05_costas_manguito_rotador/27_redondo_menor.webp',
    'reto-abdominal': 'assets/musculos/06_abdomen_core/28_reto_abdominal.webp',
    'obliquos-externos': 'assets/musculos/06_abdomen_core/29_obliquos_externos.webp',
    'transverso-do-abdomen': 'assets/musculos/06_abdomen_core/30_transverso_do_abdomen.webp',
    'serratil-anterior': 'assets/musculos/06_abdomen_core/31_serratil_anterior.webp',
    'biceps-braquial': 'assets/musculos/07_bracos_antebracos/32_biceps_braquial.webp',
    'coracobraquial-cabeca-curta-biceps': 'assets/musculos/07_bracos_antebracos/33_coracobraquial_cabeca_curta_biceps.webp',
    'braquial': 'assets/musculos/07_bracos_antebracos/34_braquial.webp',
    'triceps-braquial-geral': 'assets/musculos/07_bracos_antebracos/35_triceps_braquial_geral.webp',
    'cabeca-longa-triceps': 'assets/musculos/07_bracos_antebracos/36_cabeca_longa_triceps.webp',
    'antebraco-geral': 'assets/musculos/07_bracos_antebracos/37_antebraco_geral.webp',
    'braquiorradial': 'assets/musculos/07_bracos_antebracos/38_braquiorradial.webp',
    'flexores-do-antebraco': 'assets/musculos/07_bracos_antebracos/39_flexores_do_antebraco.webp',
    'extensores-do-antebraco': 'assets/musculos/07_bracos_antebracos/40_extensores_do_antebraco.webp',
    'gluteo-maximo': 'assets/musculos/08_gluteos_quadril_coxas/41_gluteo_maximo.webp',
    'gluteo-medio': 'assets/musculos/08_gluteos_quadril_coxas/42_gluteo_medio.webp',
    'tensor-da-fascia-lata': 'assets/musculos/08_gluteos_quadril_coxas/43_tensor_da_fascia_lata.webp',
    'quadriceps-geral': 'assets/musculos/08_gluteos_quadril_coxas/44_quadriceps_geral.webp',
    'vasto-medial': 'assets/musculos/08_gluteos_quadril_coxas/45_vasto_medial.webp',
    'isquiotibiais-geral': 'assets/musculos/08_gluteos_quadril_coxas/46_isquiotibiais_geral.webp',
    'biceps-femoral': 'assets/musculos/08_gluteos_quadril_coxas/47_biceps_femoral.webp',
    'adutores-da-coxa': 'assets/musculos/08_gluteos_quadril_coxas/48_adutores_da_coxa.webp',
    'gracil': 'assets/musculos/08_gluteos_quadril_coxas/49_gracil.webp',
    'sartorio': 'assets/musculos/08_gluteos_quadril_coxas/50_sartorio.webp',
    'gastrocnemio': 'assets/musculos/09_pernas_panturrilhas/51_gastrocnemio.webp',
    'soleo': 'assets/musculos/09_pernas_panturrilhas/52_soleo.webp',
    'tibial-anterior': 'assets/musculos/09_pernas_panturrilhas/53_tibial_anterior.webp',
    'fibulares-longo-e-curto': 'assets/musculos/09_pernas_panturrilhas/54_fibulares_longo_e_curto.webp'
  };

  static getMuscleIconPath(muscleId) {
    return this.MUSCLE_IMAGE_MAP[muscleId] || null;
  }

  /** Vistas do corpo inteiro (data.zip > 02_vistas_corporais_isoladas) */
  static BODY_VIEW_IMAGES = {
    front: 'assets/musculos/02_vistas_corporais_isoladas/05_vista_anterior_frente.webp',
    back: 'assets/musculos/02_vistas_corporais_isoladas/08_vista_posterior_costas.webp'
  };

  static BODY_VIEW_LABELS = { front: 'anterior (frente)', back: 'posterior (costas)' };

  /** Ícones regionais (data.zip > icones_musculos_app_fitness), usados só se o músculo não tiver foto própria */
  static REGIONAL_ICON_RULES = [
    [/pescoço/i, 'assets/icones_musculos/01_peitoral_ombros_pescoco/03_icone_pescoco.webp'],
    [/ombro/i, 'assets/icones_musculos/01_peitoral_ombros_pescoco/02_icone_deltoides.webp'],
    [/peitoral/i, 'assets/icones_musculos/01_peitoral_ombros_pescoco/01_icone_peitoral_maior.webp'],
    [/manguito|costas superiores/i, 'assets/icones_musculos/02_costas_manguito_rotador/07_icone_manguito_rotador.webp'],
    [/lombar/i, 'assets/icones_musculos/02_costas_manguito_rotador/06_icone_lombar_eretor_espinha.webp'],
    [/costas/i, 'assets/icones_musculos/02_costas_manguito_rotador/04_icone_latissimo_do_dorso.webp'],
    [/lateral|tórax/i, 'assets/icones_musculos/03_abdomen_core/09_icone_obliquos.webp'],
    [/abd|core/i, 'assets/icones_musculos/03_abdomen_core/08_icone_reto_abdominal.webp'],
    [/braço posterior/i, 'assets/icones_musculos/04_bracos_antebracos/11_icone_triceps.webp'],
    [/braço/i, 'assets/icones_musculos/04_bracos_antebracos/10_icone_biceps.webp'],
    [/antebraço/i, 'assets/icones_musculos/04_bracos_antebracos/12_icone_antebraco.webp'],
    [/glúteo|quadril/i, 'assets/icones_musculos/05_gluteos_coxas_pernas/13_icone_gluteo_maximo.webp'],
    [/coxa posterior|posterolateral/i, 'assets/icones_musculos/05_gluteos_coxas_pernas/15_icone_isquiotibiais.webp'],
    [/coxa medial/i, 'assets/icones_musculos/05_gluteos_coxas_pernas/16_icone_adutores_da_coxa.webp'],
    [/coxa/i, 'assets/icones_musculos/05_gluteos_coxas_pernas/14_icone_quadriceps.webp'],
    [/panturrilha/i, 'assets/icones_musculos/05_gluteos_coxas_pernas/17_icone_gastrocnemio.webp'],
    [/perna/i, 'assets/icones_musculos/05_gluteos_coxas_pernas/18_icone_tibial_anterior.webp']
  ];

  static getRegionalIconPath(muscle) {
    const region = String((muscle && muscle.r) || '');
    const rule = this.REGIONAL_ICON_RULES.find(([re]) => re.test(region));
    return rule ? rule[1] : null;
  }

  /** Foto própria do músculo; se não houver, ícone regional; nunca desenho por código */
  static getMuscleImage(muscle) {
    return this.getMuscleIconPath(muscle.id) || this.getRegionalIconPath(muscle);
  }

  static getStatusIconSvg(key) {
    switch (key) {
      case 'ok':
        return '<svg class="fi ms-i" width="18" height="18" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="m421-389-98-98q-9-9-22-9t-23 10q-9 9-9 22t9 22l122 123q9 9 21 9t21-9l239-239q10-10 10-23t-10-23q-10-9-23.5-8.5T635-603L421-389Zm59 309q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-156t86-127Q252-817 325-848.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 82-31.5 155T763-197.5q-54 54.5-127 86T480-80Z"/></svg>';
      case 'warn':
        return '<svg class="fi ms-i" width="18" height="18" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M513-492v-171q0-13-8.5-21.5T483-693q-13 0-21.5 8.5T453-663v183q0 6 2 11t6 10l144 149q9 10 22.5 9.5T650-310q9-9 9-22t-9-22L513-492ZM480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-82 31.5-155t86-127.5Q252-817 325-848.5T480-880q82 0 155 31.5t127.5 86Q817-708 848.5-635T880-480q0 82-31.5 155t-86 127.5Q708-143 635-111.5T480-80Z"/></svg>';
      case 'bad':
        return '<svg class="fi ms-i" width="18" height="18" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M484-80q-84 0-157.5-32t-128-86.5Q144-253 112-326.5T80-484q0-132 77.5-238T361-868q17-5 31 5t12 27q-7 88 23.5 169.5T521-522q63 63 145 94t170 24q17-2 26.5 13t4.5 32q-40 125-145.5 202T484-80Z"/></svg>';
      default:
        return '<svg class="fi ms-i" width="18" height="18" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M310-453h340q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H310q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5ZM480.27-80q-82.74 0-155.5-31.5Q252-143 197.5-197.5t-86-127.34Q80-397.68 80-480.5t31.5-155.66Q143-709 197.5-763t127.34-85.5Q397.68-880 480.5-880t155.66 31.5Q709-817 763-763t85.5 127Q880-563 880-480.27q0 82.74-31.5 155.5Q817-252 763-197.68q-54 54.31-127 86Q563-80 480.27-80Z"/></svg>';
    }
  }

  /**
   * Calcula a fadiga acumulada em cada músculo a partir do histórico de treinos
   */
  static computeFatigue(workouts = [], musclesById = {}, customRecoveryHours = {}) {
    const fatigue = {};

    for (const w of workouts) {
      const volume = {};
      const exList = w.exercises || w.ex || [];

      exList.forEach(e => {
        const setsCount = (e.sets || []).length;
        if (!setsCount) return;

        const pMuscle = e.primaryMuscleId || e.m;
        if (pMuscle) {
          volume[pMuscle] = (volume[pMuscle] || 0) + setsCount;
        }

        const secMuscles = e.secondaryMuscleIds || e.sec || [];
        secMuscles.forEach(x => {
          volume[x] = (volume[x] || 0) + setsCount * 0.5; // Sinérgicos recebem 50% de volume
        });
      });

      const wTime = Number(w.timestamp || w.t) || Date.now();

      for (const id in volume) {
        const muscle = musclesById[id];
        if (!muscle) continue;

        const baseHours = customRecoveryHours[id] || muscle.h || muscle.recoveryHours || 48;
        // Fator de escala volumétrica: entre 0.6x (baixo volume) e 1.4x (alto volume)
        const scaleFactor = Math.max(0.6, Math.min(1.4, 0.45 + 0.18 * volume[id]));
        const recoveryEnd = wTime + baseHours * 3600 * 1000 * scaleFactor;

        if (!fatigue[id] || recoveryEnd > fatigue[id].end) {
          fatigue[id] = {
            timestamp: wTime,
            end: recoveryEnd,
            volume: volume[id]
          };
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
      if ((fatigue && fatigue.timestamp > override.t) || (override.ate && now > override.ate)) {
        // Expirou
      } else {
        const remainingHours = override.ate ? Math.max(1, Math.ceil((override.ate - now) / 3600000)) : null;
        return {
          key: override.k,
          label: `${this.STATUS_LABELS[override.k] || override.k} (ajustado${remainingHours ? ', ' + remainingHours + ' h' : ''})`,
          percent: override.k === 'ok' ? 1.0 : override.k === 'warn' ? 0.75 : 0.25,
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
    const progress = totalDuration > 0 ? 1 - left / totalDuration : 1;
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
