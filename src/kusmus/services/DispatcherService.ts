/**
 * KUSMUS V1.0 — Dispatcher Service
 * Manages the "always-loaded" Qwen 2.5 0.5B model for intent routing.
 */
import {initLlama, LlamaContext} from 'llama.rn';
import {
  DISPATCHER_MODEL,
  DISPATCHER_SYSTEM_PROMPT,
} from '../models/dispatcherModel';
import {brainHubStore} from '../store/BrainHubStore';
import {modelStore} from '../../store';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {rufloOrchestrator, AgentRole} from './RufloOrchestrator';

export interface DispatchResponse {
  route: string;
  confidence: number;
  reason: string;
}

class DispatcherService {
  private context: LlamaContext | null = null;
  private isInitializing: boolean = false;

  getContext(): LlamaContext | null {
    return this.context;
  }

  /**
   * Initialize the Dispatcher context.
   * Should be called after the dispatcher model is confirmed to be on disk.
   */
  async initialize(): Promise<void> {
    if (this.context || this.isInitializing) return;

    try {
      this.isInitializing = true;
      brainHubStore.setDispatcherStatus('loading');

      const modelPath = await modelStore.getModelFullPath(DISPATCHER_MODEL);
      const exists = await RNFS.exists(modelPath);

      if (!exists) {
        console.warn('[Dispatcher] Model file not found at:', modelPath);
        brainHubStore.setDispatcherStatus('idle');
        this.isInitializing = false;
        return;
      }

      // Initialize a dedicated context for the dispatcher
      // We use minimal resources (low context window, 4 threads)
      this.context = await initLlama({
        model: modelPath,
        n_ctx: 1024,
        n_threads: 4,
        n_gpu_layers: 0, // Dispatcher runs on CPU to save VRAM for Elite 7
      });

      console.log('[Dispatcher] Successfully initialized');
      brainHubStore.setDispatcherStatus('active');
    } catch (error) {
      console.error('[Dispatcher] Initialization failed:', error);
      brainHubStore.setDispatcherStatus('error');
    } finally {
      this.isInitializing = false;
    }
  }

  /**
   * Classify user intent using the Dispatcher model.
   */
  async classifyIntent(userInput: string): Promise<DispatchResponse | null> {
    if (!this.context) {
      await this.initialize();
    }
    if (!this.context) return null;

    try {
      const prompt = `[INST] ${DISPATCHER_SYSTEM_PROMPT}\n\nUSER INPUT: "${userInput}" [/INST]`;

      const result = await this.context.completion({
        prompt,
        n_predict: 150,
        temperature: 0.1,
        stop: ['<|im_end|>', '}', ']'],
      });

      // Cleanup result to extract JSON
      const text = result.text.trim();
      const jsonMatch = text.match(/\{.*\}/s);

      if (jsonMatch) {
        const response = JSON.parse(jsonMatch[0]) as DispatchResponse;
        
        // Hand off to Ruflo Orchestrator if a specialized route is found
        if (['Brand', 'Finance', 'Technical'].includes(response.route)) {
          const ReactNativeHapticFeedback = require('react-native-haptic-feedback').default;
          ReactNativeHapticFeedback.trigger('selection', {
            enableVibrateFallback: true,
            ignoreAndroidSystemSettings: false,
          });
          await rufloOrchestrator.dispatchTask(response.route as AgentRole, userInput);
        }

        return response;
      }

      return null;
    } catch (error) {
      console.error('[Dispatcher] Classification failed:', error);
      return null;
    }
  }

  /**
   * Release the dispatcher context to free memory.
   */
  async release(): Promise<void> {
    if (this.context) {
      await this.context.release();
      this.context = null;
      brainHubStore.setDispatcherStatus('idle');
    }
  }
}

export const dispatcherService = new DispatcherService();
