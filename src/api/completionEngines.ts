import {LlamaContext} from 'llama.rn';

import {streamChatCompletion} from './openai';
import {
  ApiCompletionParams,
  CompletionEngine,
  CompletionResult,
  CompletionStreamData,
} from '../utils/completionTypes';

/**
 * LocalCompletionEngine wraps LlamaContext conforming to the CompletionEngine interface.
 * Thin wrapper that delegates all calls 1:1 to the native context.
 */
export class LocalCompletionEngine implements CompletionEngine {
  constructor(private context: LlamaContext) {}

  async completion(
    params: ApiCompletionParams,
    callback?: (data: CompletionStreamData) => void,
  ): Promise<CompletionResult> {
    const result = await this.context.completion(
      params,
      callback
        ? data => {
            callback({
              token: data.token,
              content: data.content,
              reasoning_content: data.reasoning_content,
            });
          }
        : undefined,
    );
    return {
      text: result.text,
      content: result.content,
      reasoning_content: result.reasoning_content,
      timings: result.timings,
      tokens_predicted: result.tokens_predicted,
      tokens_evaluated: result.tokens_evaluated,
      truncated: result.truncated,
      stopped_eos: result.stopped_eos,
      stopped_limit: result.stopped_limit,
      stopped_word: result.stopped_word,
      stopping_word: result.stopping_word,
      context_full: result.context_full,
      interrupted: result.interrupted,
    };
  }

  async stopCompletion(): Promise<void> {
    await this.context.stopCompletion();
  }
}

/**
 * OpenAICompletionEngine implements the CompletionEngine interface
 * using fetch + SSE parsing for OpenAI-compatible servers.
 */
export class OpenAICompletionEngine implements CompletionEngine {
  private abortController: AbortController | null = null;

  constructor(
    private serverUrl: string,
    private modelId: string,
    private apiKey?: string,
  ) {}

  async completion(
    params: ApiCompletionParams,
    callback?: (data: CompletionStreamData) => void,
  ): Promise<CompletionResult> {
    this.abortController = new AbortController();

    return streamChatCompletion(
      {
        messages: params.messages || [],
        model: this.modelId,
        temperature: params.temperature,
        top_p: params.top_p,
        max_tokens: params.n_predict,
        stop: params.stop,
        stream: true,
      },
      this.serverUrl,
      this.apiKey,
      this.abortController.signal,
      callback,
    );
  }

  async stopCompletion(): Promise<void> {
    this.abortController?.abort();
    this.abortController = null;
  }
}

/**
 * GeminiCompletionEngine implements the CompletionEngine interface
 * using Google's Gemini streamGenerateContent API.
 * 
 * Converts OpenAI-style messages to Gemini's {role, parts} format
 * and streams responses via XHR for React Native compatibility.
 */
export class GeminiCompletionEngine implements CompletionEngine {
  private abortController: AbortController | null = null;
  private xhr: XMLHttpRequest | null = null;

  constructor(
    private baseUrl: string,
    private modelId: string,
    private apiKey: string,
  ) {}

