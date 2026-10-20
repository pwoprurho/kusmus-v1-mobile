/**
 * KUSMUS — Unified Brain (Zero-Hop Architecture)
 *
 * Gemma 4 2B is the single on-device model. It handles intent, persona
 * behaviour, tools, vision and chat in ONE inference pass. No secondary
 * dispatcher model is loaded, which removes the ~8s routing hop per
 * message and saves ~0.5–0.9 GB of RAM.
 *
 * Persona "routing" is done by a zero-cost keyword heuristic that only
 * swaps the system prompt — the underlying model stays the same.
 */
import type {Model} from '../../utils/types';

export const UNIFIED_BRAIN_MODEL_ID =
  'HauhauCS/Gemma-4-E2B-Uncensored-HauhauCS-Aggressive/Gemma-4-E2B-Uncensored-HauhauCS-Aggressive-IQ3_M.gguf';

function getModelStore(): any {
  // Lazy require avoids circular imports (store <-> kusmus services)
  return require('../../store').modelStore;
}

/** Returns the Gemma 4 model entry from the store, if registered. */
export function getUnifiedBrainModel(): Model | undefined {
  const modelStore = getModelStore();
  return modelStore?.models?.find?.((m: Model) => m.id === UNIFIED_BRAIN_MODEL_ID);
}

/**
 * Unified mode is active when Gemma 4 is the selected brain (even while it
 * is still downloading) or is already present on disk.
 */
export function isUnifiedBrainMode(): boolean {
  const modelStore = getModelStore();
  if (!modelStore) {
    return false;
  }
  if (modelStore.activeModelId === UNIFIED_BRAIN_MODEL_ID) {
    return true;
  }
  return !!getUnifiedBrainModel()?.isDownloaded;
}
