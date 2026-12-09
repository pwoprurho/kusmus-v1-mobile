import {runInAction} from 'mobx';
import {modelStore} from '../../store';
import {brainHubStore} from './BrainHubStore';
import {ELITE_7_MODELS, KusmusModel} from '../models/elite7Models';
import {DISPATCHER_MODEL} from '../models/dispatcherModel';

import {Platform} from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';

/**
 * Scans the shared Android Download folder for pre-pushed models and copies them into the secure sandbox.
 */
async function checkExternalDownloadFolder(
  assetName: string,
  model: KusmusModel,
) {
  try {
    const targetPath = await modelStore.getModelFullPath(model);
    const targetDir = targetPath.substring(0, targetPath.lastIndexOf('/'));
    
    // If the file is already in our app's directory, we are good
    if (await RNFS.exists(targetPath)) {
      let storeModel = modelStore.models.find(m => m.id === model.id);
      if (!storeModel) {
        runInAction(() => {
          modelStore.models.push(model);
        });
        storeModel = modelStore.models.find(m => m.id === model.id);
      }
      if (storeModel) {
        runInAction(() => {
          storeModel.isDownloaded = true;
          storeModel.progress = 1;
          storeModel.fullPath = targetPath;
        });
      }
      return;
    }

    if (Platform.OS === 'android') {
      // Check multiple possible external directory locations
      const possiblePaths = [
        `/storage/emulated/0/Download/${assetName}`,
        `${RNFS.ExternalStorageDirectoryPath}/Download/${assetName}`,
        `${RNFS.DownloadDirectoryPath}/${assetName}`,
        `${RNFS.DownloadDirectoryPath}/KusmusModels/${assetName}`,
        `/sdcard/Download/${assetName}`,
      ];

      for (const externalPath of possiblePaths) {
        if (!externalPath) continue;
        if (await RNFS.exists(externalPath)) {
          console.log(`[BrainHub] Found pre-pushed model at ${externalPath}. Importing...`);
          await RNFS.mkdir(targetDir);
          await RNFS.copyFile(externalPath, targetPath);
          console.log(`[BrainHub] Import of ${assetName} complete.`);
          
          let storeModel = modelStore.models.find(m => m.id === model.id);
          if (!storeModel) {
            runInAction(() => {
              modelStore.models.push(model);
            });
            storeModel = modelStore.models.find(m => m.id === model.id);
          }
          if (storeModel) {
            runInAction(() => {
              storeModel.isDownloaded = true;
              storeModel.progress = 1;
              storeModel.fullPath = targetPath;
            });
          }
          break;
        }
      }
    }
  } catch (err) {
    console.error(`[BrainHub] Failed to import external model ${assetName}:`, err);
  }
}

/**
 * Helper to copy pre-bundled model assets from android assets or iOS main bundle to documents directory.
 */
async function copyAssetIfAvailable(
  assetName: string,
  targetSubDir: string,
  modelId: string,
) {
  try {
    const targetDir = `${RNFS.DocumentDirectoryPath}/models/preset/${targetSubDir}`;
    const targetPath = `${targetDir}/${assetName}`;
    const fileExists = await RNFS.exists(targetPath);

    if (!fileExists) {
      await RNFS.mkdir(targetDir);
      let copied = false;
      if (Platform.OS === 'android') {
        const assetExists = await RNFS.existsAssets(assetName);
        if (assetExists) {
          console.log(`[BrainHub] Copying ${assetName} from Android assets...`);
          await RNFS.copyFileAssets(assetName, targetPath);
          console.log(`[BrainHub] ${assetName} copy complete.`);
          copied = true;
        }
      } else if (Platform.OS === 'ios') {
        const bundlePath = `${RNFS.MainBundlePath}/${assetName}`;
        if (await RNFS.exists(bundlePath)) {
          console.log(`[BrainHub] Copying ${assetName} from iOS bundle...`);
          await RNFS.copyFile(bundlePath, targetPath);
          console.log(`[BrainHub] ${assetName} copy complete.`);
          copied = true;
        }
      }

      // If the model is not bundled in the APK, allow users to place it in
      // Android's Download folder and import it into the app-private model directory.
      if (!copied && Platform.OS === 'android') {
        const externalPaths = [
          `/storage/emulated/0/Download/${assetName}`,
          `${RNFS.ExternalStorageDirectoryPath}/Download/${assetName}`,
          `${RNFS.DownloadDirectoryPath}/${assetName}`,
          `${RNFS.DownloadDirectoryPath}/KusmusModels/${assetName}`,
          `/sdcard/Download/${assetName}`,
        ];
        for (const externalPath of externalPaths) {
          if (!externalPath || !(await RNFS.exists(externalPath))) continue;
          console.log(`[BrainHub] Importing optional asset ${assetName} from ${externalPath}...`);
          await RNFS.copyFile(externalPath, targetPath);
          copied = true;
          break;
        }
      }

      if (copied) {
        const modelInStore = modelStore.models.find(m => m.id === modelId);
        if (modelInStore) {
          runInAction(() => {
            modelInStore.isDownloaded = true;
            modelInStore.fullPath = targetPath;
          });
        }
      }
    }
  } catch (err) {
    console.error(`[BrainHub] Failed to copy pre-bundled asset ${assetName}:`, err);
  }
}

