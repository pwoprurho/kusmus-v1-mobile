import {makeAutoObservable, runInAction} from 'mobx';
import {authService} from '../services/AuthService';

class AuthStore {
  isPinSet = false;
  isUnlocked = false;
  isLoading = true;

  constructor() {
    makeAutoObservable(this);
    this.initialize();
  }

  async initialize() {
    try {
      const pinIsSet = await authService.isPinSet();
      runInAction(() => {
        this.isPinSet = pinIsSet;
        // If no PIN is set, the app is considered "unlocked" by default
        // as there is no security gate. The user will be prompted to create one.
        this.isUnlocked = !pinIsSet;
        this.isLoading = false;
      });
    } catch (error) {
      console.error('[AuthStore] Initialization failed:', error);
      runInAction(() => {
        this.isLoading = false;
      });
    }
  }

  async setPassword(password: string): Promise<boolean> {
    try {
      await authService.setPassword(password);
      runInAction(() => {
        this.isUnlocked = true;
      });
      return true;
    } catch (error) {
      console.error('[AuthStore] Failed to set password:', error);
      return false;
    }
  }

  async validatePassword(password: string): Promise<boolean> {
    const isValid = await authService.validatePassword(password);
    if (isValid) {
      runInAction(() => {
        this.isUnlocked = true;
      });
    }
    return isValid;
  }

  async setPin(pin: string): Promise<boolean> {
    try {
      await authService.setPin(pin);
      runInAction(() => {
        this.isPinSet = true;
        this.isUnlocked = true;
      });
      return true;
    } catch (error) {
      console.error('[AuthStore] Failed to set PIN:', error);
      return false;
    }
  }

  async unlock(pin: string): Promise<boolean> {
    const isValid = await authService.validatePin(pin);
    if (isValid) {
      runInAction(() => {
        this.isUnlocked = true;
      });
    }
    return isValid;
  }

  lock() {
    if (this.isPinSet) {
      runInAction(() => {
        this.isUnlocked = false;
      });
    }
  }

  async clearPin(): Promise<boolean> {
    try {
      await authService.clearPin();
      runInAction(() => {
        this.isPinSet = false;
        this.isUnlocked = true;
      });
      return true;
    } catch (error) {
      console.error('[AuthStore] Failed to clear PIN:', error);
      return false;
    }
  }
}

export const authStore = new AuthStore();