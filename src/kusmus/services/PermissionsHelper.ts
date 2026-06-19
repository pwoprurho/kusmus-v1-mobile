import {PermissionsAndroid, Platform} from 'react-native';

class PermissionsHelper {
  /**
   * Request standard microphone recording permissions.
   */
  async requestAudioPermission(): Promise<boolean> {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'KUSMUS Microphone Permission',
            message: 'KUSMUS requires access to your microphone to process voice-first intents.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn('[PermissionsHelper] Failed to request audio permission on Android:', err);
        return false;
      }
    }
    // On iOS, permissions are handled lazily by AVAudioSession when audio capture starts.
    return true;
  }

  /**
   * Request system-level camera access.
   */
  async requestCameraPermission(): Promise<boolean> {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'KUSMUS Camera Permission',
            message: 'KUSMUS requires access to your camera to perform document OCR and image ingestion.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn('[PermissionsHelper] Failed to request camera permission on Android:', err);
        return false;
      }
    }
    return true;
  }
}

export const permissionsHelper = new PermissionsHelper();
