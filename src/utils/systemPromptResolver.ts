import type {Pal} from '../types/pal';
import type {Model} from './types';
import {generateFinalSystemPrompt} from './palshub-template-parser';
import {personaStore} from '../kusmus/store/PersonaStore';
import {intelligenceStore} from '../kusmus/store/IntelligenceStore';
import {getToolIdsForPersona, getToolPromptCatalog} from '../kusmus/skills/registry';

export interface SystemPromptDependencies {
  pal?: Pal | null;
  model?: Model | null;
  /** Active specialist ID; controls both prompt injection and runtime tool permissions. */
  personaId?: string;
  /** Backward-compatible explicit request to enable tools for a supported persona. */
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

  // Inject only the active specialist's tools. General chat stays lightweight.
  const personaId = dependencies.personaId || pal?.name?.toLowerCase() || personaStore.activePersonaId;
  const toolIds = getToolIdsForPersona(personaId);
  if (toolIds.length > 0) {
    basePrompt += `

[LOCAL SPECIALIST TOOLS]
You may execute at most one tool for this user request. Use only an exact tool ID
listed below and provide every required argument with the correct type.
Call format:
\`\`\`json
{"call":"tool_id","params":{"argument":"value"}}
\`\`\`
After receiving the tool result, provide the user with a concise final answer.
Do not claim success unless the tool result confirms it.

${getToolPromptCatalog(personaId)}`;
  } else {
    basePrompt += `
[RULES]
Be polite, objective, and answer directly. Do not invent tool capabilities.`;
  }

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
