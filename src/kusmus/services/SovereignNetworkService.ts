import {NativeModules, Platform} from 'react-native';
import {makeAutoObservable, runInAction} from 'mobx';

const {SovereignNetworkModule} = NativeModules;

class SovereignNetworkService {
  isAirGapActive = false;

  constructor() {
    makeAutoObservable(this);
  }

  async engageAirGap(): Promise<boolean> {
    if (Platform.OS !== 'android' || !SovereignNetworkModule) {
      console.warn('[SovereignNetwork] Air-Gap protocol is only fully supported on Android with native module.');
      return false;
    }
    
    try {
      await SovereignNetworkModule.tearDownNetwork();
      runInAction(() => {
        this.isAirGapActive = true;
      });
      console.log('[SovereignNetwork] AIR-GAP ENGAGED. All external network traffic is now blackholed.');
      return true;
    } catch (error) {
      console.error('[SovereignNetwork] Failed to engage Air-Gap:', error);
      return false;
    }
  }

  async restoreNetwork(): Promise<boolean> {
    if (Platform.OS !== 'android' || !SovereignNetworkModule) return false;

    try {
      await SovereignNetworkModule.restoreNetwork();
      runInAction(() => {
        this.isAirGapActive = false;
      });
      console.log('[SovereignNetwork] AIR-GAP LIFTED. Network connectivity restored.');
      return true;
    } catch (error) {
      console.error('[SovereignNetwork] Failed to restore network:', error);
      return false;
    }
  }
}

export const sovereignNetworkService = new SovereignNetworkService();