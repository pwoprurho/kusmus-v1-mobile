import {kusmusStore} from '../KusmusStore';

describe('KusmusStore', () => {
  beforeEach(() => {
    // Reset state before each test if possible, or just overwrite
    kusmusStore.setAuthenticated(false);
    kusmusStore.setInitialized(false);
    kusmusStore.setCurrentScreen('dashboard');
    kusmusStore.setActivePersona('default');
    kusmusStore.updateSystemHealth({
      cpuUsage: 0,
      memoryUsed: 0,
      memoryTotal: 0,
      storageUsed: 0,
      storageFree: 0,
      batteryLevel: 100,
      isCharging: false,
      isWifi: false,
      npuAvailable: false,
    });
  });

  it('should initialize with default values', () => {
    expect(kusmusStore.isAuthenticated).toBe(false);
    expect(kusmusStore.isInitialized).toBe(false);
    expect(kusmusStore.currentScreen).toBe('dashboard');
    expect(kusmusStore.activePersona).toBe('default');
    expect(kusmusStore.systemHealth.batteryLevel).toBe(100);
  });

  it('should set authentication state', () => {
    kusmusStore.setAuthenticated(true);
    expect(kusmusStore.isAuthenticated).toBe(true);
  });

  it('should update current screen', () => {
    kusmusStore.setCurrentScreen('brainHub');
    expect(kusmusStore.currentScreen).toBe('brainHub');
  });

  it('should update active persona', () => {
    kusmusStore.setActivePersona('brandManager');
    expect(kusmusStore.activePersona).toBe('brandManager');
  });

  it('should update system health incrementally', () => {
    kusmusStore.updateSystemHealth({cpuUsage: 45, isCharging: true});
    expect(kusmusStore.systemHealth.cpuUsage).toBe(45);
    expect(kusmusStore.systemHealth.isCharging).toBe(true);
    // Other values should remain default
    expect(kusmusStore.systemHealth.batteryLevel).toBe(100);
  });

  it('should correctly evaluate canRunHive', () => {
    // Both false
    kusmusStore.updateSystemHealth({isCharging: false, isWifi: false});
    expect(kusmusStore.canRunHive).toBe(false);

    // One false
    kusmusStore.updateSystemHealth({isCharging: true, isWifi: false});
    expect(kusmusStore.canRunHive).toBe(false);

    // Both true
    kusmusStore.updateSystemHealth({isCharging: true, isWifi: true});
    expect(kusmusStore.canRunHive).toBe(true);
  });

  it('should calculate memory pressure correctly', () => {
    kusmusStore.updateSystemHealth({memoryUsed: 0, memoryTotal: 0});
    expect(kusmusStore.memoryPressure).toBe(0);

    kusmusStore.updateSystemHealth({memoryUsed: 50, memoryTotal: 100});
    expect(kusmusStore.memoryPressure).toBe(0.5);

    kusmusStore.updateSystemHealth({memoryUsed: 90, memoryTotal: 100});
    expect(kusmusStore.memoryPressure).toBe(0.9);
  });
});
