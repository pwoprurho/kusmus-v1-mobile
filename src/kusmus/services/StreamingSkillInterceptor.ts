/**
 * KUSMUS V1.0 — Streaming Skill Interceptor
 *
 * This class processes a stream of tokens from an LLM in real-time.
 * It identifies structured JSON tool calls, executes them, and yields
 * events for text, tool execution, and results.
 */
import {skillRunner, SkillResult} from './SkillRunner';

export type InterceptorEvent =
  | {type: 'text'; content: string}
  | {type: 'tool_detected'}
  | {type: 'tool_aborted'}
  | {type: 'tool_start'; skillName: string; params: any}
  | {type: 'tool_result'; skillName: string; result: SkillResult}
  | {type: 'error'; message: string};

export class StreamingSkillInterceptor {
  private buffer = '';
  private inToolCall = false;
  private toolCallBuffer = '';
  private braceCount = 0;

  async *feed(token: string): AsyncGenerator<InterceptorEvent> {
    if (this.inToolCall) {
      for (let i = 0; i < token.length; i++) {
        const char = token[i];
        this.toolCallBuffer += char;
        if (char === '{') this.braceCount++;
        if (char === '}') this.braceCount--;

        if (this.braceCount === 0) {
          const jsonString = this.toolCallBuffer;
          this.inToolCall = false;
          this.toolCallBuffer = '';

          try {
            const toolCall = JSON.parse(jsonString);
            if (toolCall.call && typeof toolCall.call === 'string') {
              const skillName = toolCall.call;
              const params = toolCall.params || {};

              yield {type: 'tool_start', skillName, params};

              const result = await skillRunner.runSkill(skillName, params);
              yield {type: 'tool_result', skillName, result};
            } else {
              yield {type: 'tool_aborted'};
              yield {type: 'text', content: jsonString};
            }
          } catch (e) {
            console.warn('[StreamingSkillInterceptor] Failed to parse JSON', e);
            yield {type: 'tool_aborted'};
            yield {type: 'text', content: jsonString};
          }

          const remainingToken = token.substring(i + 1);
          if (remainingToken) {
            yield* this.feed(remainingToken);
          }
          return;
        }
      }
    } else {
      this.buffer += token;
      const target = '{"call"';
      const toolStartIndex = this.buffer.indexOf(target);

      if (toolStartIndex !== -1) {
        const pretext = this.buffer.substring(0, toolStartIndex);
        if (pretext) {
          yield {type: 'text', content: pretext};
        }

        yield {type: 'tool_detected'};

        this.inToolCall = true;
        this.toolCallBuffer = '';
        this.braceCount = 0;
        
        const remaining = this.buffer.substring(toolStartIndex);
        this.buffer = ''; 

        yield* this.feed(remaining);
      } else {
        let isPotentialTool = false;
        for (let i = 1; i <= target.length; i++) {
          if (this.buffer.endsWith(target.substring(0, i))) {
            isPotentialTool = true;
            break;
          }
        }

        if (!isPotentialTool) {
          const contentToYield = this.buffer;
          this.buffer = '';
          if (contentToYield) {
            yield {type: 'text', content: contentToYield};
          }
        }
      }
    }
  }

  *flush(): Generator<InterceptorEvent> {
    if (this.toolCallBuffer) {
      yield {type: 'tool_aborted'};
      yield {type: 'text', content: this.toolCallBuffer};
      this.toolCallBuffer = '';
    }
    if (this.buffer) {
      yield {type: 'text', content: this.buffer};
      this.buffer = '';
    }
    this.inToolCall = false;
    this.braceCount = 0;
  }
}