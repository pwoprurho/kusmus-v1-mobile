import Config from 'react-native-config';

// The KUSMUS Node is the only authorized endpoint
const LOCAL_NODE = Config.KUSMUS_SERVER_URL || 'http://10.0.2.2:5000';

// HuggingFace domain constant used by PalStore and other modules
export const HF_DOMAIN = 'https://huggingface.co';

export const urls = {
  // HuggingFace API endpoints (required for model discovery & download)
  modelsList: () => `https://huggingface.co/api/models`,
  modelTree: (modelId: string) =>
    `https://huggingface.co/api/models/${modelId}/tree/main`,
  modelSpecs: (modelId: string) =>
    `https://huggingface.co/api/models/${modelId}`,
  modelWebPage: (modelId: string) =>
    `https://huggingface.co/${modelId}`,

  // Model file download
  modelDownloadFile: (modelId: string, filename: string) =>
    `https://huggingface.co/${modelId}/resolve/main/${filename}`,

  // Benchmark & Feedback are now SOVEREIGN (Local Only)
  benchmarkSubmit: () => `${LOCAL_NODE}/api/v1/submit`,
  feedbackSubmit: () => `${LOCAL_NODE}/feedback`,
};
