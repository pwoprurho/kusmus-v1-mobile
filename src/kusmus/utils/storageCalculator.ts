/**
 * KUSMUS V1.0 — Storage Calculator
 * Enforces the 5GB total app footprint ceiling.
 */
import * as RNFS from '@dr.pogodin/react-native-fs';
import DeviceInfo from 'react-native-device-info';
import {STORAGE_BUDGET, ELITE_BUDGET_BYTES} from '../models/dispatcherModel';

export interface StorageSnapshot {
  deviceFreeBytes: number;
  deviceTotalBytes: number;
  appUsedBytes: number;
  modelsUsedBytes: number;
  budgetRemainingBytes: number;
  budgetPercentUsed: number;
  canFitModel: (sizeBytes: number) => boolean;
}

/**
 * Take a snapshot of current storage state.
 */
export async function getStorageSnapshot(): Promise<StorageSnapshot> {
  const freeSpace = await RNFS.getFSInfo();
  const docPath = RNFS.DocumentDirectoryPath;

  // Calculate total model storage used (internal and external directories)
  let modelsUsedBytes = 0;
  const dirsToScan = [
    `${RNFS.DocumentDirectoryPath}/models`,
    ...(RNFS.ExternalDirectoryPath ? [`${RNFS.ExternalDirectoryPath}/models`] : [])
  ];

  for (const modelsDir of dirsToScan) {
    try {
      const exists = await RNFS.exists(modelsDir);
      if (exists) {
        const items = await RNFS.readDir(modelsDir);
        for (const item of items) {
          if (item.isFile()) {
            modelsUsedBytes += item.size;
          } else if (item.isDirectory()) {
            // Recursively sum subdirectories up to 2 levels deep
            try {
              const subItems = await RNFS.readDir(item.path);
              for (const sub of subItems) {
                if (sub.isFile()) {
                  modelsUsedBytes += sub.size;
                } else if (sub.isDirectory()) {
                  try {
                    const nestedItems = await RNFS.readDir(sub.path);
                    for (const nested of nestedItems) {
                      if (nested.isFile()) {
                        modelsUsedBytes += nested.size;
                      }
                    }
                  } catch (e) {}
                }
              }
            } catch (e) {}
          }
        }
      }
    } catch (e) {
      console.warn('[StorageCalc] Error reading models dir:', modelsDir, e);
    }
  }

  const appUsedBytes = modelsUsedBytes + STORAGE_BUDGET.APP_RESERVED_BYTES;
  const budgetRemainingBytes = Math.max(
    0,
    STORAGE_BUDGET.TOTAL_CEILING_BYTES - appUsedBytes,
  );
  const budgetPercentUsed =
    (appUsedBytes / STORAGE_BUDGET.TOTAL_CEILING_BYTES) * 100;

  return {
    deviceFreeBytes: freeSpace.freeSpace,
    deviceTotalBytes: freeSpace.totalSpace,
    appUsedBytes,
    modelsUsedBytes,
    budgetRemainingBytes,
    budgetPercentUsed,
    canFitModel: (sizeBytes: number) =>
      sizeBytes <= budgetRemainingBytes && sizeBytes <= freeSpace.freeSpace,
  };
}

/**
 * Format bytes to human-readable string.
 */
export function formatBytes(bytes: number, decimals: number = 1): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

/**
 * Get percentage as a 0-1 float for gauge rendering.
 */
export function storagePercent(used: number, total: number): number {
  if (total === 0) return 0;
  return Math.min(1, Math.max(0, used / total));
}
