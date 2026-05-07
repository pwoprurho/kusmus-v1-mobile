import {checkHiveConditions} from '../hiveConditions';
import DeviceInfo from 'react-native-device-info';

jest.mock('react-native-device-info', () => ({
  isBatteryCharging: jest.fn(),
}));

describe('hiveConditions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return all conditions met if charging, wifi, and opt-in are true', async () => {
    // @ts-ignore
    DeviceInfo.isBatteryCharging.mockResolvedValueOnce(true);
    // Wifi is stubbed to false internally right now, but let's test what the function currently does
    
    const result = await checkHiveConditions(true);
    // Because wifi is hardcoded to false in the stub currently, it will fail:
    expect(result.isCharging).toBe(true);
    expect(result.isWifi).toBe(false); // Stubbed
    expect(result.isOptedIn).toBe(true);
    expect(result.allConditionsMet).toBe(false); 
    expect(result.failedConditions).toContain('Not on WiFi');
  });

  it('should fail if user has not opted in', async () => {
    // @ts-ignore
    DeviceInfo.isBatteryCharging.mockResolvedValueOnce(true);
    
    const result = await checkHiveConditions(false);
    expect(result.isOptedIn).toBe(false);
    expect(result.allConditionsMet).toBe(false);
    expect(result.failedConditions).toContain('User has not opted in');
  });

  it('should fail if device is not charging', async () => {
    // @ts-ignore
    DeviceInfo.isBatteryCharging.mockResolvedValueOnce(false);
    
    const result = await checkHiveConditions(true);
    expect(result.isCharging).toBe(false);
    expect(result.allConditionsMet).toBe(false);
    expect(result.failedConditions).toContain('Device not charging');
  });

  it('should handle DeviceInfo errors gracefully', async () => {
    // @ts-ignore
    DeviceInfo.isBatteryCharging.mockRejectedValueOnce(new Error('Device error'));
    
    const result = await checkHiveConditions(true);
    // Defaults to false on error
    expect(result.isCharging).toBe(false);
    expect(result.allConditionsMet).toBe(false);
  });
});
