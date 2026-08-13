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
import {personaStore} from '../store/PersonaStore';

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

      const sessionPath = `${RNFS.DocumentDirectoryPath}/dispatcher_kv_cache.bin`;
      const sessionExists = await RNFS.exists(sessionPath);
      
      if (sessionExists) {
        console.log('[Dispatcher] Loading KV cache state from disk...');
        try {
          await this.context.loadSession(sessionPath);
        } catch (e) {
          console.warn('[Dispatcher] Failed to load session, resetting.', e);
        }
      } else {
        console.log('[Dispatcher] Creating initial KV cache state...');
        // Run a dummy completion to evaluate and cache the system prompt
        await this.context.completion({
          prompt: `[INST] ${DISPATCHER_SYSTEM_PROMPT}\n\nUSER INPUT: "`,
          n_predict: 1,
          temperature: 0.1
        });
        try {
          await this.context.saveSession(sessionPath);
          console.log('[Dispatcher] KV cache state saved to disk.');
        } catch (e) {
          console.warn('[Dispatcher] Failed to save session.', e);
        }
      }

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
        // Hand off to the appropriate Persona
        const validPersonas = ['rurho', 'onos', 'ogoro', 'oke', 'omo', 'emu', 'ejiro'];
        if (validPersonas.includes(response.route)) {
          const ReactNativeHapticFeedback = require('react-native-haptic-feedback').default;
          ReactNativeHapticFeedback.trigger('selection', {
            enableVibrateFallback: true,
            ignoreAndroidSystemSettings: false,
          });
          console.log(`[Dispatcher] Switching active persona to: ${response.route}`);
          await personaStore.setPersona(response.route);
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
