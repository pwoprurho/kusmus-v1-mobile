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

  // 3. Llama 3.2 3B — General Business Strategist
  {
    id: 'bartowski/Llama-3.2-3B-Instruct-GGUF/Llama-3.2-3B-Instruct-Q6_K.gguf',
    author: 'bartowski',
    repo: 'Llama-3.2-3B-Instruct-GGUF',
    name: 'Llama 3.2 3B — Strategist',
    type: 'Llama',
    capabilities: ['instructions', 'summarization', 'rewriting'],
    size: 2643853856,
    params: 3212749888,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q6_K.gguf',
    hfUrl: 'https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF',
    progress: 0,
    filename: 'Llama-3.2-3B-Instruct-Q6_K.gguf',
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
      rfilename: 'Llama-3.2-3B-Instruct-Q6_K.gguf',
      url: 'https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q6_K.gguf',
      size: 2643853856,
      oid: '47d12cf8883aaa6a6cd0b47975cc026980a3af9d',
      lfs: {
        oid: '1771887c15fc3d327cfee6fd593553b2126e88834bf48eae50e709d3f70dd998',
        size: 2643853856,
        pointerSize: 135,
      },
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'strategist',
      roleDescription:
        'General Business Strategist. Market analysis, competitive intelligence, and strategic planning for business growth.',
      priority: 3,
      minRAM_GB: 3,
    },
  },

  // 4. Phi-4 Mini — The Analyst (Math/Logic Specialist)
  {
    id: 'bartowski/Phi-4-mini-instruct-GGUF/Phi-4-mini-instruct-Q4_K_M.gguf',
    author: 'bartowski',
    repo: 'Phi-4-mini-instruct-GGUF',
    name: 'Phi-4 Mini — Analyst',
    type: 'Phi',
    capabilities: ['reasoning', 'code', 'math', 'multilingual'],
    size: 2424620000,
    params: 3800000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/bartowski/Phi-4-mini-instruct-GGUF/resolve/main/Phi-4-mini-instruct-Q4_K_M.gguf',
    hfUrl: 'https://huggingface.co/bartowski/Phi-4-mini-instruct-GGUF',
    progress: 0,
    filename: 'Phi-4-mini-instruct-Q4_K_M.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: {...chatTemplates.phi3},
    chatTemplate: chatTemplates.phi3,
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
    defaultStopWords: ['<|end|>'],
    stopWords: ['<|end|>'],
    hfModelFile: {
      rfilename: 'Phi-4-mini-instruct-Q4_K_M.gguf',
      url: 'https://huggingface.co/bartowski/Phi-4-mini-instruct-GGUF/resolve/main/Phi-4-mini-instruct-Q4_K_M.gguf',
      size: 2400000000,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'analyst',
      roleDescription:
        'The Analyst — Math/Logic Specialist. Financial modeling, data analysis, and logical reasoning with code generation.',
      priority: 4,
      minRAM_GB: 3,
    },
  },

  // 5. Gemma 4 E4B — Creative/Brand Manager (Nigerian Context Specialist)
  {
    id: 'google/gemma-4-e4b-it-GGUF/gemma-4-e4b-it-Q4_K_M.gguf',
    author: 'google',
    repo: 'gemma-4-e4b-it-GGUF',
    name: 'Gemma 4 E4B — Creative',
    type: 'Gemma',
    capabilities: ['questionAnswering', 'summarization', 'reasoning'],
    size: 2640000000,
    params: 4000000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/google/gemma-4-e4b-it-GGUF/resolve/main/gemma-4-e4b-it-Q4_K_M.gguf',
    hfUrl: 'https://huggingface.co/google/gemma-4-e4b-it-GGUF',
    progress: 0,
    filename: 'gemma-4-e4b-it-Q4_K_M.gguf',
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
      rfilename: 'gemma-4-e4b-it-Q4_K_M.gguf',
      url: 'https://huggingface.co/google/gemma-4-e4b-it-GGUF/resolve/main/gemma-4-e4b-it-Q4_K_M.gguf',
      size: 2640000000,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'creative',
      roleDescription:
        'Creative/Brand Manager — Nigerian Context Specialist. Multi-tone brand writing, cultural adaptation, and content strategy for West African markets.',
      priority: 5,
      minRAM_GB: 3,
    },
  },

  // 6. Ministral 3B — Conversational Specialist
  {
    id: 'bartowski/Ministral-3B-Instruct-GGUF/Ministral-3B-Instruct-Q4_K_M.gguf',
    author: 'bartowski',
    repo: 'Ministral-3B-Instruct-GGUF',
    name: 'Ministral 3B — Conversational',
    type: 'Mistral',
    capabilities: ['instructions', 'roleplay', 'multilingual'],
    size: 2410000000,
    params: 3000000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/bartowski/Ministral-3B-Instruct-GGUF/resolve/main/Ministral-3B-Instruct-Q4_K_M.gguf',
    hfUrl: 'https://huggingface.co/bartowski/Ministral-3B-Instruct-GGUF',
    progress: 0,
    filename: 'Ministral-3B-Instruct-Q4_K_M.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: {...chatTemplates.qwen25}, // Mistral uses similar chatml
    chatTemplate: chatTemplates.qwen25,
    defaultCompletionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.7,
      radius: undefined, // removed unused
    } as any,
    completionSettings: {
      ...defaultCompletionParams,
      n_predict: 500,
      temperature: 0.7,
    },
    defaultStopWords: ['</s>'],
    stopWords: ['</s>'],
    hfModelFile: {
      rfilename: 'Ministral-3B-Instruct-Q4_K_M.gguf',
      url: 'https://huggingface.co/bartowski/Ministral-3B-Instruct-GGUF/resolve/main/Ministral-3B-Instruct-Q4_K_M.gguf',
      size: 2410000000,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'conversational',
      roleDescription:
        'Conversational Specialist. Natural dialogue, empathetic responses, and human-like conversation flow for client interactions.',
      priority: 6,
      minRAM_GB: 3,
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
  // 9. Dolphin-Phi 2.7B — Uncensored Specialist (Unlocked via Premium Key)
  {
    id: 'bartowski/dolphin-2_6-phi-2-GGUF/dolphin-2_6-phi-2-Q8_0.gguf',
    author: 'bartowski',
    repo: 'dolphin-2_6-phi-2-GGUF',
    name: 'Dolphin-Phi 2.7B — Uncensored',
    type: 'Phi',
    size: 2960000000,
    params: 2780000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/bartowski/dolphin-2_6-phi-2-GGUF/resolve/main/dolphin-2_6-phi-2-Q8_0.gguf',
    hfUrl: 'https://huggingface.co/bartowski/dolphin-2_6-phi-2-GGUF',
    progress: 0,
    filename: 'dolphin-2_6-phi-2-Q8_0.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: chatTemplates.phi3,
    chatTemplate: chatTemplates.phi3,
    defaultCompletionSettings: {
      ...defaultCompletionParams,
      n_predict: 600,
      temperature: 0.7,
    },
    completionSettings: {
      ...defaultCompletionParams,
      n_predict: 600,
      temperature: 0.7,
    },
    defaultStopWords: ['<|im_end|>', '<|endoftext|>'],
    stopWords: ['<|im_end|>', '<|endoftext|>'],
    hfModelFile: {
      rfilename: 'dolphin-2_6-phi-2-Q8_0.gguf',
      url: 'https://huggingface.co/bartowski/dolphin-2_6-phi-2-GGUF/resolve/main/dolphin-2_6-phi-2-Q8_0.gguf',
      size: 2960000000,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'uncensored_phi',
      roleDescription:
        'Uncensored Assistant (Premium). Complete creative writing, zero alignment filters, raw system prompts.',
      priority: 9,
      minRAM_GB: 3,
    },
  },
  // 10. Dolphin-Llama3 8B — Enterprise Uncensored (Unlocked via Premium Key)
  {
    id: 'bartowski/dolphin-2.9-llama3-8b-GGUF/dolphin-2.9-llama3-8b-Q4_K_M.gguf',
    author: 'bartowski',
    repo: 'dolphin-2.9-llama3-8b-GGUF',
    name: 'Dolphin-Llama3 8B — Uncensored',
    type: 'Llama',
    size: 4850000000,
    params: 8030000000,
    isDownloaded: false,
    downloadUrl:
      'https://huggingface.co/bartowski/dolphin-2.9-llama3-8b-GGUF/resolve/main/dolphin-2.9-llama3-8b-Q4_K_M.gguf',
    hfUrl: 'https://huggingface.co/bartowski/dolphin-2.9-llama3-8b-GGUF',
    progress: 0,
    filename: 'dolphin-2.9-llama3-8b-Q4_K_M.gguf',
    isLocal: false,
    origin: ModelOrigin.PRESET,
    defaultChatTemplate: chatTemplates.llama3,
    chatTemplate: chatTemplates.llama3,
    defaultCompletionSettings: {
      ...defaultCompletionParams,
      n_predict: 800,
      temperature: 0.8,
    },
    completionSettings: {
      ...defaultCompletionParams,
      n_predict: 800,
      temperature: 0.8,
    },
    defaultStopWords: ['<|im_end|>', '<|endoftext|>'],
    stopWords: ['<|im_end|>', '<|endoftext|>'],
    hfModelFile: {
      rfilename: 'dolphin-2.9-llama3-8b-Q4_K_M.gguf',
      url: 'https://huggingface.co/bartowski/dolphin-2.9-llama3-8b-GGUF/resolve/main/dolphin-2.9-llama3-8b-Q4_K_M.gguf',
      size: 4850000000,
      canFitInStorage: true,
    },
    kusmusMeta: {
      kusmusRole: 'uncensored_llama',
      roleDescription:
        'Enterprise Uncensored Intelligence (Premium). High-fidelity reasoning, raw logical processing.',
      priority: 10,
      minRAM_GB: 8,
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
