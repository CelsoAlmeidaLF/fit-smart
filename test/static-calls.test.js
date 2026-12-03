import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Trava de regressão: toda chamada `Classe.metodo(` ou `this._servico.metodo(` escrita nos
 * controllers precisa existir de fato. Pegou FormatUtils.uid e WebAudioAdapter.playPinSuccess,
 * que só quebravam quando o usuário clicava ("is not a function").
 */
const root = new URL('../', import.meta.url);
const imp = async p => import(new URL(p, root));

test('controllers só chamam métodos que existem', async () => {
  const statics = {
    FormatUtils: (await imp('src/domain/utils/FormatUtils.js')).FormatUtils,
    BiometricsAdapter: (await imp('src/infrastructure/security/BiometricsAdapter.js')).BiometricsAdapter,
    PinPad: (await imp('src/ui/components/PinPad.js')).PinPad,
    WebAudioAdapter: (await imp('src/infrastructure/audio/WebAudioAdapter.js')).WebAudioAdapter,
    SecurityRecoveryService: (await imp('src/infrastructure/security/SecurityRecoveryService.js')).SecurityRecoveryService,
    BmrTdeeCalculatorModel: (await imp('src/domain/models/BmrTdeeCalculatorModel.js')).BmrTdeeCalculatorModel,
    HydrationModel: (await imp('src/domain/models/HydrationModel.js')).HydrationModel,
    MuscleFigureRenderer: (await imp('src/ui/components/MuscleFigureRenderer.js')).MuscleFigureRenderer,
    WorkoutSessionModel: (await imp('src/domain/models/WorkoutSessionModel.js')).WorkoutSessionModel,
    WeightModel: (await imp('src/domain/models/WeightModel.js')).WeightModel,
    MilestoneModel: (await imp('src/domain/models/MilestoneModel.js')).MilestoneModel,
    SettingsModel: (await imp('src/domain/models/SettingsModel.js')).SettingsModel,
    OnboardingModel: (await imp('src/domain/models/OnboardingModel.js')).OnboardingModel,
    DiaryShortcutsModel: (await imp('src/domain/models/DiaryShortcutsModel.js')).DiaryShortcutsModel,
    CadastroListModel: (await imp('src/domain/models/CadastroListModel.js')).CadastroListModel,
    FoodEntryModel: (await imp('src/domain/models/FoodEntryModel.js')).FoodEntryModel
  };
  const AppController = (await imp('src/ui/controllers/AppController.js')).AppController;
  const Onb = (await imp('src/ui/controllers/OnboardingController.js')).OnboardingController;
  const Cad = (await imp('src/ui/controllers/CadastrosController.js')).CadastrosController;
  const Reg = (await imp('src/ui/controllers/RegistroSheets.js')).RegistroSheets;
  const inst = {
    'this._workout': (await imp('src/application/services/WorkoutDietService.js')).WorkoutDietService,
    'this._health': (await imp('src/application/services/HealthProfileService.js')).HealthProfileService,
    'this._storage': (await imp('src/infrastructure/storage/LocalStorageFitSmartAdapter.js')).LocalStorageFitSmartAdapter,
    'this._tx': (await imp('src/application/services/StateTransactionService.js')).StateTransactionService,
    'this._sheet': (await imp('src/ui/components/BottomSheet.js')).BottomSheet,
    'this._toast': (await imp('src/ui/components/Toast.js')).Toast,
    'this._app': AppController
  };
  const faltando = [];
  for (const [file, self] of [['src/ui/controllers/AppController.js', AppController], ['src/ui/controllers/OnboardingController.js', Onb], ['src/ui/controllers/CadastrosController.js', Cad], ['src/ui/controllers/RegistroSheets.js', Reg]]) {
    const src = fs.readFileSync(new URL(file, root), 'utf8');
    for (const [name, cls] of Object.entries(statics)) {
      for (const m of src.matchAll(new RegExp(`\\b${name}\\.([A-Za-z_]\\w*)\\s*\\(`, 'g'))) {
        if (typeof cls[m[1]] !== 'function') faltando.push(`${file}: ${name}.${m[1]}`);
      }
    }
    for (const [name, cls] of Object.entries(inst)) {
      for (const m of src.matchAll(new RegExp(`${name.replace('.', '\\.')}\\.([A-Za-z_]\\w*)\\s*\\(`, 'g'))) {
        if (typeof cls.prototype[m[1]] !== 'function') faltando.push(`${file}: ${name}.${m[1]}`);
      }
    }
    for (const m of src.matchAll(/this\.([A-Za-z]\w*)\s*\(/g)) {
      if (typeof self.prototype[m[1]] !== 'function') faltando.push(`${file}: this.${m[1]}`);
    }
  }
  assert.deepEqual([...new Set(faltando)], []);
});