export async function initializeBrainHubWithPocketPal() {
  const {kusmusStore} = require('./KusmusStore');
  const {setDispatcherModel} = require('../models/dispatcherModel');
  setDispatcherModel(kusmusStore.selectedDispatcherModelType || 'gemma');

  if (kusmusStore.selectedDispatcherModelType === 'qwen') {
    await copyAssetIfAvailable(
      'qwen2.5-0.5b-instruct-q8_0.gguf',
      'Qwen/Qwen2.5-0.5B-Instruct-GGUF',
      DISPATCHER_MODEL.id,
    );
  }

  await copyAssetIfAvailable(
    'SmolVLM-500M-Instruct-Q8_0.gguf',
    'ggml-org/SmolVLM-500M-Instruct-GGUF',
    'ggml-org/SmolVLM-500M-Instruct-GGUF/SmolVLM-500M-Instruct-Q8_0.gguf',
  );

  await copyAssetIfAvailable(
    'mmproj-SmolVLM-500M-Instruct-Q8_0.gguf',
    'ggml-org/SmolVLM-500M-Instruct-GGUF',
    'ggml-org/SmolVLM-500M-Instruct-GGUF/mmproj-SmolVLM-500M-Instruct-Q8_0.gguf',
  );

  await copyAssetIfAvailable(
    'ggml-tiny.bin',
    'ggerganov/whisper.cpp',
    'ggerganov/whisper.cpp/ggml-tiny.bin',
  );

  await copyAssetIfAvailable(
    'all-MiniLM-L6-v2.Q8_0.gguf',
    'leliuga/all-MiniLM-L6-v2-GGUF',
    'leliuga/all-MiniLM-L6-v2-GGUF/all-MiniLM-L6-v2.Q8_0.gguf',
  );

  runInAction(() => {
    // 1. Inject Dispatcher
    const dispatcherExists = modelStore.models.find(
      m => m.id === DISPATCHER_MODEL.id,
    );
    if (!dispatcherExists) {
      modelStore.models.push(DISPATCHER_MODEL);
    }

    // 2. Inject Elite 7
    for (const elite of ELITE_7_MODELS) {
      const exists = modelStore.models.find(m => m.id === elite.id);
      if (!exists) {
        modelStore.models.push(elite);
      }
    }
  });

  // Scan external storage for models pushed via ADB to import them automatically
  if (kusmusStore.selectedDispatcherModelType === 'qwen') {
    await checkExternalDownloadFolder(
      'qwen2.5-0.5b-instruct-q8_0.gguf',
      DISPATCHER_MODEL,
    );
  } else {
    await checkExternalDownloadFolder(
      'google_gemma-3-1b-it-Q4_K_M.gguf',
      DISPATCHER_MODEL,
    );
  }

  // Scan for all Elite 7 models in external download directory
  for (const elite of ELITE_7_MODELS) {
    if (elite.filename) {
      await checkExternalDownloadFolder(elite.filename, elite);
    }
  }

  // Check common alternative quantization filenames
  const gemmaModel = ELITE_7_MODELS.find(m => m.id.includes('gemma-2-2b'));
  if (gemmaModel) {
    await checkExternalDownloadFolder('gemma-2-2b-it-Q3_K_M.gguf', gemmaModel);
  }

  const qwenCoderModel = ELITE_7_MODELS.find(m => m.id.includes('Qwen2.5-Coder'));
  if (qwenCoderModel) {
    await checkExternalDownloadFolder(
      'qwen2.5-coder-1.5b-instruct-q8_0.gguf',
      qwenCoderModel,
    );
  }

  // Check MiniLM embedding model in external download directory
  const {ALL_MINILM_L6_V2_EMBEDDING} = require('../models/embeddingModel');
  if (ALL_MINILM_L6_V2_EMBEDDING) {
    await checkExternalDownloadFolder('all-MiniLM-L6-v2.Q8_0.gguf', ALL_MINILM_L6_V2_EMBEDDING);
    await checkExternalDownloadFolder('all-MiniLM-L6-v2.F16.gguf', ALL_MINILM_L6_V2_EMBEDDING);
  }

  // Check Gemma 4 2B mmproj projection file in external download directory
  const gemma4Model = ELITE_7_MODELS.find(m => m.id.includes('Gemma-4-E2B'));
  if (gemma4Model && gemma4Model.defaultProjectionModel) {
    const projFilename = 'mmproj-Gemma-4-E2B-Uncensored-HauhauCS-Aggressive-f16.gguf';
    try {
      const projDir = `${RNFS.DocumentDirectoryPath}/models/preset/HauhauCS/Gemma-4-E2B-Uncensored-HauhauCS-Aggressive`;
      const projTarget = `${projDir}/${projFilename}`;
      if (!(await RNFS.exists(projTarget)) && Platform.OS === 'android') {
        const possiblePaths = [
          `/storage/emulated/0/Download/${projFilename}`,
          `${RNFS.ExternalStorageDirectoryPath}/Download/${projFilename}`,
          `/sdcard/Download/${projFilename}`,
        ];
        for (const p of possiblePaths) {
          if (p && (await RNFS.exists(p))) {
            await RNFS.mkdir(projDir);
            await RNFS.copyFile(p, projTarget);
            console.log(`[BrainHub] Imported Gemma 4 mmproj projection model from ${p}`);
            break;
          }
        }
      }
    } catch (e) {
      console.warn('[BrainHub] Failed to import Gemma 4 mmproj:', e);
    }
  }

  // Sync isDownloaded flag if files exist on storage path or are tracked in brainHubStore
  for (const model of [DISPATCHER_MODEL, ...ELITE_7_MODELS]) {
    let fileFound = false;
    let targetPath = '';
    try {
      targetPath = await modelStore.getModelFullPath(model);
      fileFound = await RNFS.exists(targetPath);
    } catch {}

    const isTracked = brainHubStore.downloadedModelIds.includes(model.id);

    if (fileFound || isTracked) {
      let storeModel = modelStore.models.find(m => m.id === model.id);
      if (!storeModel) {
        // Force inject if it's missing in store
        runInAction(() => {
          modelStore.models.push(model);
        });
        storeModel = modelStore.models.find(m => m.id === model.id);
      }
      if (storeModel) {
        runInAction(() => {
          storeModel.isDownloaded = true;
          storeModel.progress = 1;
          if (fileFound && targetPath) {
            storeModel.fullPath = targetPath;
          }
        });
      }

      // Also ensure it is registered in brainHubStore's persistent list
      if (
        model.id !== DISPATCHER_MODEL.id &&
        !brainHubStore.downloadedModelIds.includes(model.id)
      ) {
        runInAction(() => {
          brainHubStore.downloadedModelIds.push(model.id);
        });
      }
    }
  }

  // 3. Sync brainHubStore downloaded state with truth from modelStore
  runInAction(() => {
    const downloadedIds = modelStore.models
      .filter(m => m.isDownloaded && ELITE_7_MODELS.some(e => e.id === m.id))
      .map(m => m.id);

    // Update the local tracker
    for (const id of downloadedIds) {
      if (!brainHubStore.downloadedModelIds.includes(id)) {
        brainHubStore.downloadedModelIds.push(id);
      }
    }

    // 4. Unified Brain: auto-activate Gemma 4 2B if available and no active model is set
    const {isUnifiedBrainMode, getUnifiedBrainModel} = require('../services/unifiedBrain');
    const gemma4 = getUnifiedBrainModel();
    if (gemma4?.isDownloaded) {
      const currentActive = modelStore.models.find(m => m.id === modelStore.activeModelId);
      if (!currentActive || !currentActive.isDownloaded) {
        console.log('[BrainHub] Auto-activating Unified Brain: Gemma 4 2B');
        modelStore.setActiveModel(gemma4.id);
        brainHubStore.setActiveElite('graphics');
      }
    }

    // 5. Legacy dispatcher only when NOT running the Unified Brain (saves ~0.5–0.9 GB RAM)
    const dispatcher = modelStore.models.find(
      m => m.id === DISPATCHER_MODEL.id,
    );
    if (dispatcher?.isDownloaded && !isUnifiedBrainMode()) {
      const {dispatcherService} = require('../services/DispatcherService');
      dispatcherService
        .initialize()
        .catch((e: any) =>
          console.error('[BrainHub] Dispatcher auto-init failed:', e),
        );
    }
    
    // 6. Pre-warm Embedding Model in background (Phase 2 optimization)
    const {ragService} = require('../services/RagService');
    ragService.getEmbeddingContext().catch((e: any) => 
      console.warn('[BrainHub] Embedding pre-warm failed:', e)
    );
  });
}
