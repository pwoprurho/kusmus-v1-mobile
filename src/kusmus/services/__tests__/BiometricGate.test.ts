import {biometricGate} from '../BiometricGate';
import * as Keychain from 'react-native-keychain';

describe('BiometricGate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize successfully with FaceID', async () => {
    // @ts-ignore
    Keychain.getSupportedBiometryType.mockResolvedValueOnce(
      Keychain.BIOMETRY_TYPE.FACE_ID,
    );
    await biometricGate.initialize();

    expect(biometricGate.isSupported).toBe(true);
    expect(biometricGate.biometricType).toBe('FaceID');
    expect(biometricGate.getDisplayName()).toBe('Face ID');
    expect(biometricGate.getIconName()).toBe('face-recognition');
  });

  it('should initialize successfully with Fingerprint', async () => {
    // @ts-ignore
    Keychain.getSupportedBiometryType.mockResolvedValueOnce(
      Keychain.BIOMETRY_TYPE.FINGERPRINT,
    );
    await biometricGate.initialize();

    expect(biometricGate.isSupported).toBe(true);
    expect(biometricGate.biometricType).toBe('Fingerprint');
    // Display name depends on platform, default mock platform might be ios/android
    // Icon should be fingerprint
    expect(biometricGate.getIconName()).toBe('fingerprint');
  });

  it('should handle lack of biometric support', async () => {
    // @ts-ignore
    Keychain.getSupportedBiometryType.mockResolvedValueOnce(null);
    await biometricGate.initialize();

    expect(biometricGate.isSupported).toBe(false);
    expect(biometricGate.biometricType).toBe('None');
  });

  it('should allow authentication bypass if not supported', async () => {
    // @ts-ignore
    Keychain.getSupportedBiometryType.mockResolvedValueOnce(null);
    await biometricGate.initialize();

    const result = await biometricGate.authenticate();
    expect(result.success).toBe(true);
    expect(result.biometricType).toBe('None');
  });

  it('should authenticate successfully when supported', async () => {
    // @ts-ignore
    Keychain.getSupportedBiometryType.mockResolvedValueOnce(
      Keychain.BIOMETRY_TYPE.FACE_ID,
    );
    await biometricGate.initialize();

    // @ts-ignore
    Keychain.getGenericPassword.mockResolvedValueOnce({password: 'mock'});

    const result = await biometricGate.authenticate();
    expect(result.success).toBe(true);
    expect(result.biometricType).toBe('FaceID');
  });

  it('should handle authentication failure', async () => {
    // @ts-ignore
    Keychain.getSupportedBiometryType.mockResolvedValueOnce(
      Keychain.BIOMETRY_TYPE.FACE_ID,
    );
    await biometricGate.initialize();

    // @ts-ignore
    Keychain.getGenericPassword.mockResolvedValueOnce(false);

    const result = await biometricGate.authenticate();
    expect(result.success).toBe(false);
    expect(result.error).toBe('Authentication failed');
  });

  it('should handle authentication exception', async () => {
    // @ts-ignore
    Keychain.getSupportedBiometryType.mockResolvedValueOnce(
      Keychain.BIOMETRY_TYPE.FACE_ID,
    );
    await biometricGate.initialize();

    // @ts-ignore
    Keychain.getGenericPassword.mockRejectedValueOnce(
      new Error('User canceled'),
    );

    const result = await biometricGate.authenticate();
    expect(result.success).toBe(false);
    expect(result.error).toBe('User canceled');
  });
});
