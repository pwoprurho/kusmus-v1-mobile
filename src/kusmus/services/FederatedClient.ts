/**
 * KUSMUS V1.0 — Federated Client (GSP Protocol)
 * Orchestrates local training condition checks and weight exchange with the Hive.
 */
import axios from 'axios';
import {intelligenceStore} from '../store/IntelligenceStore';
import {kusmusStore} from '../store/KusmusStore';

export interface SyncResult {
  success: boolean;
  updatesApplied: boolean;
  version?: string;
  error?: string;
}

class FederatedClient {
  /**
   * Check if the device is ready for a Federated Learning session.
   * Requirements: Charging, WiFi, and Battery > 20%.
   */
  isReadyForSync(): boolean {
    return kusmusStore.canRunHive;
  }

  /**
   * Perform a GSP Weight Exchange sync with the rendezvous server.
   */
  async syncWeights(nodeId: string, localGradients: any): Promise<SyncResult> {
    if (!this.isReadyForSync()) {
      return {
        success: false,
        updatesApplied: false,
        error: 'Device conditions not met (Battery/WiFi/Charging)',
      };
    }

    try {
      // In a real implementation, localGradients would be a Tensor or LoRA weights
      // For V1.0, we transmit a secure metadata package
      const response = await axios.post(
        `${intelligenceStore.serverUrl}/api/hive/sync-weights`,
        {
          node_id: nodeId,
          payload: localGradients,
          timestamp: Date.now(),
        },
        {timeout: 15000},
      );

      if (response.data.status === 'success') {
        return {
          success: true,
          updatesApplied: response.data.updates_applied,
          version: response.data.global_model_version,
        };
      }

      return {
        success: false,
        updatesApplied: false,
        error: response.data.error || 'Server rejected sync',
      };
    } catch (e: any) {
      console.warn('[FederatedClient] Sync failed:', e);
      return {
        success: false,
        updatesApplied: false,
        error: e.message || 'Connection failed',
      };
    }
  }

  /**
   * Fetch active nodes in the swarm.
   */
  async discoverNodes(): Promise<any[]> {
    try {
      const response = await axios.get(
        `${intelligenceStore.serverUrl}/api/hive/nodes`,
        {timeout: 5000},
      );
      return response.data.nodes || [];
    } catch (e) {
      console.warn('[FederatedClient] Discovery failed:', e);
      return [];
    }
  }
}

export const federatedClient = new FederatedClient();
