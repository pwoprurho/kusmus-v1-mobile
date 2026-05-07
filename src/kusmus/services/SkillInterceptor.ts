/**
 * KUSMUS V1.0 — Skill Interceptor
 * Detects and intercepts tool calls in AI responses.
 */
import {skillRunner, SkillResult} from './SkillRunner';

export interface InterceptionResult {
  hasAction: boolean;
  skillName?: string;
  params?: any;
  result?: SkillResult;
  originalText: string;
  cleanedText: string;
}

class SkillInterceptor {
  /**
   * Process a message text to check for embedded tool calls.
   * Looks for JSON patterns like {"call": "...", "params": {...}}
   */
  async intercept(text: string): Promise<InterceptionResult> {
    // Regex to find JSON blocks with a "call" key
    const jsonRegex = /\{[\s\S]*?"call"\s*:\s*".*?"[\s\S]*?\}/g;
    const matches = [...text.matchAll(jsonRegex)];
    
    if (matches.length === 0) {
      return {hasAction: false, originalText: text, cleanedText: text};
    }

    // For V1.0, we intercept the first valid tool call
    const firstMatch = matches[0];
    let cleanedText = text;

    try {
      const toolCall = JSON.parse(firstMatch[0]);
      const skillName = toolCall.call;
      const params = toolCall.params || {};

      console.log(`[SkillInterceptor] Detected: ${skillName}`, params);

      // Execute the skill via the runner
      const result = await skillRunner.runSkill(skillName, params);

      // Remove the JSON from the text for cleaner UI display
      // We remove ALL detected JSON blocks to keep the chat clean
      matches.forEach(m => {
        cleanedText = cleanedText.replace(m[0], '');
      });
      cleanedText = cleanedText.replace(/\n\n+/g, '\n\n').trim();

      return {
        hasAction: true,
        skillName,
        params,
        result,
        originalText: text,
        cleanedText: cleanedText || `[KUSMUS] Executed ${skillName}...`,
      };
    } catch (e) {
      console.warn('[SkillInterceptor] Failed to parse/run tool call:', e);
      return {hasAction: false, originalText: text, cleanedText: text};
    }
  }
}

export const skillInterceptor = new SkillInterceptor();
