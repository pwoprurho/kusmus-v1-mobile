/**
 * KUSMUS V1.0 — Skill Interceptor
 * Detects and intercepts tool calls in AI responses.
 */
import {skillRunner, SkillResult} from './SkillRunner';
import {getSkillById} from '../skills/registry';

export interface InterceptionResult {
  hasAction: boolean;
  skillName?: string;
  params?: any;
  result?: SkillResult;
  originalText: string;
  cleanedText: string;
}


function extractToolCall(text: string): {raw: string; parsed: any} | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidates = fenced ? [fenced[1].trim()] : [];
  // Also support a raw JSON object emitted without a markdown fence.
  const start = text.indexOf('{');
  if (start >= 0) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          candidates.push(text.slice(start, i + 1));
          break;
        }
      }
    }
  }
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed.call === 'string') return {raw: candidate, parsed};
    } catch {}
  }
  return null;
}

function validateToolArguments(skill: any, params: any): string | null {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    return 'Tool arguments must be a JSON object.';
  }
  const schema = skill.schema?.parameters;
  if (!schema || schema.type !== 'object') return 'This tool has no valid parameter schema.';
  for (const key of schema.required || []) {
    if (params[key] === undefined || params[key] === null) {
      return `Missing required argument: ${key}`;
    }
  }
  for (const [key, value] of Object.entries(params)) {
    const property = schema.properties?.[key];
    if (!property) return `Unknown argument: ${key}`;
    if (property.type === 'string' && typeof value !== 'string') return `Argument '${key}' must be a string.`;
    if (property.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) return `Argument '${key}' must be a finite number.`;
    if (property.type === 'integer' && (typeof value !== 'number' || !Number.isInteger(value))) return `Argument '${key}' must be an integer.`;
    if (property.type === 'boolean' && typeof value !== 'boolean') return `Argument '${key}' must be a boolean.`;
    if (property.type === 'object' && (!value || typeof value !== 'object' || Array.isArray(value))) return `Argument '${key}' must be an object.`;
    if (property.type === 'array' && !Array.isArray(value)) return `Argument '${key}' must be an array.`;
    if (property.type === 'array' && property.items?.type) {
      const validItem = (item: any) => property.items.type === 'string'
        ? typeof item === 'string'
        : property.items.type === 'number'
          ? typeof item === 'number' && Number.isFinite(item)
          : property.items.type === 'integer'
            ? typeof item === 'number' && Number.isInteger(item)
            : property.items.type === 'boolean'
              ? typeof item === 'boolean'
              : true;
      if (!(value as any[]).every(validItem)) return `Items in argument '${key}' must be of type ${property.items.type}.`;
    }
    if (property.enum && !property.enum.includes(value as string)) return `Argument '${key}' must be one of: ${property.enum.join(', ')}.`;
    if (typeof value === 'number' && property.minimum !== undefined && value < property.minimum) return `Argument '${key}' must be at least ${property.minimum}.`;
    if (typeof value === 'number' && property.maximum !== undefined && value > property.maximum) return `Argument '${key}' must be no greater than ${property.maximum}.`;
  }
  return null;
}

