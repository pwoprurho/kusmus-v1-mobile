/**
 * KUSMUS V1.0 — BrainHub Store
 * Manages the Elite 7 model registry, storage budget enforcement,
 * and model hot-swapping.
 */
import {makeAutoObservable, runInAction, computed} from 'mobx';
import {makePersistable} from 'mobx-persist-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as RNFS from '@dr.pogodin/react-native-fs';

import {ELITE_7_MODELS, KusmusModel, ELITE_7_IDS} from '../models/elite7Models';
import {
  DISPATCHER_MODEL,
  STORAGE_BUDGET,
  ELITE_BUDGET_BYTES,
} from '../models/dispatcherModel';
import {Model} from '../../utils/types';
import {getStorageSnapshot, StorageSnapshot} from '../utils/storageCalculator';

let _modelStore: any = null;
function getModelStore() {
  if (!_modelStore) {
    _modelStore = require('../../store').modelStore;
  }
  return _modelStore;
}

// ─── Types ───────────────────────────────────────────────

export type BrainStatus = 'idle' | 'loading' | 'active' | 'error';
export type ModelSlotStatus =
  | 'available'
  | 'downloading'
  | 'loading'
  | 'ready'
  | 'active'
  | 'error';

export interface ModelSlot {
  model: KusmusModel;
  status: ModelSlotStatus;
  downloadProgress: number;
  errorMessage?: string;
}

export interface StorageBudget {
  totalCeiling: number;
  used: number;
  available: number;
  dispatcherSize: number;
  eliteModelsSize: number;
  percentUsed: number;
}

// ─── Store ───────────────────────────────────────────────

class BrainHubStore {
  // Dispatcher state
  isDispatcherLoaded: boolean = false;
  dispatcherStatus: BrainStatus = 'idle';

  // Active Elite model
  activeEliteRole: string | null = null;
  activeEliteStatus: BrainStatus = 'idle';

  // RAG Configuration (Local-Only)
  ragProviderType: 'local' = 'local';

  // Model download states (persisted)
  downloadedModelIds: string[] = [];

  // Storage tracking
  totalStorageUsed: number = 0;

  // Hive opt-in (persisted)
  hiveOptIn: boolean = false;

  // KUSMUS Storage Ceiling in GB (persisted)
  storageCeilingGB: number = 10;

  // Live storage snapshot
  storageSnapshot: StorageSnapshot | null = null;

  constructor() {
    makeAutoObservable(this, {
      modelSlots: computed,
      storageBudget: computed,
      activeEliteModel: computed,
      downloadedEliteModels: computed,
    });

    makePersistable(this, {
      name: 'KusmusBrainHubStore',
      properties: [
        'downloadedModelIds', 
        'activeEliteRole', 
        'hiveOptIn', 
        'storageCeilingGB',
        'ragProviderType',
      ],
      storage: AsyncStorage,
    });
  }

  // ─── Computed Properties ─────────────────────────────

  /** Get the currently active Elite model definition */
  get activeEliteModel(): KusmusModel | null {
    if (!this.activeEliteRole) return null;
    const chosenModel = ELITE_7_MODELS.find(
      m => m.kusmusMeta.kusmusRole === this.activeEliteRole,
    );
    if (!chosenModel) return null;

    const modelStore = getModelStore();
    const storeModel = modelStore.models.find((m: any) => m.id === chosenModel.id);
    const isDownloaded = storeModel
      ? storeModel.isDownloaded
      : this.downloadedModelIds.includes(chosenModel.id);

    if (!isDownloaded) {
      console.log(`[BrainHub] Specialist model for role ${this.activeEliteRole} is not downloaded.`);
      const gemma4 = ELITE_7_MODELS.find(m => m.id.includes('Gemma-4-E2B'));
      return gemma4 || null;
    }

    return chosenModel;
  }

  /** Get all downloaded Elite models */
  get downloadedEliteModels(): KusmusModel[] {
    const modelStore = getModelStore();
    return ELITE_7_MODELS.filter(m => {
      const storeModel = modelStore.models.find((sm: any) => sm.id === m.id);
      return (storeModel && storeModel.isDownloaded) || this.downloadedModelIds.includes(m.id);
    });
  }

