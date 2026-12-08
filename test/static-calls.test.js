import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Trava de regressão: toda chamada `Classe.metodo(` ou `this._servico.metodo(` escrita nos
 * controllers precisa existir de fato.
 */
const root = new URL('../', import.meta.url);
const imp = async p => import(new URL(p, root));

test('controllers só chamam métodos que existem', async () => {
  const statics = {
    FormatUtils: (await imp('src/domain/utils/FormatUtils.js')).FormatUtils,
    BiometricsAdapter: (await imp('src/infrastructure/security/BiometricsAdapter.js')).BiometricsAdapter,
    PinGuardService: (await imp('src/application/services/PinGuardService.js')).PinGuardService,
    PinLockPolicy: (await imp('src/domain/models/PinLockPolicy.js')).PinLockPolicy,
    PinPad: (await imp('src/ui/components/PinPad.js')).PinPad,
    WebAudioAdapter: (await imp('src/infrastructure/audio/WebAudioAdapter.js')).WebAudioAdapter,
    ResilientAudioHaptics: (await imp('src/infrastructure/audio/ResilientTimerCore.js')).ResilientAudioHaptics,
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
    FoodEntryModel: (await imp('src/domain/models/FoodEntryModel.js')).FoodEntryModel,
    HtmlSanitizer: (await imp('src/domain/utils/HtmlSanitizer.js')).HtmlSanitizer,
    DesignSystemThemeCatalog: (await imp('src/domain/models/DesignSystemThemeCatalog.js')).DesignSystemThemeCatalog,
    ThemePickerRenderer: (await imp('src/ui/components/ThemePickerRenderer.js')).ThemePickerRenderer
  };
  const AppController = (await imp('src/ui/controllers/AppController.js')).AppController;
  const Dash = (await imp('src/ui/controllers/DashboardViewController.js')).DashboardViewController;
  const Weight = (await imp('src/ui/controllers/WeightViewController.js')).WeightViewController;
  const Workout = (await imp('src/ui/controllers/WorkoutViewController.js')).WorkoutViewController;
  const Settings = (await imp('src/ui/controllers/SettingsViewController.js')).SettingsViewController;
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
    'this._app': AppController,
    'this._dash': Dash,
    'this._weight': Weight,
    'this._workoutView': Workout,
    'this._settings': Settings
  };
  const controllers = [
    ['src/ui/controllers/AppController.js', AppController],
    ['src/ui/controllers/DashboardViewController.js', Dash],
    ['src/ui/controllers/WeightViewController.js', Weight],
    ['src/ui/controllers/WorkoutViewController.js', Workout],
    ['src/ui/controllers/SettingsViewController.js', Settings],
    ['src/ui/controllers/OnboardingController.js', Onb],
    ['src/ui/controllers/CadastrosController.js', Cad],
    ['src/ui/controllers/RegistroSheets.js', Reg]
  ];
  const faltando = [];
  for (const [file, self] of controllers) {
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
