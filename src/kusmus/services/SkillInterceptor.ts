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
    // 1. Try to find json block inside markdown fences or free-standing braces
    let jsonContent = '';
    
    // Check markdown code blocks first
    const codeBlockRegex = /```(?:json)?\s*(\{[\s\S]*?"call"\s*:\s*".*?"[\s\S]*?\})\s*```/i;
    const codeBlockMatch = text.match(codeBlockRegex);
    
    if (codeBlockMatch) {
      jsonContent = codeBlockMatch[1];
    } else {
      // Fallback: search for first brace to last brace containing "call"
      const looseRegex = /(\{[\s\S]*?"call"\s*:\s*".*?"[\s\S]*?\})/i;
      const looseMatch = text.match(looseRegex);
      if (looseMatch) {
        jsonContent = looseMatch[1];
      }
    }

    if (!jsonContent) {
      return {hasAction: false, originalText: text, cleanedText: text};
    }

    let cleanedText = text;

    try {
      const toolCall = JSON.parse(jsonContent.trim());
      const skillName = toolCall.call;
      const params = toolCall.params || {};

      console.log(`[SkillInterceptor] Detected: ${skillName}`, params);

      let result: SkillResult;
      try {
        // Execute the skill via the runner
        result = await skillRunner.runSkill(skillName, params);
      } catch (runErr: any) {
        console.error(`[SkillInterceptor] Skill execution failed:`, runErr);
        result = {
          success: false,
          error: runErr?.message || String(runErr),
        };
      }

      // Remove the code block or raw JSON from display text
      if (codeBlockMatch) {
        cleanedText = cleanedText.replace(codeBlockMatch[0], '');
      } else {
        cleanedText = cleanedText.replace(jsonContent, '');
      }
      
      cleanedText = cleanedText.replace(/\n\n+/g, '\n\n').trim();

      let systemConsoleOutput = '';
      if (result.success) {
        systemConsoleOutput = `\n\n[Console Output]\n${typeof result.data === 'object' ? JSON.stringify(result.data, null, 2) : String(result.data)}`;
      } else {
        systemConsoleOutput = `\n\n[KUSMUS Exec Error] Failed to run ${skillName}: ${result.error}`;
      }

      return {
        hasAction: true,
        skillName,
        params,
        result,
        originalText: text,
        cleanedText: cleanedText.trim() + systemConsoleOutput,
      };
    } catch (e) {
      console.warn('[SkillInterceptor] Failed to parse tool call:', e, 'Content was:', jsonContent);
      return {hasAction: false, originalText: text, cleanedText: text};
    }
  }
}

export const skillInterceptor = new SkillInterceptor();
