import { makeAutoObservable, runInAction } from 'mobx';
import { makePersistable } from 'mobx-persist-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

class PremiumStore {
  isPremium: boolean = false;

  constructor() {
    makeAutoObservable(this);
    
    makePersistable(this, {
      name: 'KusmusPremiumStore',
      properties: ['isPremium'],
      storage: AsyncStorage,
    });
  }

  // In the future, this will hook into RevenueCat / react-native-purchases
  async unlockPremium() {
    runInAction(() => {
      this.isPremium = true;
    });
    console.log('[PremiumStore] KUSMUS Pro Unlocked!');
  }
}

export const premiumStore = new PremiumStore();