import {makeAutoObservable} from 'mobx';
import {makePersistable} from 'mobx-persist-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';

class SecurityStore {
  isAppLockEnabled: boolean = false;
  authMethod: 'password' | 'pin' | 'biometrics' | 'none' = 'none';
  isUnlocked: boolean = false; // Runtime only

  constructor() {
    makeAutoObservable(this);
    makePersistable(this, {
      name: 'SecurityStore',
      properties: ['isAppLockEnabled', 'authMethod'],
      storage: AsyncStorage,
    }).then(() => {
        // Upon initialization, if the app lock is enabled, make sure it's locked.
        if (this.isAppLockEnabled) {
            this.isUnlocked = false;
        } else {
            this.isUnlocked = true;
        }
    });
  }

  setAuthMethod(method: 'password' | 'pin' | 'biometrics' | 'none') {
    this.authMethod = method;
    if (method === 'none') {
      this.isAppLockEnabled = false;
      Keychain.resetGenericPassword({service: 'app_lock'});
      this.isUnlocked = true;
    } else {
      this.isAppLockEnabled = true;
    }
  }

  async setSecurePassword(password: string): Promise<boolean> {
    try {
      await Keychain.setGenericPassword('user', password, {service: 'app_lock'});
      return true;
    } catch (e) {
      console.error('Failed to save secure password', e);
      return false;
    }
  }

  async verifyPassword(password: string): Promise<boolean> {
    try {
      const credentials = await Keychain.getGenericPassword({service: 'app_lock'});
      if (credentials && credentials.password === password) {
        this.unlockApp();
        return true;
      }
      return false;
    } catch (e) {
      console.error('Failed to verify password', e);
      return false;
    }
  }

  unlockApp() {
    this.isUnlocked = true;
  }

  lockApp() {
    if (this.isAppLockEnabled) {
      this.isUnlocked = false;
    }
  }
}

export const securityStore = new SecurityStore();
