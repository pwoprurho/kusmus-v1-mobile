import { Platform, PermissionsAndroid, Alert } from 'react-native';

/**
 * Service that ensures the required permissions for screen sharing and microphone are granted.
 * It abstracts the platform‑specific permission APIs and provides a simple promise‑based API.
 */
export const screenPermissionService = {
  /**
   * Request all permissions needed for screen sharing and mic.
   * Returns true if all are granted, false otherwise.
   */
  async requestAll(): Promise<boolean> {
    if (Platform.OS === 'android') {
      const needed = [
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        PermissionsAndroid.PERMISSIONS.CAMERA, // used for screen capture on Android
        (PermissionsAndroid.PERMISSIONS as any).SYSTEM_ALERT_WINDOW, // overlay permission for screen sharing
      ];
      try {
        const granted = await PermissionsAndroid.requestMultiple(needed);
        const allGranted = needed.every(p => granted[p] === PermissionsAndroid.RESULTS.GRANTED);
        if (!allGranted) {
          Alert.alert('Permission required', 'Screen sharing and microphone permissions are needed.');
        }
        return allGranted;
      } catch (e) {
        console.warn('[ScreenPermission] Android permission request failed', e);
        return false;
      }
    } else if (Platform.OS === 'ios') {
      // iOS permissions are handled via Info.plist entries and system prompts.
      // For simplicity we assume they are declared; the caller can present a modal if needed.
      return true;
    }
    return false;
  },
};
