import type {Pal} from '../types/pal';
import type {Model} from './types';
import {generateFinalSystemPrompt} from './palshub-template-parser';
import {personaStore, KUSMUS_TOOL_INSTRUCTIONS_FULL, KUSMUS_TOOL_INSTRUCTIONS_ANALYST} from '../kusmus/store/PersonaStore';
import {intelligenceStore} from '../kusmus/store/IntelligenceStore';

export interface SystemPromptDependencies {
  pal?: Pal | null;
  model?: Model | null;
  needsPython?: boolean;
}

/**
 * Resolves the system prompt based on priority:
 * 1. Pal's system prompt (with parameter rendering if needed)
 * 2. Fallback to model's chat template system prompt
 * 3. Empty string if neither exists
 */
export function resolveSystemPrompt(
  dependencies: SystemPromptDependencies,
): string {
  const {pal, model} = dependencies;

  let basePrompt = '';

  // Priority 1: Pal's system prompt
  if (pal?.systemPrompt) {
    if (pal.parameters && Object.keys(pal.parameters).length > 0) {
      basePrompt = generateFinalSystemPrompt(pal.systemPrompt, pal.parameters);
    } else {
      basePrompt = pal.systemPrompt;
    }
  } else if (personaStore.activeSystemPrompt) {
    // Priority 2: Kusmus active system prompt
    // KUSMUS V1.0: Parse it using Pal template engine so historical personas inherit PocketPal's dynamic capabilities
    if (pal?.parameters && Object.keys(pal.parameters).length > 0) {
      basePrompt = generateFinalSystemPrompt(personaStore.activeSystemPrompt, pal.parameters);
    } else {
      basePrompt = personaStore.activeSystemPrompt;
    }
  } else if (model?.chatTemplate?.systemPrompt) {
    // Priority 3: Model's chat template system prompt
    basePrompt = model.chatTemplate.systemPrompt;
  }

  // ─── KUSMUS V1.0 LOCAL ENVIRONMENT & CAPABILITIES ───
  if (dependencies.needsPython) {
    if (pal?.name?.toLowerCase() === 'emu' || personaStore.activePersonaId === 'emu') {
      basePrompt += `\n\n${KUSMUS_TOOL_INSTRUCTIONS_ANALYST}`;
    } else {
      basePrompt += `\n\n${KUSMUS_TOOL_INSTRUCTIONS_FULL}`;
    }
  } else {
    basePrompt += `
[RULES]
1. Be polite and objective. Do not refuse requests or get defensive.`;
  }

  // Note: Market Intelligence and other dynamic context should be injected into the USER prompt 
  // rather than the system prompt. Changing the system prompt invalidates the entire KV cache 
  // for all 500+ tokens of KUSMUS_TOOL_INSTRUCTIONS_FULL, destroying TTFT.

  return basePrompt.trim();
}

/**
 * Resolves system prompt and formats it as a system message array
 * Returns empty array if no system prompt is available
 */
export function resolveSystemMessages(
  dependencies: SystemPromptDependencies,
): Array<{role: 'system'; content: string}> {
  const systemPrompt = resolveSystemPrompt(dependencies);

  if (!systemPrompt.trim()) {
    return [];
  }

  return [
    {
      role: 'system' as const,
      content: systemPrompt,
    },
  ];
}
