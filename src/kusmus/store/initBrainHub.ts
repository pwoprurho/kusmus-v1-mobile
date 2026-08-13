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
      return;
    }

    if (Platform.OS === 'android') {
      // Check multiple possible external directory locations
      const possiblePaths = [
        `/storage/emulated/0/Download/${assetName}`,
        `${RNFS.ExternalStorageDirectoryPath}/Download/${assetName}`,
        `/sdcard/Download/${assetName}`
      ];

      for (const externalPath of possiblePaths) {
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

      if (copied) {
        const modelInStore = modelStore.models.find(m => m.id === modelId);
        if (modelInStore) {
          runInAction(() => {
            modelInStore.isDownloaded = true;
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
    'all-MiniLM-L6-v2.F16.gguf',
    'leliuga/all-MiniLM-L6-v2-GGUF',
    'leliuga/all-MiniLM-L6-v2-GGUF/all-MiniLM-L6-v2.F16.gguf',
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

  const gemmaModel = ELITE_7_MODELS.find(m => m.id.includes('gemma-2-2b'));
  if (gemmaModel) {
    await checkExternalDownloadFolder(
      'gemma-2-2b-it-Q3_K_M.gguf',
      gemmaModel,
    );
  }

  // Sync isDownloaded flag if files exist on storage path
  for (const model of [DISPATCHER_MODEL, ...ELITE_7_MODELS]) {
    const targetPath = await modelStore.getModelFullPath(model);
    if (await RNFS.exists(targetPath)) {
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
        });
      }
      
      // Also ensure it is registered in brainHubStore's persistent list
      if (model.id !== DISPATCHER_MODEL.id && !brainHubStore.downloadedModelIds.includes(model.id)) {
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

    // 4. Auto-initialize Dispatcher if downloaded
    const dispatcher = modelStore.models.find(
      m => m.id === DISPATCHER_MODEL.id,
    );
    if (dispatcher?.isDownloaded) {
      const {dispatcherService} = require('../services/DispatcherService');
      dispatcherService
        .initialize()
        .catch((e: any) =>
          console.error('[BrainHub] Dispatcher auto-init failed:', e),
        );
    }
  });
}
