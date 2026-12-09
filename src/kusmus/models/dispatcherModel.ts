/**
 * KUSMUS V1.0 — Resident Dispatcher Model
 * Qwen 2.5 0.5B — Always loaded, handles routing and quick classification.
 */
import {Model, ModelOrigin} from '../../utils/types';
import {chatTemplates} from '../../utils/chat';
import {defaultCompletionParams} from '../../utils/completionSettingsVersions';

import {KusmusModel} from './elite7Models';

/**
 * The Resident Dispatcher — Qwen 2.5 0.5B
 *
 * This model is always loaded in memory and acts as the KUSMUS "brain stem":
 * - Intent classification (determines which Elite 7 model to activate)
 * - Quick one-shot replies that don't need a specialist
 * - System prompt interpretation
 * - Persona routing decisions
 *
 * At ~350MB, it fits comfortably alongside any Elite 7 model.
 */
export const GEMMA_3_1B_DISPATCHER: KusmusModel = {
  id: 'bartowski/google_gemma-3-1b-it-GGUF/google_gemma-3-1b-it-Q4_K_M.gguf',
  author: 'Google',
  repo: 'google_gemma-3-1b-it-GGUF',
  name: 'AgentKusmus Dispatcher (Gemma 3 1B)',
  type: 'Gemma',
  capabilities: ['instructions', 'multilingual', 'reasoning'],
  size: 850000000,
  params: 1000000000,
  isDownloaded: false,
  downloadUrl: 'https://huggingface.co/bartowski/google_gemma-3-1b-it-GGUF/resolve/main/google_gemma-3-1b-it-Q4_K_M.gguf',
  hfUrl: 'https://huggingface.co/bartowski/google_gemma-3-1b-it-GGUF',
  progress: 0,
  filename: 'google_gemma-3-1b-it-Q4_K_M.gguf',
  isLocal: false,
  origin: ModelOrigin.PRESET,
  kusmusMeta: {
    kusmusRole: 'dispatcher',
    roleDescription: 'Resident Dispatcher. Handles routing, intent classification, and quick responses.',
    priority: 0,
    minRAM_GB: 1,
  },
  defaultChatTemplate: {...chatTemplates.gemmaIt},
  chatTemplate: chatTemplates.gemmaIt,
  defaultCompletionSettings: {
    ...defaultCompletionParams,
    n_predict: 1024,
    temperature: 0.1,
    penalty_repeat: 1.1,
  },
  completionSettings: {
    ...defaultCompletionParams,
    n_predict: 1024,
    temperature: 0.1,
    penalty_repeat: 1.1,
  },
  defaultStopWords: ['<end_of_turn>'],
  stopWords: ['<end_of_turn>'],
  supportsThinking: false,
  hfModelFile: {
    rfilename: 'google_gemma-3-1b-it-Q4_K_M.gguf',
    url: 'https://huggingface.co/bartowski/google_gemma-3-1b-it-GGUF/resolve/main/google_gemma-3-1b-it-Q4_K_M.gguf',
    size: 850000000,
    canFitInStorage: true,
  },
};

export const QWEN_25_CODER_05B_DISPATCHER: KusmusModel = {
  id: 'Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/qwen2.5-coder-0.5b-instruct-q4_k_m.gguf',
  author: 'Qwen',
  repo: 'Qwen2.5-Coder-0.5B-Instruct-GGUF',
  name: 'AgentKusmus Dispatcher (Qwen 2.5 Coder 0.5B)',
  type: 'Qwen',
  capabilities: ['instructions', 'multilingual', 'reasoning'],
  size: 491400064,
  params: 500000000,
  isDownloaded: false,
  downloadUrl: 'https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/resolve/main/qwen2.5-coder-0.5b-instruct-q4_k_m.gguf',
  hfUrl: 'https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF',
  progress: 0,
  filename: 'qwen2.5-coder-0.5b-instruct-q4_k_m.gguf',
  isLocal: false,
  origin: ModelOrigin.PRESET,
  kusmusMeta: {
    kusmusRole: 'dispatcher',
    roleDescription: 'Resident Dispatcher. Handles routing, intent classification, and quick responses.',
    priority: 0,
    minRAM_GB: 0.5,
  },
  defaultChatTemplate: {...chatTemplates.qwen},
  chatTemplate: chatTemplates.qwen,
  defaultCompletionSettings: {
    ...defaultCompletionParams,
    n_predict: 1024,
    temperature: 0.1,
    penalty_repeat: 1.1,
  },
  completionSettings: {
    ...defaultCompletionParams,
    n_predict: 1024,
    temperature: 0.1,
    penalty_repeat: 1.1,
  },
  defaultStopWords: ['<|im_end|>'],
  stopWords: ['<|im_end|>'],
  supportsThinking: false,
  hfModelFile: {
    rfilename: 'qwen2.5-coder-0.5b-instruct-q4_k_m.gguf',
    url: 'https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/resolve/main/qwen2.5-coder-0.5b-instruct-q4_k_m.gguf',
    size: 491400064,
    canFitInStorage: true,
  },
};

export const DISPATCHER_MODEL: KusmusModel = {
  ...GEMMA_3_1B_DISPATCHER,
};

export function setDispatcherModel(modelType: 'gemma' | 'qwen') {
  const source = modelType === 'qwen' ? QWEN_25_CODER_05B_DISPATCHER : GEMMA_3_1B_DISPATCHER;
  Object.assign(DISPATCHER_MODEL, source);
}

/**
 * System prompt for the dispatcher.
 * Classifies user intent and routes to the appropriate Elite 7 model.
 */
export const DISPATCHER_SYSTEM_PROMPT = `You are AgentKus Dispatcher, a routing intelligence.
Classify the user's intent and return ONLY a JSON response.

Available personas:
- "rurho": Python programming, software engineering, backend scripting, algorithms, and data workflows.
- "agentkus": Multi-step system coordination and explicit device/calendar actions.
- "oke": Local documents, knowledge ingestion, and retrieval-augmented generation (RAG).
- "ejiro": Science education, experiments, and scientific explanations.
- "ogoro": Presentations, slide structure, and communication.
- "omo": General conversation and everyday assistance.
- "emu": Budgeting, financial analysis, and calculations.
- "mudi": Image understanding, camera vision, and OCR.

Do not route ordinary web research to a specialist. For external material, prefer user-provided URLs/documents and local RAG ingestion.
Respond with ONLY:
{"route": "<persona_id>", "confidence": <0.0-1.0>, "reason": "<brief_reason>"}`;

/**
 * Storage budget constants.
 */
export const STORAGE_BUDGET = {
  /** Total app storage ceiling in bytes (5 GB) */
  TOTAL_CEILING_BYTES: 5 * 1024 * 1024 * 1024, // 5,368,709,120
  /** Reserved for dispatcher model */
  DISPATCHER_RESERVED_BYTES: 900 * 1024 * 1024, // 900 MB buffer
  /** Reserved for app binary + data */
  APP_RESERVED_BYTES: 200 * 1024 * 1024, // 200 MB
} as const;

/**
 * Available budget for Elite 7 models.
 */
export const ELITE_BUDGET_BYTES =
  STORAGE_BUDGET.TOTAL_CEILING_BYTES -
  STORAGE_BUDGET.DISPATCHER_RESERVED_BYTES -
  STORAGE_BUDGET.APP_RESERVED_BYTES;
