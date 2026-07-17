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
    // 1. Check for pure markdown python block first (SLM natural output)
    const pythonBlockRegex = /```python\s*\n([\s\S]*?)\n```/i;
    const pythonBlockMatch = text.match(pythonBlockRegex);

    // 2. Try to find json block inside markdown fences or free-standing braces
    let jsonContent = '';
    const codeBlockRegex = /```(?:json)?\s*(\{[\s\S]*?"call"\s*:\s*".*?"[\s\S]*?\})\s*```/i;
    const codeBlockMatch = text.match(codeBlockRegex);
    const looseRegex = /(\{[\s\S]*?"call"\s*:\s*".*?"[\s\S]*?\})/i;
    const looseMatch = text.match(looseRegex);

    if (pythonBlockMatch) {
      jsonContent = JSON.stringify({
        call: 'python_interpreter',
        params: { code: pythonBlockMatch[1].trim() }
      });
    } else if (codeBlockMatch) {
      jsonContent = codeBlockMatch[1];
    } else if (looseMatch) {
      jsonContent = looseMatch[1];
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
        result = await skillRunner.runSkill(skillName, params);
      } catch (runErr: any) {
        console.error(`[SkillInterceptor] Skill execution failed:`, runErr);
        result = {
          success: false,
          error: runErr?.message || String(runErr),
        };
      }

      // If it was a hidden JSON format, remove it. If it was a natural python block, leave it visible!
      if (!pythonBlockMatch) {
        if (codeBlockMatch) {
          cleanedText = cleanedText.replace(codeBlockMatch[0], '');
        } else if (looseMatch) {
          cleanedText = cleanedText.replace(looseMatch[0], '');
        }
      }
      
      cleanedText = cleanedText.replace(/\n\n+/g, '\n\n').trim();

      let systemConsoleOutput = '';
      if (result.success) {
        systemConsoleOutput = `\n\n**Console Output:**\n\`\`\`text\n${typeof result.data === 'object' ? JSON.stringify(result.data, null, 2) : String(result.data)}\n\`\`\``;
      } else {
        systemConsoleOutput = `\n\n**Execution Error:**\n\`\`\`text\n${result.error}\n\`\`\``;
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
