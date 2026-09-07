/**
 * KUSMUS V1.0 — Vision Stream Service
 * Handles zero-backlog pipelined frame queuing for local Vision SLMs (VLMs).
 */
import {modelStore} from '../../store';

export interface VisionStreamConfig {
  /** Prompt to send with each frame (e.g. "Describe what you see in short detail") */
  prompt: string;
  /** System prompt for the VLM */
  systemPrompt?: string;
  /** Callback triggered when a new token is generated */
  onToken?: (token: string) => void;
  /** Callback triggered when a frame analysis is fully complete */
  onFrameComplete?: (fullText: string) => void;
  /** Callback triggered when an error occurs */
  onError?: (error: Error) => void;
}

class VisionStreamService {
  private isStreaming: boolean = false;
  private currentCompletionPromise: Promise<any> | null = null;

  /**
   * Starts the pipelined frame loop.
   * Only requests the next frame after the previous inference finishes.
   *
   * @param captureFrame Callback that captures a camera/screen snapshot and returns its local file path
   * @param config Configuration options for the stream
   */
  async start(
    captureFrame: () => Promise<string | null>,
    config: VisionStreamConfig
  ): Promise<void> {
    if (this.isStreaming) {
      console.warn('[VisionStream] Stream is already running.');
      return;
    }

    if (!modelStore.context) {
      const err = new Error('No active local VLM model loaded. Please load a model first.');
      config.onError?.(err);
      return;
    }

    this.isStreaming = true;
    console.log('[VisionStream] Starting pipelined frame queue...');

    // Run the loop asynchronously so we don't block the caller
    this.runLoop(captureFrame, config).catch(err => {
      console.error('[VisionStream] Error in loop:', err);
      config.onError?.(err instanceof Error ? err : new Error(String(err)));
    });
  }

  /**
   * Stops the active frame loop and cancels any running completion.
   */
  stop(): void {
    if (!this.isStreaming) return;
    this.isStreaming = false;
    console.log('[VisionStream] Stopping pipelined frame queue.');
    
    // Stop any active inference
    if (modelStore.context) {
      try {
        modelStore.context.stopCompletion();
      } catch (e) {
        console.warn('[VisionStream] Failed to stop completion:', e);
      }
    }
    
    // Clean up references
    this.currentCompletionPromise = null;
  }

  /**
   * Returns whether the vision stream is active.
   */
  isActive(): boolean {
    return this.isStreaming;
  }

  private async runLoop(
    captureFrame: () => Promise<string | null>,
    config: VisionStreamConfig
  ): Promise<void> {
    while (this.isStreaming) {
      try {
        // 1. Double check model context availability
        if (!modelStore.context) {
          throw new Error('Model context was released during streaming.');
        }

        // 2. Fetch the latest frame snapshot path (e.g. from camera/screen capture)
        const framePath = await captureFrame();
        if (!framePath) {
          // If no frame was captured, wait a short duration and try again
          await new Promise(resolve => setTimeout(resolve, 100));
          continue;
        }

        // 3. Format messages with the captured frame path
        const systemMessage = config.systemPrompt?.trim()
          ? { role: 'system', content: config.systemPrompt }
          : undefined;

        const userMessage = {
          role: 'user',
          content: [
            {
              type: 'text',
              text: config.prompt || 'Describe this image.',
            },
            {
              type: 'image_url',
              image_url: { url: framePath },
            },
          ],
        };

        const messages = systemMessage ? [systemMessage, userMessage] : [userMessage];

        // 4. Trigger local completion
        this.currentCompletionPromise = modelStore.context.completion(
          {
            messages,
            temperature: 0.2,
            n_predict: 128,
          },
          (data: { token?: string }) => {
            if (data.token && this.isStreaming) {
              config.onToken?.(data.token);
            }
          }
        );

        const result = await this.currentCompletionPromise;
        
        if (this.isStreaming) {
          config.onFrameComplete?.(result.text);
        }

      } catch (err) {
        console.error('[VisionStream] Frame processing failure:', err);
        if (config.onError) {
          config.onError(err instanceof Error ? err : new Error(String(err)));
        }
        // Wait briefly on error to avoid rapid failure cycles
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }
}

export const visionStreamService = new VisionStreamService();
