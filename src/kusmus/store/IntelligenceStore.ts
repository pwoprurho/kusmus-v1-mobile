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
  marketTicker: string = 'SPY';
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
      properties: ['marketTrend', 'marketTicker', 'serverUrl', 'installedPackages'],
      storage: AsyncStorage,
    });
  }

  // ─── Actions ─────────────────────────────────────────

  setServerUrl(url: string) {
    runInAction(() => {
      this.serverUrl = url;
    });
  }

  setMarketTicker(ticker: string) {
    runInAction(() => {
      this.marketTicker = ticker;
    });
    this.refreshMarketTrend();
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
      // Fetch user-selected ticker directly from Yahoo Finance API
      const response = await axios.get(`https://query1.finance.yahoo.com/v8/finance/chart/${this.marketTicker || 'SPY'}`, {
        timeout: 8000,
      });
      
      const result = response.data.chart.result[0];
      const currentPrice = result.meta.regularMarketPrice;
      const previousClose = result.meta.chartPreviousClose;
      
      const changePercent = ((currentPrice - previousClose) / previousClose) * 100;
      
      let status: 'BULLISH' | 'BEARISH' | 'NEUTRAL' = 'NEUTRAL';
      if (changePercent > 0.25) status = 'BULLISH';
      else if (changePercent < -0.25) status = 'BEARISH';
      
      // Calculate a score between -100 and 100 based on percentage change
      let score = Math.round(changePercent * 50);
      score = Math.max(-100, Math.min(100, score));

      runInAction(() => {
        this.marketTrend = {
          score,
          status,
          sp500_change: Number(changePercent.toFixed(2)),
          timestamp: new Date().toISOString(),
        };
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
      const start = Date.now();
      const response = await axios.get(`${nodeUrl}/api/tags`, {timeout: 5000});
      const latency = Date.now() - start;
      runInAction(() => {
        this.nodeHealth = {
          online: response.status === 200,
          models: response.data.models?.map((m: any) => m.name) || [],
          latency_ms: latency,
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
