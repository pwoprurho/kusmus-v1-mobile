import {Model, ModelOrigin} from '../../utils/types';
import {chatTemplates} from '../../utils/chat';
import {defaultCompletionParams} from '../../utils/completionSettingsVersions';
import {KusmusModel} from './elite7Models';

export const ALL_MINILM_L6_V2_EMBEDDING: KusmusModel = {
  id: 'nomic-ai/all-MiniLM-L6-v2-GGUF/all-MiniLM-L6-v2.Q8_0.gguf',
  author: 'nomic-ai',
  repo: 'all-MiniLM-L6-v2-GGUF',
  name: 'AgentKusmus Embedding (MiniLM L6 v2 Q8)',
  type: 'Llama',
  capabilities: ['embeddings' as any],
  size: 23000000,
  params: 22000000,
  isDownloaded: false,
  downloadUrl: 'https://huggingface.co/leliuga/all-MiniLM-L6-v2-GGUF/resolve/main/all-MiniLM-L6-v2.Q8_0.gguf',
  hfUrl: 'https://huggingface.co/leliuga/all-MiniLM-L6-v2-GGUF',
  progress: 0,
  filename: 'all-MiniLM-L6-v2.Q8_0.gguf',
  isLocal: false,
  origin: ModelOrigin.PRESET,
  kusmusMeta: {
    kusmusRole: 'embedding',
    roleDescription: 'Dedicated Tiny Embedding Model for ultra-fast RAG ingestion.',
    priority: 0,
    minRAM_GB: 0.1,
  },
  defaultChatTemplate: {...chatTemplates.llama3},
  chatTemplate: chatTemplates.llama3,
  defaultCompletionSettings: {
    ...defaultCompletionParams,
    n_predict: 1,
    temperature: 0,
  },
  completionSettings: {
    ...defaultCompletionParams,
    n_predict: 1,
    temperature: 0,
  },
  defaultStopWords: [],
  stopWords: [],
  supportsThinking: false,
  hfModelFile: {
    rfilename: 'all-MiniLM-L6-v2.Q8_0.gguf',
    url: 'https://huggingface.co/nomic-ai/all-MiniLM-L6-v2-GGUF/resolve/main/all-MiniLM-L6-v2.Q8_0.gguf',
    size: 23000000,
    canFitInStorage: true,
  },
};
