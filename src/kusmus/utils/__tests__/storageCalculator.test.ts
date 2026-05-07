import {
  getStorageSnapshot,
  formatBytes,
  storagePercent,
} from '../storageCalculator';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {STORAGE_BUDGET} from '../../models/dispatcherModel';

jest.mock('@dr.pogodin/react-native-fs', () => ({
  getFSInfo: jest.fn(),
  exists: jest.fn(),
  readDir: jest.fn(),
  DocumentDirectoryPath: '/mock/path',
}));

describe('storageCalculator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('formatBytes', () => {
    it('formats 0 bytes', () => {
      expect(formatBytes(0)).toBe('0 B');
    });

    it('formats KB', () => {
      expect(formatBytes(1024)).toBe('1 KB');
    });

    it('formats MB', () => {
      expect(formatBytes(1024 * 1024)).toBe('1 MB');
    });

    it('formats GB with 1 decimal', () => {
      expect(formatBytes(1.5 * 1024 * 1024 * 1024)).toBe('1.5 GB');
    });
  });

  describe('storagePercent', () => {
    it('returns 0 if total is 0', () => {
      expect(storagePercent(10, 0)).toBe(0);
    });

    it('calculates correct float percentage', () => {
      expect(storagePercent(50, 100)).toBe(0.5);
    });

    it('clamps to 1 max', () => {
      expect(storagePercent(150, 100)).toBe(1);
    });

    it('clamps to 0 min', () => {
      expect(storagePercent(-10, 100)).toBe(0);
    });
  });

  describe('getStorageSnapshot', () => {
    it('calculates snapshot with mock FS info', async () => {
      // @ts-ignore
      RNFS.getFSInfo.mockResolvedValueOnce({
        freeSpace: 10 * 1024 * 1024 * 1024, // 10 GB free
        totalSpace: 64 * 1024 * 1024 * 1024,
      });
      // @ts-ignore
      RNFS.exists.mockResolvedValueOnce(true);
      // @ts-ignore
      RNFS.readDir.mockResolvedValueOnce([
        {isFile: () => true, isDirectory: () => false, size: 500 * 1024 * 1024}, // 500MB
      ]);

      const snapshot = await getStorageSnapshot();

      expect(snapshot.deviceFreeBytes).toBe(10 * 1024 * 1024 * 1024);
      expect(snapshot.modelsUsedBytes).toBe(500 * 1024 * 1024);

      const expectedAppUsed =
        500 * 1024 * 1024 + STORAGE_BUDGET.APP_RESERVED_BYTES;
      expect(snapshot.appUsedBytes).toBe(expectedAppUsed);

      expect(snapshot.budgetRemainingBytes).toBe(
        STORAGE_BUDGET.TOTAL_CEILING_BYTES - expectedAppUsed,
      );
    });

    it('handles non-existent models directory gracefully', async () => {
      // @ts-ignore
      RNFS.getFSInfo.mockResolvedValueOnce({
        freeSpace: 10 * 1024 * 1024 * 1024,
        totalSpace: 64 * 1024 * 1024 * 1024,
      });
      // @ts-ignore
      RNFS.exists.mockResolvedValueOnce(false); // Dir doesn't exist

      const snapshot = await getStorageSnapshot();
      expect(snapshot.modelsUsedBytes).toBe(0);
      expect(snapshot.appUsedBytes).toBe(STORAGE_BUDGET.APP_RESERVED_BYTES);
    });
  });
});
