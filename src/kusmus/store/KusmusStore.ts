/**
 * KUSMUS V1.0 — Root KUSMUS Store
 * Central state hub that coordinates all KUSMUS subsystems.
 */
import {makeAutoObservable, runInAction} from 'mobx';
import {makePersistable} from 'mobx-persist-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Types ───────────────────────────────────────────────

export type KusmusScreen =
  | 'dashboard'
  | 'brainHub'
  | 'skills'
  | 'hive'
  | 'personas';

export type ActivePersona = 'brandManager' | 'finSystem' | 'coach' | 'default';

export interface SystemHealth {
  cpuUsage: number; // 0-100
  memoryUsed: number; // bytes
  memoryTotal: number; // bytes
  storageUsed: number; // bytes
  storageFree: number; // bytes
  batteryLevel: number; // 0-100
  isCharging: boolean;
  isWifi: boolean;
  npuAvailable: boolean;
}

// ─── Store ───────────────────────────────────────────────

class KusmusStore {
  // App-level state
  isAuthenticated: boolean = false;
  isInitialized: boolean = false;
  currentScreen: KusmusScreen = 'dashboard';

  // Active persona
  activePersona: ActivePersona = 'default';

  // System health (updated by polling service)
  systemHealth: SystemHealth = {
    cpuUsage: 0,
    memoryUsed: 0,
    memoryTotal: 0,
    storageUsed: 0,
    storageFree: 0,
    batteryLevel: 100,
    isCharging: false,
    isWifi: false,
    npuAvailable: false,
  };

  // First-run flag
  hasCompletedOnboarding: boolean = false;

  // Onboarding Tutorial steps: 0 = not started, 1 = Pal switcher, 2 = Document upload, 3 = Companion active, 4 = complete
  tutorialStep: number = 0;

  // Sovereignty Settings
  allowMobileDataSync: boolean = false;

  // Skills
  installedSkills: string[] = [];

  constructor() {
    makeAutoObservable(this);

    makePersistable(this, {
      name: 'KusmusStore',
      properties: [
        'activePersona',
        'hasCompletedOnboarding',
        'tutorialStep',
        'installedSkills',
        'allowMobileDataSync',
      ],
      storage: AsyncStorage,
    });
  }

  // ─── Actions ─────────────────────────────────────────

  setTutorialStep(step: number) {
    runInAction(() => {
      this.tutorialStep = step;
    });
  }

  setAuthenticated(value: boolean) {
    runInAction(() => {
      this.isAuthenticated = value;
    });
  }

  setInitialized(value: boolean) {
    runInAction(() => {
      this.isInitialized = value;
    });
  }

  setCurrentScreen(screen: KusmusScreen) {
    runInAction(() => {
      this.currentScreen = screen;
    });
  }

  setActivePersona(persona: ActivePersona) {
    runInAction(() => {
      this.activePersona = persona;
    });
  }

  updateSystemHealth(health: Partial<SystemHealth>) {
    runInAction(() => {
      this.systemHealth = {...this.systemHealth, ...health};
    });
  }

  completeOnboarding() {
    runInAction(() => {
      this.hasCompletedOnboarding = true;
      this.tutorialStep = 1; // start tutorial immediately after onboarding slides
    });
  }

  toggleSkill(skillId: string) {
    runInAction(() => {
      if (this.installedSkills.includes(skillId)) {
        this.installedSkills = this.installedSkills.filter(
          id => id !== skillId,
        );
      } else {
        this.installedSkills.push(skillId);
      }
    });
  }

  setMobileDataSync(value: boolean) {
    runInAction(() => {
      this.allowMobileDataSync = value;
    });
  }

  /**
   * Check if Hive conditions are met:
   * - Device is charging
   * - Connected to WiFi
   * - User has opted in
   */
  get canRunHive(): boolean {
    const hasNetwork =
      this.systemHealth.isWifi ||
      (this.allowMobileDataSync && !this.systemHealth.isWifi);
    return this.systemHealth.isCharging && hasNetwork;
  }

  /**
   * Memory pressure indicator (0-1, higher = more pressure).
   */
  get memoryPressure(): number {
    if (this.systemHealth.memoryTotal === 0) return 0;
    return this.systemHealth.memoryUsed / this.systemHealth.memoryTotal;
  }
}

export const kusmusStore = new KusmusStore();
