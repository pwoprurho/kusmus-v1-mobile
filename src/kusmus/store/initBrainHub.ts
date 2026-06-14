import {runInAction} from 'mobx';
import {modelStore} from '../../store';
import {brainHubStore} from './BrainHubStore';
import {ELITE_7_MODELS} from '../models/elite7Models';
import {DISPATCHER_MODEL} from '../models/dispatcherModel';

import {Platform} from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';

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

/**
 * Injects KUSMUS models into PocketPal's global ModelStore
 * so that they can be downloaded and managed by the native DownloadManager.
 */
export async function initializeBrainHubWithPocketPal() {
  // Pre-download / Asset copying checks for resident and preset models
  await copyAssetIfAvailable(
    'qwen2.5-0.5b-instruct-q8_0.gguf',
    'Qwen/Qwen2.5-0.5B-Instruct-GGUF',
    DISPATCHER_MODEL.id,
  );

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
