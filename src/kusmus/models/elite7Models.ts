/**
 * KUSMUS V1.0 — Elite 7 Model Definitions
 * GGUF model configurations for the Brain Hub.
 * These integrate with PocketPal's existing ModelStore.
 */
import {Model, ModelOrigin} from '../../utils/types';
import {chatTemplates} from '../../utils/chat';
import {defaultCompletionParams} from '../../utils/completionSettingsVersions';

/**
 * The Elite 7 — Specialized AI modules for KUSMUS.
 * Each model serves a distinct persona role.
 */

export interface KusmusModelMeta {
  /** KUSMUS persona role identifier */
  kusmusRole: string;
  /** Human-readable role description */
  roleDescription: string;
  /** Priority order (1 = highest) */
  priority: number;
  /** Recommended minimum RAM for this model */
  minRAM_GB: number;
}

/** Extended model type with KUSMUS metadata */
export type KusmusModel = Model & {
  kusmusMeta: KusmusModelMeta;
};

// ─── Elite 7 Model Definitions ──────────────────────────

export const ELITE_7_MODELS: KusmusModel[] = [
  // 1. Llama 3.2 1B — Executive Assistant (Tool Use Specialist)
  {
    id: 'hugging-quants/Llama-3.2-1B-Instruct-Q8_0-GGUF/llama-3.2-1b-instruct-q8_0.gguf',
    author: 'hugging-quants',
    repo: 'Llama-3.2-1B-Instruct-Q8_0-GGUF',
    name: 'Llama 3.2 1B — Executive',
    type: 'Llama',
    capabilities: ['instructions', 'summarization', 'rewriting'],
    size: 1321079200,
    params: 1235814432,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/hugging-quants/Llama-3.2-1B-Instruct-Q8_0-GGUF/resolve/main/llama-3.2-1b-instruct-q8_0.gguf',
    hfUrl:
      'https://huggingface.co/hugging-quants/Llama-3.2-1B-Instruct-Q8_0-GGUF',
    progress: 0,
    filename: 'llama-3.2-1b-instruct-q8_0.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: {...chatTemplates.llama32},
    chatTemplate: chatTemplates.llama32,
    defaultCompletionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.5,
    },
    completionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.5,
    },
    defaultStopWords: ['<|eot_id|>'],
    stopWords: ['<|eot_id|>'],
    hfModelFile: {
      rfilename: 'llama-3.2-1b-instruct-q8_0.gguf',
      url: 'https://huggingface.co/hugging-quants/Llama-3.2-1B-Instruct-Q8_0-GGUF/resolve/main/llama-3.2-1b-instruct-q8_0.gguf',
      size: 1321079200,
      oid: '4d5402369568f0bd157d8454270821341e833722',
      lfs: {
        oid: 'ba345c83bf5cc679c653b853c46517eea5a34f03ed2205449db77184d9ae62a9',
        size: 1321079200,
        pointerSize: 135,
      },
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'executive',
      roleDescription:
        'Executive Assistant — Tool Use Specialist. Handles intent routing, native action triggers, and structured tool-calling.',
      priority: 1,
      minRAM_GB: 2,
    },
  },

  // 2. SmolLM2 1.7B — Speedster Summarizer
  {
    id: 'bartowski/SmolLM2-1.7B-Instruct-GGUF/SmolLM2-1.7B-Instruct-Q8_0.gguf',
    author: 'bartowski',
    repo: 'SmolLM2-1.7B-Instruct-GGUF',
    name: 'SmolLM2 1.7B — Speedster',
    type: 'SmolLM',
    size: 1820414944,
    params: 1711376384,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/bartowski/SmolLM2-1.7B-Instruct-GGUF/resolve/main/SmolLM2-1.7B-Instruct-Q8_0.gguf',
    hfUrl: 'https://huggingface.co/bartowski/SmolLM2-1.7B-Instruct-GGUF',
    progress: 0,
    filename: 'SmolLM2-1.7B-Instruct-Q8_0.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: chatTemplates.smolLM,
    chatTemplate: chatTemplates.smolLM,
    defaultCompletionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.7,
    },
    completionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.7,
    },
    defaultStopWords: ['<|endoftext|>', '<|im_end|>'],
    stopWords: ['<|endoftext|>', '<|im_end|>'],
    supportsThinking: false,
    hfModelFile: {
      rfilename: 'SmolLM2-1.7B-Instruct-Q8_0.gguf',
      url: 'https://huggingface.co/bartowski/SmolLM2-1.7B-Instruct-GGUF/resolve/main/SmolLM2-1.7B-Instruct-Q8_0.gguf',
      size: 1820414944,
      oid: 'c06316819523138df0346459118248997dac5089',
      lfs: {
        oid: '0c6e8955788b1253f418c354a4bdc4cf507b8cfe49c48bb10c7c58ae713cfa2a',
        size: 1820414944,
        pointerSize: 135,
      },
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'speedster',
      roleDescription:
        'Speedster Summarizer. Ultra-fast document summarization, quick extraction, and real-time note condensation.',
      priority: 2,
      minRAM_GB: 2,
    },
  },

  // 3. Dolphin 3.0 Llama 3.2 1B — General Business Strategist
  {
    id: 'bartowski/Dolphin3.0-Llama3.2-1B-GGUF/Dolphin3.0-Llama3.2-1B-Q4_K_M.gguf',
    author: 'bartowski',
    repo: 'Dolphin3.0-Llama3.2-1B-GGUF',
    name: 'Dolphin 3.0 1B — Strategist',
    type: 'Llama',
    capabilities: ['instructions', 'summarization', 'rewriting'],
    size: 730000000,
    params: 1230000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/bartowski/Dolphin3.0-Llama3.2-1B-GGUF/resolve/main/Dolphin3.0-Llama3.2-1B-Q4_K_M.gguf',
    hfUrl: 'https://huggingface.co/bartowski/Dolphin3.0-Llama3.2-1B-GGUF',
    progress: 0,
    filename: 'Dolphin3.0-Llama3.2-1B-Q4_K_M.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: {...chatTemplates.llama32},
    chatTemplate: chatTemplates.llama32,
    defaultCompletionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.5,
    },
    completionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.5,
    },
    defaultStopWords: ['<|eot_id|>'],
    stopWords: ['<|eot_id|>'],
    hfModelFile: {
      rfilename: 'Dolphin3.0-Llama3.2-1B-Q4_K_M.gguf',
      url: 'https://huggingface.co/bartowski/Dolphin3.0-Llama3.2-1B-GGUF/resolve/main/Dolphin3.0-Llama3.2-1B-Q4_K_M.gguf',
      size: 730000000,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'strategist',
      roleDescription:
        'General Business Strategist. Market analysis, competitive intelligence, and strategic planning for business growth.',
      priority: 3,
      minRAM_GB: 2,
    },
  },

  // 4. Qwen 2.5 Coder 1.5B — The Analyst (Math/Logic Specialist)
  {
    id: 'Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf',
    author: 'Qwen',
    repo: 'Qwen2.5-Coder-1.5B-Instruct-GGUF',
    name: 'Qwen 2.5 Coder 1.5B — Analyst',
    type: 'Qwen2.5-Coder',
    capabilities: ['reasoning', 'code', 'math'],
    size: 1100000000,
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
      size: 1100000000,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'analyst',
      roleDescription:
        'The Analyst — Math/Logic Specialist. Financial modeling, data analysis, and logical reasoning with code generation.',
      priority: 4,
      minRAM_GB: 2,
    },
  },

  // 5. Gemma 2 2B — Creative/Brand Manager (Nigerian Context Specialist)
  {
    id: 'bartowski/gemma-2-2b-it-GGUF/gemma-2-2b-it-Q4_K_M.gguf',
    author: 'bartowski',
    repo: 'gemma-2-2b-it-GGUF',
    name: 'Gemma 2 2B — Creative',
    type: 'Gemma',
    capabilities: ['questionAnswering', 'summarization', 'reasoning'],
    size: 1600000000,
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
    hfModelFile: {
      rfilename: 'gemma-2-2b-it-Q4_K_M.gguf',
      url: 'https://huggingface.co/bartowski/gemma-2-2b-it-GGUF/resolve/main/gemma-2-2b-it-Q4_K_M.gguf',
      size: 1600000000,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'creative',
      roleDescription:
        'Creative/Brand Manager — Nigerian Context Specialist. Multi-tone brand writing, cultural adaptation, and content strategy for West African markets.',
      priority: 5,
      minRAM_GB: 2,
    },
  },

  // 6. Qwen 2.5 1.5B — Conversational Specialist
  {
    id: 'Qwen/Qwen2.5-1.5B-Instruct-GGUF/qwen2.5-1.5b-instruct-q4_k_m.gguf',
    author: 'Qwen',
    repo: 'Qwen2.5-1.5B-Instruct-GGUF',
    name: 'Qwen 2.5 1.5B — Conversational',
    type: 'Qwen2.5',
    capabilities: ['instructions', 'roleplay', 'multilingual'],
    size: 1000000000,
    params: 1540000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf',
    hfUrl: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF',
    progress: 0,
    filename: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: {...chatTemplates.qwen25},
    chatTemplate: chatTemplates.qwen25,
    defaultCompletionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.7,
    },
    completionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.7,
    },
    defaultStopWords: ['<|im_end|>', '<|endoftext|>'],
    stopWords: ['<|im_end|>', '<|endoftext|>'],
    hfModelFile: {
      rfilename: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
      url: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf',
      size: 1000000000,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'conversational',
      roleDescription:
        'Conversational Specialist. Natural dialogue, empathetic responses, and human-like conversation flow for client interactions.',
      priority: 6,
      minRAM_GB: 2,
    },
  },

  // 7. IBM Granite 3.0 — Corporate Data Specialist
  {
    id: 'ibm-granite/granite-3.0-3b-a800m-instruct-GGUF/granite-3.0-3b-a800m-instruct-Q4_K_M.gguf',
    author: 'ibm-granite',
    repo: 'granite-3.0-3b-a800m-instruct-GGUF',
    name: 'IBM Granite 3.0 — Corporate',
    type: 'Granite',
    capabilities: ['instructions', 'reasoning', 'code'],
    size: 2040000000,
    params: 3000000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/ibm-granite/granite-3.0-3b-a800m-instruct-GGUF/resolve/main/granite-3.0-3b-a800m-instruct-Q4_K_M.gguf',
    hfUrl:
      'https://huggingface.co/ibm-granite/granite-3.0-3b-a800m-instruct-GGUF',
    progress: 0,
    filename: 'granite-3.0-3b-a800m-instruct-Q4_K_M.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: {...chatTemplates.qwen25}, // Granite uses similar format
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
      url: 'https://huggingface.co/ibm-granite/granite-3.0-3b-a800m-instruct-GGUF/resolve/main/granite-3.0-3b-a800m-instruct-Q4_K_M.gguf',
      size: 2040000000,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'corporate',
      roleDescription:
        'Corporate Data Specialist. Enterprise document analysis, compliance checking, structured data extraction, and corporate report generation.',
      priority: 7,
      minRAM_GB: 3,
    },
  },
  // 8. SmolVLM 500M — Vision Specialist (Multi-modal offline image/camera analyzer)
  {
    id: 'ggml-org/SmolVLM-500M-Instruct-GGUF/SmolVLM-500M-Instruct-Q8_0.gguf',
    author: 'ggml-org',
    repo: 'SmolVLM-500M-Instruct-GGUF',
    name: 'SmolVLM 500M — Vision',
    type: 'SmolVLM',
    capabilities: ['questionAnswering', 'vision'],
    size: 500000000,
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
      size: 500000000,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'vision',
      roleDescription:
        'Vision Specialist — Offline Image Analyzer. Handles multi-modal inputs, OCR, and crop disease detection.',
      priority: 8,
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
