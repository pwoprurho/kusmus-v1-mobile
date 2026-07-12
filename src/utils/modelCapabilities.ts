/**
 * Model capability detection functions
 */

export interface ModelCapabilities {
  hasVision: boolean;
  hasAudio: boolean;
  hasVideo: boolean;
}

/**
 * Returns capabilities for a given model based on name, ID, or fallback settings.
 */
export function getModelCapabilities(
  modelName?: string,
  modelId?: string,
  multimodalEnabled?: boolean
): ModelCapabilities {
  const nameLower = (modelName || '').toLowerCase();
  const idLower = (modelId || '').toLowerCase();

  const hasVision =
    !!multimodalEnabled ||
    nameLower.includes('vision') ||
    nameLower.includes('llava') ||
    nameLower.includes('vl') ||
    idLower.includes('vision') ||
    idLower.includes('llava') ||
    idLower.includes('vl');

  const hasAudio =
    nameLower.includes('audio') ||
    nameLower.includes('whisper') ||
    idLower.includes('audio') ||
    idLower.includes('whisper');

  const hasVideo =
    nameLower.includes('video') ||
    idLower.includes('video');

  return {
    hasVision,
    hasAudio,
    hasVideo,
  };
}
