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
    return finalPrompt + '\n\nAlways format all mathematical, scientific, and physics formulas, equations, and calculations (including advanced equations like Einstein\'s general relativity field equations, Newton\'s law of universal gravitation, etc.) in a standard human-readable writing format (e.g., G_μν + Λ g_μν = (8πG / c^4) T_μν, F = G * (m1 * m2) / r^2, using standard inline symbols and Greek letters as they would appear in standard text or publications), completely avoiding raw code representation or unrendered LaTeX syntax unless specifically requested.';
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