  /** Build the UI model slot list with current statuses */
  get modelSlots(): ModelSlot[] {
    const modelStore = getModelStore(); // Lazy import to avoid circular dep issues

    // Unified Brain architecture: only show selectable Sovereign Brains
    const allModels = ELITE_7_MODELS;
    return allModels.map(model => {
      // Find the model in PocketPal's modelStore to check true native state
      let storeModel = modelStore.models.find((m: any) => m.id === model.id);
      
      // Fallback: If not found by exact ID, look for a manually imported local model with the exact same filename
      if (!storeModel && model.filename) {
        storeModel = modelStore.models.find(
          (m: any) => m.filename === model.filename && (m.isLocal || m.origin === 'local')
        );
      }

      const isDownloading = modelStore.isDownloading(model.id);
      const nativeProgress = isDownloading
        ? modelStore.getDownloadProgress(model.id)
        : 0;

      const isDownloaded = storeModel
        ? storeModel.isDownloaded
        : this.downloadedModelIds.includes(model.id);

      const isActive = model.kusmusMeta.kusmusRole === this.activeEliteRole;

      let status: ModelSlotStatus = 'available';
      if (isActive && this.activeEliteStatus === 'active') {
        status = 'active';
      } else if (isActive && this.activeEliteStatus === 'loading') {
        status = 'loading';
      } else if (isDownloading) {
        status = 'downloading';
      } else if (isDownloaded) {
        status = 'ready';
      }

      const mergedModel = storeModel ? {
        ...storeModel,
        kusmusMeta: model.kusmusMeta, // keep the elite meta
        name: model.name, // keep the UI name
      } : {
        ...model,
        size: model.size,
      };

      return {
        model: mergedModel,
        status,
        downloadProgress: nativeProgress || 0,
      };
    });
  }

  /** Calculate current storage budget */
  get storageBudget(): StorageBudget {
    const eliteModelsSize = this.storageSnapshot
      ? this.storageSnapshot.modelsUsedBytes
      : this.downloadedEliteModels.reduce((sum, m) => sum + m.size, 0);
    const used = eliteModelsSize;
    const ceilingBytes = this.storageCeilingGB * 1024 * 1024 * 1024;
    const available = this.storageSnapshot
      ? this.storageSnapshot.deviceFreeBytes
      : Math.max(0, ceilingBytes - used - STORAGE_BUDGET.APP_RESERVED_BYTES);

    return {
      totalCeiling: ceilingBytes,
      used,
      available: Math.max(0, available),
      dispatcherSize: 0,
      eliteModelsSize,
      percentUsed: this.storageSnapshot
        ? Math.min(100, (used / ceilingBytes) * 100)
        : (used / ceilingBytes) * 100,
    };
  }

  // ─── Actions ─────────────────────────────────────────

  /**
   * Check if a model can be downloaded within the 5GB budget.
   * Triggers "Storage Sniper" if budget is exceeded.
   */
  async canDownloadModel(model: KusmusModel): Promise<boolean> {
    if (model.size <= this.storageBudget.available) return true;
    
    // Budget exceeded -> Activate Storage Sniper
    return await this.runStorageSniper(model.size);
  }

