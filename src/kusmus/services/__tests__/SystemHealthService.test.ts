import {systemHealthService} from '../SystemHealthService';
import DeviceInfo from 'react-native-device-info';
import {kusmusStore} from '../../store/KusmusStore';

jest.mock('react-native-device-info', () => ({
  getBatteryLevel: jest.fn(),
  isBatteryCharging: jest.fn(),
  getTotalMemory: jest.fn(),
  getUsedMemory: jest.fn(),
  getFreeDiskStorage: jest.fn(),
  getTotalDiskCapacity: jest.fn(),
}));

jest.mock('../../../utils/network', () => ({
  checkConnectivity: jest.fn().mockResolvedValue(true),
}));

jest.mock('../../store/KusmusStore', () => ({
  kusmusStore: {
    updateSystemHealth: jest.fn(),
  },
}));

describe('SystemHealthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    systemHealthService.stop(); // Ensure clean state
  });

  afterEach(() => {
    systemHealthService.stop();
  });

  it('should poll metrics on start and update KusmusStore', async () => {
    (DeviceInfo.getBatteryLevel as jest.Mock).mockResolvedValue(0.75);
    (DeviceInfo.isBatteryCharging as jest.Mock).mockResolvedValue(true);
    (DeviceInfo.getTotalMemory as jest.Mock).mockResolvedValue(8_000_000_000);
    (DeviceInfo.getUsedMemory as jest.Mock).mockResolvedValue(4_000_000_000);
    (DeviceInfo.getFreeDiskStorage as jest.Mock).mockResolvedValue(50_000_000_000);
    (DeviceInfo.getTotalDiskCapacity as jest.Mock).mockResolvedValue(128_000_000_000);

    await (systemHealthService as any).pollMetrics();

    expect(kusmusStore.updateSystemHealth).toHaveBeenCalledWith(
      expect.objectContaining({
        batteryLevel: 75,
        isCharging: true,
        memoryTotal: 8_000_000_000,
        memoryUsed: 4_000_000_000,
        storageFree: 50_000_000_000,
        storageUsed: 78_000_000_000,
      }),
    );
  });

  describe('Timer functionality', () => {
    let pollMetricsSpy: jest.SpyInstance;

    beforeEach(() => {
      jest.useFakeTimers();
      pollMetricsSpy = jest.spyOn(systemHealthService as any, 'pollMetrics').mockResolvedValue(undefined);
    });

    afterEach(() => {
      pollMetricsSpy.mockRestore();
      jest.useRealTimers();
    });

    it('should not start polling if already running', () => {
      systemHealthService.start(60000);
      const firstCall = jest.spyOn(global, 'setInterval');
      systemHealthService.start(60000);

      // setInterval should only have been called during the first start
      // (The second call is a no-op since intervalId is already set)
      expect(firstCall).not.toHaveBeenCalled(); // Spy is added after first call
    });

    it('should stop polling and clear interval', () => {
      const clearIntervalSpy = jest.spyOn(global, 'clearInterval');
      systemHealthService.start(60000);
      systemHealthService.stop();
      expect(clearIntervalSpy).toHaveBeenCalled();
    });
  });

  it('should handle DeviceInfo failures gracefully', async () => {
    (DeviceInfo.getBatteryLevel as jest.Mock).mockRejectedValue(
      new Error('Not supported'),
    );
    (DeviceInfo.isBatteryCharging as jest.Mock).mockRejectedValue(
      new Error('Not supported'),
    );
    (DeviceInfo.getTotalMemory as jest.Mock).mockRejectedValue(
      new Error('Not supported'),
    );
    (DeviceInfo.getUsedMemory as jest.Mock).mockRejectedValue(
      new Error('Not supported'),
    );
    (DeviceInfo.getFreeDiskStorage as jest.Mock).mockRejectedValue(
      new Error('Not supported'),
    );
    (DeviceInfo.getTotalDiskCapacity as jest.Mock).mockRejectedValue(
      new Error('Not supported'),
    );

    await (systemHealthService as any).pollMetrics();

    // Should still call updateSystemHealth with fallback values
    expect(kusmusStore.updateSystemHealth).toHaveBeenCalledWith(
      expect.objectContaining({
        batteryLevel: 100, // Fallback
        isCharging: false, // Fallback
        memoryTotal: 0,
        memoryUsed: 0,
      }),
    );
  });
});