class SkillInterceptor {
  /**
   * Process a message text to check for embedded tool calls.
   * Looks for JSON patterns like {"call": "...", "params": {...}}
   */
  async intercept(text: string, allowedSkillIds?: string[]): Promise<InterceptionResult> {
    // Convert explicit Python fences into the registered Python tool call.
    const pythonBlockRegex = /```python\s*\n([\s\S]*?)\n```/i;
    const pythonBlockMatch = text.match(pythonBlockRegex);
    const extracted = extractToolCall(text);
    let toolCall: any = null;
    if (pythonBlockMatch) {
      toolCall = {call: 'python_interpreter', params: {code: pythonBlockMatch[1].trim()}};
    } else if (extracted) {
      toolCall = extracted.parsed;
    }
    if (!toolCall) {
      return {hasAction: false, originalText: text, cleanedText: text};
    }
    let cleanedText = text;

    try {
      const skillName = toolCall.call;
      const params = toolCall.params || {};
      const skill = getSkillById(skillName);
      let result: SkillResult;

      if (allowedSkillIds && !allowedSkillIds.includes(skillName)) {
        result = {success: false, error: `Tool '${skillName}' is not available to this specialist or the tool execution budget has been used. Provide a final answer or ask the user to continue.`};
      } else if (!skill || !skill.isInstalled) {
        result = {success: false, error: `Tool '${skillName}' is not registered or is not installed.`};
      } else {
        const validationError = validateToolArguments(skill, params);
        if (validationError) {
          result = {success: false, error: validationError};
        } else {
          const {diagnosticLogger} = require('./DiagnosticLoggerService');
          diagnosticLogger.logInfo('SkillInterceptor', `Executing tool: ${skillName}`, params);
          try {
            result = await skillRunner.runSkill(skillName, params);
          } catch (runErr: any) {
            diagnosticLogger.logBreak('SkillInterceptor', `Skill '${skillName}' crashed: ${runErr?.message || String(runErr)}`);
            result = {success: false, error: runErr?.message || String(runErr)};
          }
        }
      }

      // If it was a hidden JSON format, convert it to a visible python block so the user and LLM can see the code
      if (!pythonBlockMatch && extracted) {
        let extractedCode = params.code || '';
        if (extractedCode) {
          const visibleBlock = `\`\`\`python\n${extractedCode}\n\`\`\``;
          cleanedText = cleanedText.replace(extracted.raw, visibleBlock);
        } else {
          // If no code is present, just remove the JSON
          cleanedText = cleanedText.replace(extracted.raw, '');
        }
      }
      
      cleanedText = cleanedText.replace(/\n\n+/g, '\n\n').trim();

      let plotImagePath: string | undefined = undefined;
      let plotBase64: string | undefined = undefined;
      let diagnosticLogs: string[] = [];
      let fileAttachmentPaths: string[] = [];

      let cleanedData = result.data;
      if (typeof result.data === 'string') {
        let textData = result.data;

        // Extract base64 URI first
        const b64Match = textData.match(/\[PLOT_BASE64_DATA\](data:image\/png;base64,[A-Za-z0-9+/=]+)/);
        if (b64Match) {
          plotBase64 = b64Match[1].trim();
          textData = textData.replace(/\[PLOT_BASE64_DATA\]data:image\/png;base64,[A-Za-z0-9+/=]+\n?/, '').trim();
        }

        // Extract file URI
        const plotMatch = textData.match(/\[PLOT_IMAGE_PATH\]([^\n]+)/);
        if (plotMatch) {
          plotImagePath = plotMatch[1].trim();
          textData = textData.replace(/\[PLOT_IMAGE_PATH\][^\n]+\n?/, '').trim();
        }

        // Extract file attachments
        const fileMatches = textData.match(/\[FILE_ATTACHMENT_PATH\]([^\n]+)/g);
        if (fileMatches) {
          fileAttachmentPaths = fileMatches.map(m => m.replace('[FILE_ATTACHMENT_PATH]', '').trim());
          textData = textData.replace(/\[FILE_ATTACHMENT_PATH\][^\n]+\n?/g, '').trim();
        }

        // Extract diagnostic logs
        const diagMatches = textData.match(/\[PLOT_DIAGNOSTIC\]([^\n]+)/g);
        if (diagMatches) {
          diagnosticLogs = diagMatches.map(m => m.replace('[PLOT_DIAGNOSTIC]', '').trim());
          textData = textData.replace(/\[PLOT_DIAGNOSTIC\][^\n]+\n?/g, '').trim();
        }

        // Prefer file URI for fast native rendering with Fresco, fallback to base64 URI
        result.plotImagePath = plotImagePath || plotBase64;
        result.plotFilePath = plotImagePath;
        result.plotBase64 = plotBase64;
        result.fileAttachmentPaths = fileAttachmentPaths;
        (result as any).diagnosticLogs = diagnosticLogs;

        // Filter out warning noise lines from python output to prevent context bloat
        cleanedData = textData
          .split('\n')
          .filter(line => !line.includes('DeprecationWarning') && !line.includes('Warning:'))
          .join('\n')
          .trim();
        result.data = cleanedData;
      }

      let systemConsoleOutput = '';
      if (result.success) {
        const outputText = typeof cleanedData === 'object' ? JSON.stringify(cleanedData, null, 2) : String(cleanedData).trim();
        const displayOutput = outputText || (result.plotImagePath ? 'Plot generated successfully.' : 'Code executed successfully.');
        systemConsoleOutput = `\n\n**Console Output:**\n\`\`\`text\n${displayOutput}\n\`\`\``;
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
      console.warn('[SkillInterceptor] Failed to parse tool call:', e, 'Content was:', extracted?.raw || text);
      return {hasAction: false, originalText: text, cleanedText: text};
    }
  }
}

export const skillInterceptor = new SkillInterceptor();
