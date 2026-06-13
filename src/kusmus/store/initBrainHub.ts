import {runInAction} from 'mobx';
import {modelStore} from '../../store';
import {brainHubStore} from './BrainHubStore';
import {ELITE_7_MODELS} from '../models/elite7Models';
import {DISPATCHER_MODEL} from '../models/dispatcherModel';

import {Platform} from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';

/**
 * Injects KUSMUS models into PocketPal's global ModelStore
 * so that they can be downloaded and managed by the native DownloadManager.
 */
export async function initializeBrainHubWithPocketPal() {
  // Pre-download / Asset copying check for resident Dispatcher model
  try {
    const targetDir = `${RNFS.DocumentDirectoryPath}/models/preset/Qwen/Qwen2.5-0.5B-Instruct-GGUF`;
    const targetPath = `${targetDir}/qwen2.5-0.5b-instruct-q8_0.gguf`;
    const fileExists = await RNFS.exists(targetPath);

    if (!fileExists) {
      await RNFS.mkdir(targetDir);
      if (Platform.OS === 'android') {
        const assetExists = await RNFS.existsAssets('qwen2.5-0.5b-instruct-q8_0.gguf');
        if (assetExists) {
          console.log('[BrainHub] Copying dispatcher from Android assets...');
          await RNFS.copyFileAssets('qwen2.5-0.5b-instruct-q8_0.gguf', targetPath);
          console.log('[BrainHub] Dispatcher copy complete.');
        }
      } else if (Platform.OS === 'ios') {
        const bundlePath = `${RNFS.MainBundlePath}/qwen2.5-0.5b-instruct-q8_0.gguf`;
        if (await RNFS.exists(bundlePath)) {
          console.log('[BrainHub] Copying dispatcher from iOS bundle...');
          await RNFS.copyFile(bundlePath, targetPath);
          console.log('[BrainHub] Dispatcher copy complete.');
        }
      }
      // Set the model as downloaded in the modelStore
      const dispatcherInStore = modelStore.models.find(m => m.id === DISPATCHER_MODEL.id);
      if (dispatcherInStore) {
        runInAction(() => {
          dispatcherInStore.isDownloaded = true;
        });
      }
    }
  } catch (err) {
    console.error('[BrainHub] Failed to copy pre-bundled dispatcher asset:', err);
  }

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
