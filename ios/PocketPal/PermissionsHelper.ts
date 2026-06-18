import { PermissionsAndroid, Platform } from 'react-native';

export class PermissionsHelper {
  static async requestScreenSharePermissions(): Promise<boolean> {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ]);
        
        return (
          granted[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] ===
          PermissionsAndroid.RESULTS.GRANTED
        );
      } catch (err) {
        console.warn('Failed to request Android permissions', err);
        return false;
      }
    }
    return true; // iOS handles permissions via ReplayKit dialog
  }
}