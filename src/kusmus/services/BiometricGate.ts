/**
 * KUSMUS V1.0 — Biometric Gate Service
 * FaceID/Fingerprint authentication on every launch.
 */
import * as Keychain from 'react-native-keychain';
import {Platform} from 'react-native';

export type BiometricType = 'FaceID' | 'Fingerprint' | 'Iris' | 'None';

export interface BiometricResult {
  success: boolean;
  biometricType: BiometricType;
  error?: string;
}

class BiometricGate {
  private _isSupported: boolean = false;
  private _biometricType: BiometricType = 'None';

  async initialize(): Promise<void> {
    try {
      this._isSupported = false;
      this._biometricType = 'None';
      
      const supportedType = await Keychain.getSupportedBiometryType();
      if (supportedType) {
        this._isSupported = true;
        switch (supportedType) {
          case Keychain.BIOMETRY_TYPE.FACE_ID:
            this._biometricType = 'FaceID';
            break;
          case Keychain.BIOMETRY_TYPE.FINGERPRINT:
          case Keychain.BIOMETRY_TYPE.TOUCH_ID:
            this._biometricType = 'Fingerprint';
            break;
          default:
            this._biometricType = 'Fingerprint';
        }
      }
    } catch (error) {
      console.warn('[BiometricGate] Init error:', error);
    }
  }

  get isSupported(): boolean {
    return this._isSupported;
  }
  get biometricType(): BiometricType {
    return this._biometricType;
  }

  async authenticate(): Promise<BiometricResult> {
    if (!this._isSupported) {
      return {success: true, biometricType: 'None'};
    }
    try {
      await Keychain.setGenericPassword('kusmus_user', 'kusmus_auth', {
        accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET,
        accessible: Keychain.ACCESSIBLE.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
      });
      const creds = await Keychain.getGenericPassword({
        authenticationPrompt: {
          title: 'KUSMUS Authentication',
          subtitle: 'Verify identity to access KUSMUS',
          cancel: 'Cancel',
        },
      });
      return {
        success: !!creds,
        biometricType: this._biometricType,
        error: creds ? undefined : 'Authentication failed',
      };
    } catch (error: any) {
      return {
        success: false,
        biometricType: this._biometricType,
        error: error?.message || 'Unknown error',
      };
    }
  }

  getDisplayName(): string {
    switch (this._biometricType) {
      case 'FaceID':
        return 'Face ID';
      case 'Fingerprint':
        return Platform.OS === 'ios' ? 'Touch ID' : 'Fingerprint';
      default:
        return 'Device Passcode';
    }
  }

  getIconName(): string {
    switch (this._biometricType) {
      case 'FaceID':
        return 'face-recognition';
      case 'Fingerprint':
        return 'fingerprint';
      default:
        return 'lock-outline';
    }
  }
}

export const biometricGate = new BiometricGate();
