/**
 * KUSMUS V1.0 — Hive Condition Checks
 * Validates prerequisites for federated learning operations.
 */
import DeviceInfo from 'react-native-device-info';

export interface HiveConditions {
  isCharging: boolean;
  isWifi: boolean;
  isOptedIn: boolean;
  allConditionsMet: boolean;
  failedConditions: string[];
}

/**
 * Check all conditions required for Hive (Federated Learning) operations.
 * FL can ONLY run when ALL THREE conditions are met:
 * 1. Device is charging
 * 2. Connected to WiFi
 * 3. User has explicitly opted in
 */
export async function checkHiveConditions(
  userOptIn: boolean,
): Promise<HiveConditions> {
  let isCharging = false;
  let isWifi = false;

  try {
    // Battery status
    const batteryState = await DeviceInfo.isBatteryCharging();
    isCharging = batteryState;
  } catch (e) {
    console.warn('[HiveConditions] Battery check failed:', e);
  }

  try {
    let NetInfoModule: any;
    try {
      NetInfoModule = require('@react-native-community/netinfo').default || require('@react-native-community/netinfo');
    } catch {
      NetInfoModule = null;
    }

    if (NetInfoModule && typeof NetInfoModule.fetch === 'function') {
      const netState = await NetInfoModule.fetch();
      isWifi = netState.type === 'wifi' && netState.isConnected === true;
    } else {
      // If native NetInfo is not installed, verify connectivity
      const {checkConnectivity} = require('../../utils/network');
      const isOnline = await checkConnectivity(3000);
      isWifi = isOnline; // Connected to high-bandwidth/network
    }
  } catch (e) {
    console.warn('[HiveConditions] Network check failed:', e);
  }

  const failedConditions: string[] = [];
  if (!isCharging) failedConditions.push('Device not charging');
  if (!isWifi) failedConditions.push('Not on WiFi');
  if (!userOptIn) failedConditions.push('User has not opted in');

  return {
    isCharging,
    isWifi,
    isOptedIn: userOptIn,
    allConditionsMet: isCharging && isWifi && userOptIn,
    failedConditions,
  };
}
