/**
 * KUSMUS V1.0 — Linguistic Store
 * Tracks the "Learning" progress of new languages and dialects.
 * Integrates with the Kus_org curation logic.
 */
import {makeAutoObservable, runInAction} from 'mobx';
import {makePersistable} from 'mobx-persist-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface LanguageProgress {
  id: string;
  name: string;
  goldSamples: number;
  silverSamples: number;
  targetSamples: number;
  status: 'learning' | 'ready' | 'stable';
  lastUpdated: string;
}

class LinguisticStore {
  // Current learning queue
  languages: LanguageProgress[] = [
    {
      id: 'en-NG',
      name: 'Nigerian English',
      goldSamples: 450,
      silverSamples: 1200,
      targetSamples: 500,
      status: 'learning',
      lastUpdated: new Date().toISOString(),
    },
    {
      id: 'pcm',
      name: 'Nigerian Pidgin',
      goldSamples: 210,
      silverSamples: 850,
      targetSamples: 500,
      status: 'learning',
      lastUpdated: new Date().toISOString(),
    },
    {
      id: 'yo',
      name: 'Yoruba',
      goldSamples: 85,
      silverSamples: 300,
      targetSamples: 500,
      status: 'learning',
      lastUpdated: new Date().toISOString(),
    },
  ];

  isLearningActive: boolean = false;
  currentAuditSample: string | null = null;

  constructor() {
    makeAutoObservable(this);

    makePersistable(this, {
      name: 'KusmusLinguisticStore',
      properties: ['languages'],
      storage: AsyncStorage,
    });
  }

  // ─── Actions ─────────────────────────────────────────

  updateProgress(langId: string, goldDelta: number, silverDelta: number) {
    runInAction(() => {
      const lang = this.languages.find(l => l.id === langId);
      if (lang) {
        lang.goldSamples += goldDelta;
        lang.silverSamples += silverDelta;
        lang.lastUpdated = new Date().toISOString();

        if (lang.goldSamples >= lang.targetSamples) {
          lang.status = 'ready';
        }
      }
    });
  }

  setLearningActive(active: boolean) {
    runInAction(() => {
      this.isLearningActive = active;
    });
  }

  setCurrentAuditSample(sample: string | null) {
    runInAction(() => {
      this.currentAuditSample = sample;
    });
  }

  get learnedLanguagesCount(): number {
    return this.languages.filter(
      l => l.status === 'ready' || l.status === 'stable',
    ).length;
  }

  get totalGoldSamples(): number {
    return this.languages.reduce((sum, l) => sum + l.goldSamples, 0);
  }
}

export const linguisticStore = new LinguisticStore();
