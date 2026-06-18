import Config from 'react-native-config';

// The KUSMUS Node is the only authorized endpoint
const LOCAL_NODE = Config.KUSMUS_SERVER_URL || 'http://10.0.2.2:5000';

export const urls = {
  hfApiBase: 'https://huggingface.co/api',
  hfWebBase: 'https://huggingface.co',
  // HuggingFace API endpoints (required for model discovery & download)
  modelsList: () => `${urls.hfApiBase}/models`,
  modelTree: (modelId: string) => `${urls.hfApiBase}/models/${modelId}/tree/main`,
  modelSpecs: (modelId: string) => `${urls.hfApiBase}/models/${modelId}`,
  modelWebPage: (modelId: string) => `${urls.hfWebBase}/${modelId}`,

  // Model file download
  modelDownloadFile: (modelId: string, filename: string) =>
    `https://huggingface.co/${modelId}/resolve/main/${filename}`,

  // Benchmark & Feedback are now SOVEREIGN (Local Only)
  benchmarkSubmit: () => `${LOCAL_NODE}/api/v1/submit`,
  feedbackSubmit: () => `${LOCAL_NODE}/feedback`,
};
