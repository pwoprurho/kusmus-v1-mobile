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
import {isUnifiedBrainMode} from './unifiedBrain';

const VALID_PERSONAS = ['rurho', 'onos', 'ogoro', 'oke', 'omo', 'emu', 'ejiro'];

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

    // Unified Brain: Gemma 4 handles routing itself — never load a 2nd model.
    if (isUnifiedBrainMode()) {
      console.log('[Dispatcher] Unified Brain active (Gemma 4). Skipping separate dispatcher model.');
      brainHubStore.setDispatcherStatus('idle');
      return;
    }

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
        n_batch: 512,
        cache_type_k: 'q4_0',
        cache_type_v: 'q4_0',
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
        const { applyChatTemplate } = require('../../utils/chat');
        const dummyMessages = [
          { role: 'system', content: DISPATCHER_SYSTEM_PROMPT },
          { role: 'user', content: " " },
        ];
        const formattedDummy = await applyChatTemplate(dummyMessages, DISPATCHER_MODEL, this.context);
        const dummyPrompt = typeof formattedDummy === 'string' ? formattedDummy : formattedDummy.prompt;

        await this.context.completion({
          prompt: dummyPrompt,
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
    // Unified Brain: zero-cost keyword routing (prompt swap only, same model)
    if (isUnifiedBrainMode()) {
      const route = await personaStore.dispatchToPersona(userInput);
      if (VALID_PERSONAS.includes(route) && route !== personaStore.activePersonaId) {
        await personaStore.setPersona(route);
      }
      return {route, confidence: 0.6, reason: 'unified-brain heuristic'};
    }

    if (!this.context) {
      await this.initialize();
    }
    if (!this.context) return null;

    try {
      const { applyChatTemplate } = require('../../utils/chat');
      const messages = [
        { role: 'system', content: DISPATCHER_SYSTEM_PROMPT },
        { role: 'user', content: userInput },
      ];
      const formatted = await applyChatTemplate(messages, DISPATCHER_MODEL, this.context);
      const prompt = typeof formatted === 'string' ? formatted : formatted.prompt;

      const result = await this.context.completion({
        prompt,
        n_predict: 150,
        temperature: 0.1,
        stop: DISPATCHER_MODEL.stopWords || ['<|im_end|>', '<end_of_turn>'],
      });

      // Cleanup result to extract JSON
      const text = result.text.trim();
      const jsonMatch = text.match(/\{.*\}/s);

      if (jsonMatch) {
        const response = JSON.parse(jsonMatch[0]) as DispatchResponse;
        // Hand off to the appropriate Persona
        if (VALID_PERSONAS.includes(response.route)) {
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
