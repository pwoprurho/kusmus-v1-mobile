/**
 * KUSMUS V1.0 — Storage Sniper
 * Clears non-essential system caches to maintain the 5GB AI footprint.
 */
import * as RNFS from '@dr.pogodin/react-native-fs';

export interface SniperReport {
  bytesFreed: number;
  filesDeleted: number;
}

/**
 * Executes a cache purge across Caches and Temp directories.
 */
export async function executeStorageSniper(): Promise<SniperReport> {
  let bytesFreed = 0;
  let filesDeleted = 0;

  const targetDirs = [
    RNFS.CachesDirectoryPath,
    RNFS.TemporaryDirectoryPath,
  ];

  for (const dir of targetDirs) {
    try {
      const exists = await RNFS.exists(dir);
      if (!exists) continue;

      const items = await RNFS.readDir(dir);
      
      for (const item of items) {
        try {
          if (item.isFile()) {
            bytesFreed += item.size;
            await RNFS.unlink(item.path);
            filesDeleted++;
          } else if (item.isDirectory()) {
            // Calculate size recursively before deletion
            const dirSize = await calculateDirSize(item.path);
            bytesFreed += dirSize;
            await RNFS.unlink(item.path); // unlink works recursively on dirs
            filesDeleted++;
          }
        } catch (e) {
          console.warn(`[StorageSniper] Failed to delete ${item.name}:`, e);
        }
      }
    } catch (e) {
      console.warn(`[StorageSniper] Error scanning ${dir}:`, e);
    }
  }

  return {bytesFreed, filesDeleted};
}

async function calculateDirSize(dirPath: string): Promise<number> {
  let size = 0;
  try {
    const items = await RNFS.readDir(dirPath);
    for (const item of items) {
      if (item.isFile()) {
        size += item.size;
      } else if (item.isDirectory()) {
        size += await calculateDirSize(item.path);
      }
    }
  } catch (e) {
    // Ignore read errors
  }
  return size;
}
