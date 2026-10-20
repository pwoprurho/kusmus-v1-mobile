import AppleHealthKit, {
  HealthValue,
  HealthInputOptions,
} from 'react-native-health';
import { Platform } from 'react-native';

const permissions = {
  permissions: {
    read: [
      AppleHealthKit?.Constants?.Permissions?.HeartRate,
      AppleHealthKit?.Constants?.Permissions?.RestingHeartRate,
      AppleHealthKit?.Constants?.Permissions?.StepCount,
      AppleHealthKit?.Constants?.Permissions?.Steps,
      AppleHealthKit?.Constants?.Permissions?.DistanceWalkingRunning,
      AppleHealthKit?.Constants?.Permissions?.ActiveEnergyBurned,
    ].filter(Boolean),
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
  private isAndroidHealthConnect = false;

  async init(): Promise<boolean> {
    if (this.isInitialized) return true;

    if (Platform.OS === 'ios') {
      return new Promise((resolve) => {
        if (!AppleHealthKit || typeof AppleHealthKit.initHealthKit !== 'function') {
          console.warn('[OpenBodyService] AppleHealthKit native module not available.');
          return resolve(false);
        }
        AppleHealthKit.initHealthKit(permissions, (err: string) => {
          if (err) {
            console.error('[OpenBodyService] Error initializing Apple HealthKit:', err);
            return resolve(false);
          }
          this.isInitialized = true;
          resolve(true);
        });
      });
    } else if (Platform.OS === 'android') {
      try {
        let healthConnect: any;
        try {
          healthConnect = require('react-native-health-connect');
        } catch {
          healthConnect = null;
        }
        if (!healthConnect) {
          console.warn('[OpenBodyService] react-native-health-connect not installed. Skipping Android Health Connect.');
          return false;
        }

        const { initialize, getSdkStatus, getGrantedPermissions, SdkAvailabilityStatus } = healthConnect;
        
        let status = 3; // default SDK_AVAILABLE
        if (typeof getSdkStatus === 'function') {
          try {
            status = await getSdkStatus();
          } catch (statusErr) {
            console.warn('[OpenBodyService] getSdkStatus error:', statusErr);
          }
        }

        const isAvailable =
          !SdkAvailabilityStatus || status === SdkAvailabilityStatus.SDK_AVAILABLE;
        if (!isAvailable) {
          console.warn('[OpenBodyService] Health Connect SDK is not available. Status:', status);
          return false;
        }

        await initialize();
        this.isAndroidHealthConnect = true;

        // Check if permissions are already granted
        let grantedList: any[] = [];
        if (typeof getGrantedPermissions === 'function') {
          try {
            grantedList = await getGrantedPermissions();
          } catch (gpErr) {
            console.warn('[OpenBodyService] getGrantedPermissions error:', gpErr);
          }
        }

        const hasGranted =
          Array.isArray(grantedList) &&
          grantedList.some(
            (p: any) =>
              p.recordType === 'Steps' ||
              p.recordType === 'HeartRate' ||
              p.recordType === 'RestingHeartRate'
          );

        if (hasGranted) {
          this.isInitialized = true;
          return true;
        }

        // We are initialized on Android so future requests or manual permission requests work
        this.isInitialized = true;
        return true;
      } catch (e) {
        console.warn('[OpenBodyService] react-native-health-connect not available or failed:', e);
        return false;
      }
    }
    return false;
  }

  async requestPermissions(): Promise<boolean> {
    if (Platform.OS === 'ios') {
      return this.init();
    } else if (Platform.OS === 'android') {
      try {
        let healthConnect: any;
        try {
          healthConnect = require('react-native-health-connect');
        } catch {
          healthConnect = null;
        }
        if (!healthConnect) return false;

        const { initialize, requestPermission } = healthConnect;
        await initialize();

        const granted = await requestPermission([
          { accessType: 'read', recordType: 'Steps' },
          { accessType: 'read', recordType: 'HeartRate' },
          { accessType: 'read', recordType: 'RestingHeartRate' },
        ]);

        if (Array.isArray(granted) && granted.length > 0) {
          this.isInitialized = true;
          this.isAndroidHealthConnect = true;
          return true;
        }
        return false;
      } catch (e) {
        console.warn('[OpenBodyService] requestPermissions Android error:', e);
        return false;
      }
    }
    return false;
  }

  async getRecentHealthSummary(): Promise<OpenBodyHealthSummary | null> {
    if (!this.isInitialized) {
      await this.init();
      if (!this.isInitialized) return null;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const now = new Date();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    try {
      let heartRate: number | undefined;
      let steps: number | undefined;

      if (this.isAndroidHealthConnect) {
        let healthConnect: any;
        try {
          healthConnect = require('react-native-health-connect');
        } catch {
          healthConnect = null;
        }
        if (!healthConnect) {
          return { userId: 'local-user', timestamp: now.toISOString(), metrics: {} };
        }
        const { readRecords } = healthConnect;

        // Query Heart Rate (most recent within past 7 days)
        try {
          const hrRecords = await readRecords('HeartRate', {
            timeRangeFilter: {
              operator: 'between',
              startTime: sevenDaysAgo.toISOString(),
              endTime: now.toISOString(),
            },
          });
          if (hrRecords && hrRecords.records && hrRecords.records.length > 0) {
            const lastRecord = hrRecords.records[hrRecords.records.length - 1];
            if (lastRecord.samples && lastRecord.samples.length > 0) {
              heartRate = lastRecord.samples[lastRecord.samples.length - 1].beatsPerMinute;
            }
          }
        } catch (hrErr) {
          console.warn('[OpenBodyService] Android HR read error:', hrErr);
        }

        // Fallback to Resting Heart Rate
        if (heartRate === undefined) {
          try {
            const rhrRecords = await readRecords('RestingHeartRate', {
              timeRangeFilter: {
                operator: 'between',
                startTime: sevenDaysAgo.toISOString(),
                endTime: now.toISOString(),
              },
            });
            if (rhrRecords && rhrRecords.records && rhrRecords.records.length > 0) {
              const lastRecord = rhrRecords.records[rhrRecords.records.length - 1];
              heartRate = lastRecord.beatsPerMinute;
            }
          } catch (rhrErr) {
            console.warn('[OpenBodyService] Android RestingHR read error:', rhrErr);
          }
        }

        // Query Steps for today
        try {
          const stepRecords = await readRecords('Steps', {
            timeRangeFilter: {
              operator: 'between',
              startTime: today.toISOString(),
              endTime: now.toISOString(),
            },
          });
          if (stepRecords && stepRecords.records) {
            steps = stepRecords.records.reduce(
              (acc: number, record: any) => acc + (record.count || 0),
              0
            );
          }
        } catch (stepErr) {
          console.warn('[OpenBodyService] Android Steps read error:', stepErr);
        }
      } else if (Platform.OS === 'ios') {
        heartRate = await this.getLatestHeartRate();
        steps = await this.getDailySteps();
      }

      return {
        userId: 'local-user',
        timestamp: now.toISOString(),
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

  private getLatestHeartRate(): Promise<number | undefined> {
    return new Promise((resolve) => {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const options: HealthInputOptions = {
        startDate: sevenDaysAgo,
        endDate: new Date().toISOString(),
        limit: 1,
        ascending: false,
      };

      if (!AppleHealthKit || typeof AppleHealthKit.getHeartRateSamples !== 'function') {
        return resolve(undefined);
      }

      AppleHealthKit.getHeartRateSamples(options, (err: string, results: HealthValue[]) => {
        if (!err && results && results.length > 0 && typeof results[0]?.value === 'number') {
          return resolve(results[0].value);
        }

        // Fallback to Resting Heart Rate
        if (typeof AppleHealthKit.getRestingHeartRate === 'function') {
          AppleHealthKit.getRestingHeartRate(options, (err2: string, res2: HealthValue) => {
            if (!err2 && res2 && typeof res2.value === 'number') {
              return resolve(res2.value);
            }
            resolve(undefined);
          });
        } else {
          resolve(undefined);
        }
      });
    });
  }

  private getDailySteps(): Promise<number | undefined> {
    return new Promise((resolve) => {
      const today = new Date();
      if (!AppleHealthKit || typeof AppleHealthKit.getStepCount !== 'function') {
        return resolve(undefined);
      }

      AppleHealthKit.getStepCount(
        { date: today.toISOString(), includeManuallyAdded: true },
        (err: string, results: HealthValue) => {
          if (!err && results && typeof results.value === 'number') {
            return resolve(results.value);
          }

          // Fallback to getDailyStepCountSamples
          if (typeof AppleHealthKit.getDailyStepCountSamples === 'function') {
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);
            AppleHealthKit.getDailyStepCountSamples(
              {
                startDate: startOfDay.toISOString(),
                endDate: today.toISOString(),
              },
              (errSamples: string, sampleResults: HealthValue[]) => {
                if (!errSamples && sampleResults && sampleResults.length > 0) {
                  const total = sampleResults.reduce((sum, item) => sum + (item.value || 0), 0);
                  return resolve(total);
                }
                resolve(undefined);
              }
            );
          } else {
            resolve(undefined);
          }
        }
      );
    });
  }
}

export const openBodyService = new OpenBodyService();