  /**
   * Convert OpenAI-style messages to Gemini format.
   * Gemini uses 'user' and 'model' roles with {parts: [{text}]} structure.
   * System messages become the first user message with a [System] prefix.
   */
  private convertMessages(messages: any[]): {contents: any[], systemInstruction?: any} {
    let systemInstruction: any = undefined;
    const contents: any[] = [];

    for (const msg of messages) {
      const textContent = typeof msg.content === 'string'
        ? msg.content
        : Array.isArray(msg.content)
          ? msg.content.filter((p: any) => p.type === 'text').map((p: any) => p.text).join('\n')
          : '';

      if (msg.role === 'system') {
        // Gemini supports system_instruction natively
        systemInstruction = { parts: [{ text: textContent }] };
        continue;
      }

      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: textContent }],
      });
    }

    return { contents, systemInstruction };
  }

  async completion(
    params: ApiCompletionParams,
    callback?: (data: CompletionStreamData) => void,
  ): Promise<CompletionResult> {
    const url = this.baseUrl || 'https://generativelanguage.googleapis.com/v1beta';
    const endpoint = `${url.replace(/\/+$/, '')}/models/${this.modelId}:streamGenerateContent?alt=sse&key=${this.apiKey}`;

    const { contents, systemInstruction } = this.convertMessages(params.messages || []);

    const requestBody: any = { contents };
    if (systemInstruction) {
      requestBody.system_instruction = systemInstruction;
    }

    // Map completion settings to Gemini's generationConfig
    const generationConfig: any = {};
    if (params.temperature != null) generationConfig.temperature = params.temperature;
    if (params.top_p != null) generationConfig.topP = params.top_p;
    if (params.n_predict != null) generationConfig.maxOutputTokens = params.n_predict;
    if (params.stop && params.stop.length > 0) generationConfig.stopSequences = params.stop;
    if (Object.keys(generationConfig).length > 0) {
      requestBody.generationConfig = generationConfig;
    }

    return new Promise<CompletionResult>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      this.xhr = xhr;
      xhr.open('POST', endpoint);
      xhr.setRequestHeader('Content-Type', 'application/json');

      let fullContent = '';
      let tokensPredicted = 0;
      let lastProcessedLength = 0;
      let settled = false;
      let finishReason: string | null = null;

      const connectionTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          xhr.abort();
          reject(new Error('Gemini: Connection timed out'));
        }
      }, 30000);

      let idleTimer: ReturnType<typeof setTimeout> | null = null;
      const resetIdleTimer = () => {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
          if (!settled) {
            settled = true;
            xhr.abort();
            reject(new Error('Gemini: Idle timeout'));
          }
        }, 60000);
      };

      const cleanup = () => {
        clearTimeout(connectionTimer);
        if (idleTimer) clearTimeout(idleTimer);
      };

      /**
       * Parse Gemini SSE chunks.
       * Gemini streams as `data: {...}` lines with JSON containing
       * candidates[0].content.parts[0].text
       */
      const processChunk = (newText: string) => {
        const lines = newText.split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (jsonStr === '[DONE]') continue;

          try {
            const parsed = JSON.parse(jsonStr);
            const candidate = parsed.candidates?.[0];
            if (!candidate) continue;

            resetIdleTimer();

            const parts = candidate.content?.parts || [];
            for (const part of parts) {
              if (part.text) {
                fullContent += part.text;
                tokensPredicted++;

                if (callback) {
                  callback({
                    token: part.text,
                    content: fullContent,
                  });
                }
              }
            }

            if (candidate.finishReason) {
              finishReason = candidate.finishReason;
            }
          } catch {
            // Skip malformed JSON lines
          }
        }
      };

      xhr.onreadystatechange = () => {
        if (xhr.readyState === XMLHttpRequest.HEADERS_RECEIVED) {
          clearTimeout(connectionTimer);
          if (xhr.status === 200) {
            resetIdleTimer();
          }
        }
        if (
          xhr.readyState === XMLHttpRequest.DONE &&
          xhr.status !== 200 &&
          xhr.status !== 0
        ) {
          if (settled) return;
          settled = true;
          cleanup();

          let errorMessage = `Gemini error: ${xhr.status}`;
          try {
            const errorBody = JSON.parse(xhr.responseText);
            errorMessage = `Gemini error: ${xhr.status} — ${errorBody?.error?.message || xhr.responseText.substring(0, 200)}`;
          } catch {
            if (xhr.responseText) {
              errorMessage = `Gemini error: ${xhr.status} — ${xhr.responseText.substring(0, 200)}`;
            }
          }
          reject(new Error(errorMessage));
          xhr.abort();
        }
      };

      xhr.onprogress = () => {
        const newText = xhr.responseText.substring(lastProcessedLength);
        lastProcessedLength = xhr.responseText.length;
        if (newText) processChunk(newText);
      };

      xhr.onload = () => {
        if (settled) return;
        settled = true;
        cleanup();

        const remaining = xhr.responseText.substring(lastProcessedLength);
        if (remaining) processChunk(remaining);

        const result: CompletionResult = {
          text: fullContent,
          content: fullContent,
          tokens_predicted: tokensPredicted,
        };

        switch (finishReason) {
          case 'STOP':
            result.stopped_eos = true;
            break;
          case 'MAX_TOKENS':
            result.stopped_limit = 1;
            break;
          case 'SAFETY':
          case 'RECITATION':
            result.interrupted = true;
            break;
        }

        resolve(result);
      };

      xhr.onerror = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('Gemini: Network error'));
      };

      xhr.onabort = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({
          text: fullContent,
          content: fullContent,
          tokens_predicted: tokensPredicted,
          interrupted: true,
        });
      };

      xhr.send(JSON.stringify(requestBody));
    });
  }

  async stopCompletion(): Promise<void> {
    this.xhr?.abort();
    this.xhr = null;
  }
}
