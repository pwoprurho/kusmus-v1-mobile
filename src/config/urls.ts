import Config from 'react-native-config';

// The KUSMUS Node is the only authorized endpoint
const LOCAL_NODE = Config.KUSMUS_SERVER_URL || 'http://10.0.2.2:5000';

export const urls = {
  // Model management (only triggered during explicit user download)
  modelDownloadFile: (modelId: string, filename: string) =>
    `https://huggingface.co/${modelId}/resolve/main/${filename}`,

  // Benchmark & Feedback are now SOVEREIGN (Local Only)
  benchmarkSubmit: () => `${LOCAL_NODE}/api/v1/submit`,
  feedbackSubmit: () => `${LOCAL_NODE}/feedback`,
};
