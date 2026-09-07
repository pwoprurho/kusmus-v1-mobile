/**
 * KUSMUS V1.0 — Context-Mode (MCP) Service
 * Implements token optimization and session persistence.
 * Integration: 'mksglu/context-mode'
 */
import { intelligenceStore } from '../store/IntelligenceStore';
import { database } from '../../database';
import { Q } from '@nozbe/watermelondb';
import ContextSessionModel from '../../database/models/ContextSession';

export interface ContextSessionData {
  sessionId: string;
  rawBuffer: any[];
  summary: string;
  timestamp: number;
}

class ContextModeService {
  private readonly MAX_SUMMARY_BYTES = 300;

  /**
   * Processes raw tool/skill data in the sandbox.
   * Only returns a compressed summary to the LLM to save context tokens.
   */
  async processInSandbox(rawData: any, sessionId: string = 'default'): Promise<string> {
    console.log('[ContextMode] Sandboxing raw data...', typeof rawData);
    
    // 2. Token Optimization: Compress/Summarize
    const summary = this.generateTerseSummary(rawData);
    
    let finalSummary = summary;
    if (new TextEncoder().encode(summary).length > this.MAX_SUMMARY_BYTES) {
      finalSummary = summary.substring(0, this.MAX_SUMMARY_BYTES - 3) + '...';
    }

    // 1. Log to SQLite (Session Persistence)
    await this.persistSessionData(sessionId, rawData, finalSummary);

    return finalSummary;
  }

  /**
   * Generates a "Terse Technical" summary for the context window.
   */
  private generateTerseSummary(data: any): string {
    // Implementation of the <300B summary logic
    if (typeof data === 'string') return data;
    
    const keys = Object.keys(data);
    const status = data.success !== undefined ? (data.success ? 'OK' : 'FAIL') : 'DONE';
    
    return `[K-MODE] STATUS:${status} | KEYS:${keys.join(',')} | SRC:Sandbox`;
  }

  /**
   * SQLite-backed store for instant session recovery.
   */
  private async persistSessionData(sessionId: string, rawData: any, summary: string): Promise<void> {
    console.log('[ContextMode] Persisting to SQLite...');
    try {
      await database.write(async () => {
        await database.collections
          .get<ContextSessionModel>('context_sessions')
          .create(record => {
            record.sessionId = sessionId;
            record.rawBuffer = JSON.stringify(rawData);
            record.summary = summary;
            record.timestamp = Date.now();
          });
      });
      // Fallback log for dev tools
      intelligenceStore.addSessionLog(JSON.stringify(rawData));
    } catch (e) {
      console.warn('[ContextMode] Failed to persist session data:', e);
    }
  }

  /**
   * Recover session after memory kill.
   * If sessionId is not provided, fetches the latest overall.
   */
  async recoverSession(sessionId?: string): Promise<ContextSessionData | null> {
    console.log(`[ContextMode] Resuming session from SQLite store... ${sessionId ? `(ID: ${sessionId})` : '(Latest)'}`);
    try {
      const collection = database.collections.get<ContextSessionModel>('context_sessions');
      let queryArgs: any[] = [];
      
      if (sessionId) {
        queryArgs.push(Q.where('session_id', sessionId));
      }
      queryArgs.push(Q.sortBy('timestamp', Q.desc));
      queryArgs.push(Q.take(1));

      const sessions = await collection.query(...queryArgs).fetch();
      
      if (sessions.length > 0) {
        const session = sessions[0];
        let rawBuffer = [];
        try {
          rawBuffer = JSON.parse(session.rawBuffer);
          if (!Array.isArray(rawBuffer)) {
            rawBuffer = [rawBuffer];
          }
        } catch (e) {}

        return {
          sessionId: session.sessionId,
          rawBuffer: rawBuffer,
          summary: session.summary,
          timestamp: session.timestamp,
        };
      }
      return null;
    } catch (e) {
      console.warn('[ContextMode] Failed to recover session:', e);
      return null;
    }
  }
}

export const contextModeService = new ContextModeService();
