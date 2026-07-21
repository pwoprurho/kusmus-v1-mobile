/**
 * KUSMUS V1.0 — Intelligence Store
 * Manages global market trends and sovereign node telemetry.
 */
import {makeAutoObservable, runInAction} from 'mobx';
import {makePersistable} from 'mobx-persist-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Config from 'react-native-config';

// ─── Types ───────────────────────────────────────────────

export interface MarketTrend {
  score: number; // -100 to 100
  status: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  sp500_change: number;
  timestamp: string;
}

export interface NodeHealth {
  online: boolean;
  models: string[];
  latency_ms: number;
  error?: string;
}

// ─── Store ───────────────────────────────────────────────

class IntelligenceStore {
  // Market Intelligence
  marketTrend: MarketTrend | null = null;
  isMarketLoading: boolean = false;

  // Sovereign Intelligence
  nodeHealth: NodeHealth | null = null;
  isNodeLoading: boolean = false;

  // Python Environment Packages Info
  installedPackages: string[] = [
    'numpy', 'matplotlib', 'pandas', 'seaborn', 'scipy', 'scikit-learn',
    'statsmodels', 'sympy', 'networkx', 'tabulate', 'Pillow',
    'docx', 'pptx', 'openpyxl', 'xlrd', 'pdfplumber', 'reportlab',
    'requests', 'bs4', 'urllib3', 'youtube_transcript_api', 'yfinance',
    'sys', 'os', 'math', 'time', 'json', 're', 'pytz', 'pyyaml', 'markdown', 'chardet'
  ];

  // Configuration: Strictly Local Sovereign Node
  serverUrl: string = Config.KUSMUS_SERVER_URL || 'http://10.0.2.2:5000';

  constructor() {
    makeAutoObservable(this);

    makePersistable(this, {
      name: 'KusmusIntelligenceStore',
      properties: ['marketTrend', 'serverUrl', 'installedPackages'],
      storage: AsyncStorage,
    });
  }

  // ─── Actions ─────────────────────────────────────────

  setServerUrl(url: string) {
    runInAction(() => {
      this.serverUrl = url;
    });
  }

  /**
   * Fetch latest market trend from the Kusmus server.
   */
  async refreshMarketTrend() {
    if (this.isMarketLoading) return;

    runInAction(() => {
      this.isMarketLoading = true;
    });

    try {
      const response = await axios.get(`${this.serverUrl}/api/market/trend`, {
        timeout: 8000,
      });
      runInAction(() => {
        this.marketTrend = response.data;
      });
    } catch (error) {
      console.warn('[IntelligenceStore] Market refresh failed:', error);
    } finally {
      runInAction(() => {
        this.isMarketLoading = false;
      });
    }
  }

  /**
   * Fetch sovereign node health.
   */
  async refreshNodeHealth(nodeUrl: string) {
    if (this.isNodeLoading) return;

    runInAction(() => {
      this.isNodeLoading = true;
    });

    try {
      // In a real scenario, this would call the server proxy to ping the node
      // For now, we simulate the health check logic
      const response = await axios.get(`${nodeUrl}/api/tags`, {timeout: 5000});
      runInAction(() => {
        this.nodeHealth = {
          online: response.status === 200,
          models: response.data.models?.map((m: any) => m.name) || [],
          latency_ms: 120, // Simulated latency
        };
      });
    } catch (error) {
      runInAction(() => {
        this.nodeHealth = {
          online: false,
          models: [],
          latency_ms: 0,
          error: 'Node unreachable',
        };
      });
    } finally {
      runInAction(() => {
        this.isNodeLoading = false;
      });
    }
  }

  /**
   * Log session data for Context-Mode persistence.
   */
  addSessionLog(data: string) {
    console.log('[IntelligenceStore] Session log entry:', data.substring(0, 100));
  }

  setInstalledPackages(packages: string[]) {
    runInAction(() => {
      this.installedPackages = packages;
    });
  }
}

export const intelligenceStore = new IntelligenceStore();