  /**
   * Storage Sniper: Automatically prunes the least relevant models to make space.
   */
  async runStorageSniper(requiredBytes: number): Promise<boolean> {
    console.log(`[StorageSniper] Targeting unused models to free ${requiredBytes} bytes...`);
    
    // Sort downloaded models by 'least relevant' (e.g., not active, maybe by last used date if we had it)
    const candidates = this.downloadedEliteModels
      .filter(m => m.kusmusMeta.kusmusRole !== this.activeEliteRole)
      .sort((a, b) => a.size - b.size); // Start with smaller ones? Or larger?

    let freed = 0;
    const deletedNames: string[] = [];
    for (const candidate of candidates) {
      if (freed >= requiredBytes) break;
      
      console.log(`[StorageSniper] Deleting ${candidate.id}...`);
      const modelStore = getModelStore();
      await modelStore.deleteModel(candidate.id);
      this.markModelDeleted(candidate.id);
      
      freed += candidate.size;
      deletedNames.push(candidate.name);
    }

    if (deletedNames.length > 0) {
      const {Alert} = require('react-native');
      const formatBytes = (bytes: number) => {
        if (bytes <= 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
      };
      Alert.alert(
        "🎯 Storage Sniper Active",
        `Safely pruned ${deletedNames.join(', ')} to free up ${formatBytes(freed)} for your download.`,
        [{ text: "OK" }]
      );
    }

    return this.storageBudget.available >= requiredBytes;
  }

  // Cloud providers removed — KUSMUS is local-only.
  // RAG embeddings always use on-device MiniLM-L6-v2.

  /**
   * Mark a model as downloaded (called after download completes).
   */
  markModelDownloaded(modelId: string) {
    runInAction(() => {
      if (!this.downloadedModelIds.includes(modelId)) {
        this.downloadedModelIds.push(modelId);
      }
    });
  }

  /**
   * Mark a model as deleted.
   */
  markModelDeleted(modelId: string) {
    runInAction(() => {
      this.downloadedModelIds = this.downloadedModelIds.filter(
        id => id !== modelId,
      );
      // If we deleted the active model, clear active state
      const model = ELITE_7_MODELS.find(m => m.id === modelId);
      if (model && model.kusmusMeta.kusmusRole === this.activeEliteRole) {
        this.activeEliteRole = null;
        this.activeEliteStatus = 'idle';
      }
    });
  }

  setActiveElite(role: string) {
    // Allow cloud model IDs (e.g. 'cloud_openai_gpt-4o') to bypass ELITE_7 lookup
    const isCloudModel = role.startsWith('cloud_');
    if (!isCloudModel) {
      const model = ELITE_7_MODELS.find(m => m.kusmusMeta.kusmusRole === role);
      if (!model) return;
      const modelStore = getModelStore();
      const storeModel = modelStore.models.find((sm: any) => sm.id === model.id);
      const isDownloaded =
        (storeModel && storeModel.isDownloaded) ||
        this.downloadedModelIds.includes(model.id);
      if (!isDownloaded) {
        console.warn(
          `[BrainHub] Cannot activate role ${role}: model ${model.id} is not downloaded.`,
        );
        return;
      }
    }

    runInAction(() => {
      this.activeEliteRole = role;
      this.activeEliteStatus = 'loading';
    });
  }

  /**
   * Mark the active Elite model as fully loaded.
   */
  setEliteActive() {
    runInAction(() => {
      this.activeEliteStatus = 'active';
    });
  }

  /**
   * Mark the active Elite model as errored.
   */
  setEliteError() {
    runInAction(() => {
      this.activeEliteStatus = 'error';
    });
  }

  /**
   * Release the active Elite model.
   */
  releaseElite() {
    runInAction(() => {
      this.activeEliteRole = null;
      this.activeEliteStatus = 'idle';
    });
  }

  /**
   * Set dispatcher load state.
   */
  setDispatcherStatus(status: BrainStatus) {
    runInAction(() => {
      this.dispatcherStatus = status;
      this.isDispatcherLoaded = status === 'active';
    });
  }

  /**
   * Toggle Hive opt-in.
   */
  toggleHiveOptIn() {
    runInAction(() => {
      this.hiveOptIn = !this.hiveOptIn;
    });
  }

  /**
   * Get total size of all downloaded models (in bytes).
   */
  getTotalDownloadedSize(): number {
    return this.downloadedEliteModels.reduce((sum, m) => sum + m.size, 0);
  }

  /**
   * Get human-readable storage string.
   */
  getStorageString(): string {
    const budget = this.storageBudget;
    const usedGB = (budget.used / (1024 * 1024 * 1024)).toFixed(1);
    const totalGB = (budget.totalCeiling / (1024 * 1024 * 1024)).toFixed(1);
    return `${usedGB} / ${totalGB} GB`;
  }

  setStorageCeilingGB(gb: number) {
    runInAction(() => {
      this.storageCeilingGB = gb;
    });
  }

  async refreshStorage() {
    try {
      const snapshot = await getStorageSnapshot();
      runInAction(() => {
        this.storageSnapshot = snapshot;
      });
    } catch (e) {
      console.warn('[BrainHubStore] Failed to refresh storage snapshot:', e);
    }
  }
}

export const brainHubStore = new BrainHubStore();
