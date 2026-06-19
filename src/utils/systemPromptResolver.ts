import type {Pal} from '../types/pal';
import type {Model} from './types';
import {generateFinalSystemPrompt} from './palshub-template-parser';
import {personaStore} from '../kusmus/store/PersonaStore';
import {intelligenceStore} from '../kusmus/store/IntelligenceStore';

export interface SystemPromptDependencies {
  pal?: Pal | null;
  model?: Model | null;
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

  // Priority 3: Empty string
  const finalPrompt = (() => {
    if (!pal) {
      let basePrompt = personaStore.activeSystemPrompt;

      // Append Market Intelligence if available
      const trend = intelligenceStore.marketTrend;
      if (trend) {
        basePrompt += `\n\nCURRENT MARKET INTELLIGENCE:\nStatus: ${trend.status} | Signal: ${trend.score}\nS&P 500: ${trend.sp500_change}%`;
      }

      return basePrompt;
    }

    // Priority 1: Pal's system prompt
    if (pal?.systemPrompt) {
      // Check if the pal has parameters that need rendering
      if (pal.parameters && Object.keys(pal.parameters).length > 0) {
        return generateFinalSystemPrompt(pal.systemPrompt, pal.parameters);
      } else {
        return pal.systemPrompt;
      }
    }

    // Priority 2: Model's chat template system prompt
    if (model?.chatTemplate?.systemPrompt) {
      return model.chatTemplate.systemPrompt;
    }

    return '';
  })();

  if (finalPrompt.trim()) {
    return finalPrompt + '\n\nAlways format mathematical formulas, equations, and calculations using standard human writing notation (e.g. 5 + 5 = 10, clean fractions, and standard symbols), avoiding unrendered raw formatting or code representation unless specifically requested.';
  }
  return '';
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
