/**
 * KUSMUS V1.0 — Diagnostic Logger Service
 * Captures, persists, and surfaces pipeline breaks and errors.
 */
import {Platform} from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';

export type LogSeverity = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'BREAK';

export interface LogEntry {
  timestamp: string;
  severity: LogSeverity;
  tag: string;
  message: string;
  details?: any;
}

class DiagnosticLoggerService {
  private logBuffer: LogEntry[] = [];
  private readonly maxBufferSize = 200;
  private logFilePath: string = '';

  constructor() {
    this.initLogFile();
  }

  private async initLogFile() {
    try {
      const baseDir = Platform.OS === 'android' 
        ? RNFS.CachesDirectoryPath 
        : RNFS.DocumentDirectoryPath;
      this.logFilePath = `${baseDir}/kusmus_diagnostics.log`;
      
      const exists = await RNFS.exists(this.logFilePath);
      if (!exists) {
        await RNFS.writeFile(this.logFilePath, `--- KUSMUS DIAGNOSTICS STARTED ${new Date().toISOString()} ---\n`, 'utf8');
      }
    } catch (e) {
      console.warn('[DiagnosticLogger] Failed to initialize log file:', e);
    }
  }

  /**
   * Log a pipeline break or critical error.
   */
  logBreak(tag: string, message: string, details?: any) {
    this.log('BREAK', tag, `🚨 PIPELINE BREAK: ${message}`, details);
  }

  /**
   * Log an error.
   */
  logError(tag: string, message: string, details?: any) {
    this.log('ERROR', tag, message, details);
  }

  /**
   * Log a warning.
   */
  logWarn(tag: string, message: string, details?: any) {
    this.log('WARN', tag, message, details);
  }

  /**
   * Log info.
   */
  logInfo(tag: string, message: string, details?: any) {
    this.log('INFO', tag, message, details);
  }

  /**
   * Log debug.
   */
  logDebug(tag: string, message: string, details?: any) {
    this.log('DEBUG', tag, message, details);
  }

  private log(severity: LogSeverity, tag: string, message: string, details?: any) {
    const timestamp = new Date().toISOString();
    const entry: LogEntry = {
      timestamp,
      severity,
      tag,
      message,
      details,
    };

    this.logBuffer.push(entry);
    if (this.logBuffer.length > this.maxBufferSize) {
      this.logBuffer.shift();
    }

    const logPrefix = `[KUSMUS_${severity}][${tag}]`;
    const detailsStr = details ? ` | Details: ${JSON.stringify(details)}` : '';
    const fullLog = `${logPrefix} ${message}${detailsStr}`;

    switch (severity) {
      case 'BREAK':
      case 'ERROR':
        console.error(fullLog);
        break;
      case 'WARN':
      case 'INFO':
      default:
        console.warn(fullLog);
        break;
    }

    this.appendToFile(`[${timestamp}] ${severity} [${tag}] ${message}${detailsStr}\n`);
  }

  private async appendToFile(text: string) {
    try {
      if (!this.logFilePath) return;
      await RNFS.appendFile(this.logFilePath, text, 'utf8');
    } catch (e) {
      // Ignore file append errors to avoid recursion
    }
  }

  /**
   * Read the persisted log file contents.
   */
  async getLogsFromFile(): Promise<string> {
    try {
      if (!this.logFilePath) return 'Log file not initialized.';
      const exists = await RNFS.exists(this.logFilePath);
      if (!exists) return 'No log file found.';
      return await RNFS.readFile(this.logFilePath, 'utf8');
    } catch (e: any) {
      return `Failed to read log file: ${e?.message || String(e)}`;
    }
  }

  /**
   * Get recent in-memory log entries.
   */
  getRecentLogs(): LogEntry[] {
    return [...this.logBuffer];
  }

  /**
   * Clear log file and buffer.
   */
  async clearLogs() {
    this.logBuffer = [];
    try {
      if (this.logFilePath) {
        await RNFS.writeFile(this.logFilePath, `--- KUSMUS DIAGNOSTICS RESET ${new Date().toISOString()} ---\n`, 'utf8');
      }
    } catch (e) {
      console.warn('[DiagnosticLogger] Failed to clear log file:', e);
    }
  }
}

export const diagnosticLogger = new DiagnosticLoggerService();
