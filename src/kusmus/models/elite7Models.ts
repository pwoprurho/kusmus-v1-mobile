/**
 * KUSMUS V1.0 — Elite 7 Model Suite Definitions
 * Curated lightweight edge models optimized for 7GB RAM mobile environments.
 */
import {Model, ModelOrigin} from '../../utils/types';
import {chatTemplates} from '../../utils/chat';
import {defaultCompletionParams} from '../../utils/completionSettingsVersions';

// ─── Metadata Interfaces ───────────────────────────────────

export interface KusmusModelMeta {
  kusmusRole: string; // executive, speedster, strategist, tutor, conversational, analyst, vision
  roleDescription: string;
  priority: number; // load priority
  minRAM_GB: number;
}

export type KusmusModel = Model & {
  kusmusMeta: KusmusModelMeta;
};

// ─── Elite 7 Model Definitions ──────────────────────────

export const ELITE_7_MODELS: KusmusModel[] = [
  // 1. Gemma 2 2B — Assistant (General & Creative Specialist)
  {
    id: 'bartowski/gemma-2-2b-it-GGUF/gemma-2-2b-it-Q4_K_M.gguf',
    author: 'bartowski',
    repo: 'gemma-2-2b-it-GGUF',
    name: 'Gemma 2 2B — Assistant',
    type: 'Gemma',
    capabilities: ['questionAnswering', 'summarization', 'reasoning'],
    size: 1708582752,
    params: 2600000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/bartowski/gemma-2-2b-it-GGUF/resolve/main/gemma-2-2b-it-Q4_K_M.gguf',
    hfUrl: 'https://huggingface.co/bartowski/gemma-2-2b-it-GGUF',
    progress: 0,
    filename: 'gemma-2-2b-it-Q4_K_M.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: {...chatTemplates.gemmaIt},
    chatTemplate: chatTemplates.gemmaIt,
    defaultCompletionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.7,
      penalty_repeat: 1.0,
    },
    completionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.7,
      penalty_repeat: 1.0,
    },
    defaultStopWords: ['<end_of_turn>'],
    stopWords: ['<end_of_turn>'],
    supportsMultimodal: true,
    defaultProjectionModel: 'ggml-org/SmolVLM-500M-Instruct-GGUF/mmproj-SmolVLM-500M-Instruct-Q8_0.gguf',
    compatibleProjectionModels: ['ggml-org/SmolVLM-500M-Instruct-GGUF/mmproj-SmolVLM-500M-Instruct-Q8_0.gguf'],
    hfModelFile: {
      rfilename: 'gemma-2-2b-it-Q4_K_M.gguf',
      url: 'https://huggingface.co/bartowski/gemma-2-2b-it-GGUF/resolve/main/gemma-2-2b-it-Q4_K_M.gguf',
      size: 1708582752,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'conversational',
      roleDescription:
        'Conversational Specialist — Assistant. Multi-tone writing, cultural adaptation, and empathetic chat companion.',
      priority: 1,
      minRAM_GB: 2,
    },
  },

  // 2. Qwen 2.5 Coder 1.5B — Tutor (Math/Logic Specialist)
  {
    id: 'Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf',
    author: 'Qwen',
    repo: 'Qwen2.5-Coder-1.5B-Instruct-GGUF',
    name: 'Qwen 2.5 Coder 1.5B — Tutor',
    type: 'Qwen',
    capabilities: ['reasoning', 'code', 'math'],
    size: 1117320768,
    params: 1540000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/main/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf',
    hfUrl: 'https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF',
    progress: 0,
    filename: 'qwen2.5-coder-1.5b-instruct-q4_k_m.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: {...chatTemplates.qwen25},
    chatTemplate: chatTemplates.qwen25,
    defaultCompletionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.1,
    },
    completionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.1,
    },
    defaultStopWords: ['<|im_end|>', '<|endoftext|>'],
    stopWords: ['<|im_end|>', '<|endoftext|>'],
    hfModelFile: {
      rfilename: 'qwen2.5-coder-1.5b-instruct-q4_k_m.gguf',
      url: 'https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/main/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf',
      size: 1117320768,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'tutor',
      roleDescription:
        'Tutor — Technical, academic, and code-based learning assistant. Direct script and math guidance.',
      priority: 2,
      minRAM_GB: 2,
    },
  },

  // 3. IBM Granite 3.0 — The Analyst (Corporate & Logic Specialist)
  {
    id: 'bartowski/granite-3.0-3b-a800m-instruct-GGUF/granite-3.0-3b-a800m-instruct-Q4_K_M.gguf',
    author: 'bartowski',
    repo: 'granite-3.0-3b-a800m-instruct-GGUF',
    name: 'IBM Granite 3.0 — Analyst',
    type: 'Granite',
    capabilities: ['instructions', 'reasoning', 'code'],
    size: 2059355712,
    params: 3000000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/bartowski/granite-3.0-3b-a800m-instruct-GGUF/resolve/main/granite-3.0-3b-a800m-instruct-Q4_K_M.gguf',
    hfUrl:
      'https://huggingface.co/bartowski/granite-3.0-3b-a800m-instruct-GGUF',
    progress: 0,
    filename: 'granite-3.0-3b-a800m-instruct-Q4_K_M.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: {...chatTemplates.qwen25},
    chatTemplate: chatTemplates.qwen25,
    defaultCompletionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.3,
    },
    completionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.3,
    },
    defaultStopWords: ['<|endoftext|>'],
    stopWords: ['<|endoftext|>'],
    hfModelFile: {
      rfilename: 'granite-3.0-3b-a800m-instruct-Q4_K_M.gguf',
      url: 'https://huggingface.co/bartowski/granite-3.0-3b-a800m-instruct-GGUF/resolve/main/granite-3.0-3b-a800m-instruct-Q4_K_M.gguf',
      size: 2059355712,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'analyst',
      roleDescription:
        'The Analyst — Math/Logic Specialist. Enterprise document analysis, compliance checking, structured data extraction.',
      priority: 3,
      minRAM_GB: 2,
    },
  },

  // 4. SmolVLM 500M — Vision Specialist (Multi-modal offline image/camera analyzer)
  {
    id: 'ggml-org/SmolVLM-500M-Instruct-GGUF/SmolVLM-500M-Instruct-Q8_0.gguf',
    author: 'ggml-org',
    repo: 'SmolVLM-500M-Instruct-GGUF',
    name: 'SmolVLM 500M — Vision',
    type: 'SmolVLM',
    capabilities: ['questionAnswering', 'vision'],
    size: 436806912,
    params: 500000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF/resolve/main/SmolVLM-500M-Instruct-Q8_0.gguf',
    hfUrl: 'https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF',
    progress: 0,
    filename: 'SmolVLM-500M-Instruct-Q8_0.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: chatTemplates.smolLM,
    chatTemplate: chatTemplates.smolLM,
    defaultCompletionSettings: {
      ...defaultCompletionParams,
      n_predict: 400,
      temperature: 0.2,
    },
    completionSettings: {
      ...defaultCompletionParams,
      n_predict: 400,
      temperature: 0.2,
    },
    defaultStopWords: ['<|im_end|>', '<|endoftext|>'],
    stopWords: ['<|im_end|>', '<|endoftext|>'],
    hfModelFile: {
      rfilename: 'SmolVLM-500M-Instruct-Q8_0.gguf',
      url: 'https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF/resolve/main/SmolVLM-500M-Instruct-Q8_0.gguf',
      size: 436806912,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'vision',
      roleDescription:
        'Vision Specialist — Offline Image Analyzer. Handles multi-modal inputs, OCR, and crop disease detection.',
      priority: 4,
      minRAM_GB: 2,
    },
  },
];

/**
 * Quick lookup map: role → model
 */
export const ELITE_BY_ROLE = ELITE_7_MODELS.reduce(
  (acc, model) => {
    acc[model.kusmusMeta.kusmusRole] = model;
    return acc;
  },
  {} as Record<string, KusmusModel>,
);

/**
 * Get all model IDs for the Elite 7 (for filtering in the main store).
 */
export const ELITE_7_IDS = ELITE_7_MODELS.map(m => m.id);
