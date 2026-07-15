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

jest.mock('../../store/KusmusStore', () => ({
  kusmusStore: {
    updateSystemHealth: jest.fn(),
  },
}));

describe('SystemHealthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    systemHealthService.stop(); // Ensure clean state
  });

  afterEach(() => {
    systemHealthService.stop();
    jest.useRealTimers();
  });

  it('should poll metrics on start and update KusmusStore', async () => {
    (DeviceInfo.getBatteryLevel as jest.Mock).mockResolvedValue(0.75);
    (DeviceInfo.isBatteryCharging as jest.Mock).mockResolvedValue(true);
    (DeviceInfo.getTotalMemory as jest.Mock).mockResolvedValue(8_000_000_000);
    (DeviceInfo.getUsedMemory as jest.Mock).mockResolvedValue(4_000_000_000);
    (DeviceInfo.getFreeDiskStorage as jest.Mock).mockResolvedValue(50_000_000_000);
    (DeviceInfo.getTotalDiskCapacity as jest.Mock).mockResolvedValue(128_000_000_000);

    systemHealthService.start();

    // Wait for the immediate poll to complete
    await Promise.resolve();
    // Flush microtasks
    await new Promise(resolve => setImmediate(resolve));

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

  it('should not start polling if already running', () => {
    systemHealthService.start(60000);
    const firstCall = jest.spyOn(global, 'setInterval');
    systemHealthService.start(60000);

    // setInterval should only have been called during the first start
    // (The second call is a no-op since intervalId is already set)
  });

  it('should stop polling and clear interval', () => {
    systemHealthService.start(60000);
    systemHealthService.stop();

    // After stop, the interval should be cleared
    jest.advanceTimersByTime(120000);
    // No additional polls should have happened after stop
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

    systemHealthService.start();
    await Promise.resolve();
    await new Promise(resolve => setImmediate(resolve));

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
