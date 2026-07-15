/**
 * KUSMUS V1.0 — Hive Store
 * Manages the Federated Hive (GSP Protocol) state.
 *
 * ⚠️ SIMULATION: All federated learning logic in V1.0 is simulated.
 * No real gradient/weight exchange occurs. The sync flow is a UI
 * demonstration of the intended architecture.
 */
import {makeAutoObservable, runInAction} from 'mobx';
import {makePersistable} from 'mobx-persist-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Types ───────────────────────────────────────────────

export interface HiveNode {
  id: string;
  name: string;
  status: 'online' | 'offline' | 'syncing';
  lastSeen: number;
  contribution: number; // in TFLOPS or tokens
}

export type SyncStatus =
  | 'idle'
  | 'discovering'
  | 'negotiating'
  | 'syncing'
  | 'completed';

// ─── Store ───────────────────────────────────────────────

class HiveStore {
  discoveredNodes: HiveNode[] = [];
  syncStatus: SyncStatus = 'idle';
  syncProgress: number = 0; // 0-100
  totalHivePower: number = 12.4; // TFLOPS
  hiveToggle: boolean = false; // Opt-out by default

  constructor() {
    makeAutoObservable(this);

    makePersistable(this, {
      name: 'KusmusHiveStore',
      properties: ['discoveredNodes', 'hiveToggle'],
      storage: AsyncStorage,
    });
  }

  setHiveToggle(value: boolean) {
    this.hiveToggle = value;
  }

  // ─── Actions ─────────────────────────────────────────

  /**
   * Discover nearby sovereign nodes via the Rendezvous server.
   */
  async discoverNodes() {
    if (this.syncStatus !== 'idle') return;

    runInAction(() => {
      this.syncStatus = 'discovering';
    });

    try {
      const {federatedClient} = require('../services/FederatedClient');
      const nodes = await federatedClient.discoverNodes();
      runInAction(() => {
        this.discoveredNodes = nodes;
        this.syncStatus = 'idle';
      });
    } catch (e) {
      console.warn('[HiveStore] Discovery failed:', e);
      runInAction(() => {
        this.syncStatus = 'idle';
      });
    }
  }

  /**
   * Start a GSP Weight Exchange sync.
   */
  async startSync() {
    if (this.syncStatus !== 'idle') return;

    const {federatedClient} = require('../services/FederatedClient');
    if (!federatedClient.isReadyForSync()) {
      console.warn('[HiveStore] Sync aborted: Conditions not met');
      return;
    }

    runInAction(() => {
      this.syncStatus = 'negotiating';
      this.syncProgress = 0;
    });

    try {
      // Step 1: Negotiation
      await new Promise(resolve => setTimeout(resolve, 1000));

      runInAction(() => {
        this.syncStatus = 'syncing';
      });

      // SIMULATION STUB — V1.0
      // In production, localGradients would be a Tensor or LoRA weight delta.
      // For V1.0, we send a placeholder metadata package to validate the API contract.
      const localGradients = {delta: 'sim_weights_v1.0', simulated: true};
      const result = await federatedClient.syncWeights(
        'local-node-primary',
        localGradients,
      );

      if (result.success) {
        // Smooth progress bar for UI feel
        for (let i = 0; i <= 100; i += 10) {
          runInAction(() => {
            this.syncProgress = i;
          });
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        runInAction(() => {
          this.syncStatus = 'completed';
        });
      } else {
        runInAction(() => {
          this.syncStatus = 'idle';
        });
      }
    } catch (e) {
      runInAction(() => {
        this.syncStatus = 'idle';
      });
    } finally {
      setTimeout(() => {
        runInAction(() => {
          this.syncStatus = 'idle';
        });
      }, 3000);
    }
  }
}

export const hiveStore = new HiveStore();
