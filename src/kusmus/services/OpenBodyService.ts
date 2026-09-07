import AppleHealthKit, {
  HealthValue,
  HealthInputOptions,
} from 'react-native-health';
import { Platform } from 'react-native';

const permissions = {
  permissions: {
    read: [AppleHealthKit.Constants.Permissions.HeartRate, AppleHealthKit.Constants.Permissions.Steps],
    write: [],
  },
} as any;

export interface OpenBodyHealthSummary {
  userId: string;
  timestamp: string;
  metrics: {
    heartRateBpm?: number;
    steps?: number;
  };
}

class OpenBodyService {
  private isInitialized = false;

  async init(): Promise<boolean> {
    if (Platform.OS !== 'ios') {
      console.warn('[OpenBodyService] react-native-health is iOS only.');
      return false;
    }

    return new Promise((resolve, reject) => {
      AppleHealthKit.initHealthKit(permissions, (err: string) => {
        if (err) {
          console.error('[OpenBodyService] Error initializing HealthKit:', err);
          return resolve(false);
        }
        this.isInitialized = true;
        resolve(true);
      });
    });
  }

  async getRecentHealthSummary(): Promise<OpenBodyHealthSummary | null> {
    if (!this.isInitialized) {
      await this.init();
      if (!this.isInitialized) return null;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const options: HealthInputOptions = {
      startDate: today.toISOString(),
      endDate: new Date().toISOString(),
      limit: 1,
      ascending: false,
    };

    try {
      const heartRate = await this.getLatestHeartRate(options);
      const steps = await this.getDailySteps(options);

      return {
        userId: 'local-user',
        timestamp: new Date().toISOString(),
        metrics: {
          heartRateBpm: heartRate,
          steps: steps,
        },
      };
    } catch (e) {
      console.error('[OpenBodyService] Error fetching health data:', e);
      return null;
    }
  }

  private getLatestHeartRate(options: HealthInputOptions): Promise<number | undefined> {
    return new Promise((resolve) => {
      AppleHealthKit.getHeartRateSamples(options, (err: string, results: HealthValue[]) => {
        if (err || !results || results.length === 0) {
          resolve(undefined);
          return;
        }
        resolve(results[0].value);
      });
    });
  }

  private getDailySteps(options: HealthInputOptions): Promise<number | undefined> {
    return new Promise((resolve) => {
      AppleHealthKit.getStepCount(options, (err: string, results: HealthValue) => {
        if (err || !results) {
          resolve(undefined);
          return;
        }
        resolve(results.value);
      });
    });
  }
}

export const openBodyService = new OpenBodyService();
