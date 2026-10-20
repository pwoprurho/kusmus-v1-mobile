/**
 * KUSMUS V1.0 — System Health Service
 * Periodically polls system metrics (Battery, RAM, Storage) and updates the KusmusStore.
 */
import DeviceInfo from 'react-native-device-info';
import {kusmusStore} from '../store/KusmusStore';

class SystemHealthService {
  private intervalId: NodeJS.Timeout | null = null;
  private isPolling = false;

  /**
   * Start the periodic health polling (every 30 seconds).
   */
  start(intervalMs: number = 30000) {
    if (this.intervalId) return;

    this.pollMetrics(); // Run immediately on start
    this.intervalId = setInterval(() => this.pollMetrics(), intervalMs);
  }

  /**
   * Stop the health polling.
   */
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  /**
   * Poll all system health indicators and update the root store.
   */
  private async pollMetrics() {
    if (this.isPolling) return;
    this.isPolling = true;

    try {
      // 1. Battery Level & Status
      let batteryLevel = 100;
      let isCharging = false;
      try {
        const level = await DeviceInfo.getBatteryLevel();
        batteryLevel = Math.round(level * 100);
        isCharging = await DeviceInfo.isBatteryCharging();
      } catch (err) {
        console.warn('[SystemHealthService] Failed to query battery info:', err);
      }

      // 2. RAM Memory Stats
      let memoryTotal = 0;
      let memoryUsed = 0;
      try {
        memoryTotal = await DeviceInfo.getTotalMemory();
        memoryUsed = await DeviceInfo.getUsedMemory();
      } catch (err) {
        console.warn('[SystemHealthService] Failed to query memory info:', err);
      }

      // 3. Storage capacity stats
      let storageFree = 0;
      let storageTotal = 0;
      try {
        storageFree = await DeviceInfo.getFreeDiskStorage();
        storageTotal = await DeviceInfo.getTotalDiskCapacity();
      } catch (err) {
        console.warn('[SystemHealthService] Failed to query storage info:', err);
      }

      const storageUsed = Math.max(0, storageTotal - storageFree);

      // Dynamic CPU usage estimation based on active inferencing and power state
      let cpuUsage = 5;
      try {
        const {modelStore} = require('../../store');
        if (modelStore.isInferencing) {
          cpuUsage = 80;
        } else if (isCharging) {
          cpuUsage = 18;
        } else {
          cpuUsage = 8;
        }
      } catch {}

      // Real network connectivity check
      let isConnected = true;
      try {
        const {checkConnectivity} = require('../../utils/network');
        isConnected = await checkConnectivity(1500);
      } catch {
        isConnected = false;
      }

      // Update Kusmus Store
      kusmusStore.updateSystemHealth({
        batteryLevel,
        isCharging,
        memoryTotal,
        memoryUsed,
        storageFree,
        storageUsed,
        cpuUsage,
        isWifi: isConnected,
      });
    } catch (error) {
      console.error('[SystemHealthService] Error polling metrics:', error);
    } finally {
      this.isPolling = false;
    }
  }
}

export const systemHealthService = new SystemHealthService();
