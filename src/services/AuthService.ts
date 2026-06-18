import * as Keychain from 'react-native-keychain';

const PIN_SERVICE_NAME = 'com.pocketpalai.pin';

class AuthService {
  async isPinSet(): Promise<boolean> {
    try {
      const credentials = await Keychain.getGenericPassword({ service: PIN_SERVICE_NAME });
      return !!credentials;
    } catch (error) {
      console.error('[AuthService] Failed to check if PIN is set:', error);
      return false;
    }
  }

  async setPin(pin: string): Promise<void> {
    await Keychain.setGenericPassword('user', pin, { service: PIN_SERVICE_NAME });
  }

  async validatePin(pin: string): Promise<boolean> {
    try {
      const credentials = await Keychain.getGenericPassword({ service: PIN_SERVICE_NAME });
      if (!credentials) {
        return false; // No PIN is set
      }
      return credentials.password === pin;
    } catch (error) {
      console.error('[AuthService] Failed to validate PIN:', error);
      return false;
    }
  }

  async setPassword(password: string): Promise<void> {
    await Keychain.setGenericPassword('user', password, { service: 'com.pocketpalai.password' });
  }

  async validatePassword(password: string): Promise<boolean> {
    try {
      const credentials = await Keychain.getGenericPassword({ service: 'com.pocketpalai.password' });
      if (!credentials) return false;
      return credentials.password === password;
    } catch (error) {
      console.error('[AuthService] Failed to validate password:', error);
      return false;
    }
  }
  async clearPin(): Promise<void> {
    await Keychain.resetGenericPassword({ service: PIN_SERVICE_NAME });
  }
}


export const authService = new AuthService();