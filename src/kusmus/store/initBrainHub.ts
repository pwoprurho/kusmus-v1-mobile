import {runInAction} from 'mobx';
import {modelStore} from '../../store';
import {brainHubStore} from './BrainHubStore';
import {ELITE_7_MODELS} from '../models/elite7Models';
import {DISPATCHER_MODEL} from '../models/dispatcherModel';

/**
 * Injects KUSMUS models into PocketPal's global ModelStore
 * so that they can be downloaded and managed by the native DownloadManager.
 */
export async function initializeBrainHubWithPocketPal() {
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
