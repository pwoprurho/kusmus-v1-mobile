/**
 * KUSMUS V1.0 — Hive Condition Checks
 * Validates prerequisites for federated learning operations.
 */
import DeviceInfo from 'react-native-device-info';
import NetInfo from '@react-native-community/netinfo';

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
    const netState = await NetInfo.fetch();
    isWifi = netState.type === 'wifi' && netState.isConnected === true;
  } catch (e) {
    console.warn('[HiveConditions] WiFi check failed:', e);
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
