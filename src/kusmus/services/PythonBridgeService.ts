/**
 * KUSMUS V1.0 — Python Bridge Service
 * Bridges the mobile app to the local/remote Kushub Python server.
 */
import axios from 'axios';
import Config from 'react-native-config';
import {intelligenceStore} from '../store/IntelligenceStore';

export interface PythonExecutionResult {
  success: boolean;
  skill_id: string;
  data?: any;
  error?: string;
}

class PythonBridgeService {
  /**
   * Execute a Python skill on the KUSMUS backend.
   */
  async executeRemoteSkill(
    skillId: string,
    params: any,
  ): Promise<PythonExecutionResult> {
    const serverUrl = intelligenceStore.serverUrl;

    // In KUSMUS V1.0, we use the Sovereign API Key for authentication
    // This key is typically stored in BrainHubStore or SecureStorage
    const apiKey = Config.KUSMUS_API_KEY || 'sk-kusmus-demo-key';

    console.log(`[PythonBridge] Calling ${skillId} on ${serverUrl}...`);

    try {
      const response = await axios.post(
        `${serverUrl}/sovereign/execute-skill`,
        {
          skill_id: skillId,
          params: params,
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 15000,
        },
      );

      return response.data;
    } catch (error: any) {
      console.warn(`[PythonBridge] Skill ${skillId} failed:`, error.message);
      return {
        success: false,
        skill_id: skillId,
        error: error.response?.data?.error || error.message,
      };
    }
  }

  /**
   * Execute arbitrary Python code on the KUSMUS backend (Code Interpreter mode).
   */
  async executeDynamicPython(
    code: string,
    params: any = {},
  ): Promise<PythonExecutionResult> {
    const serverUrl = intelligenceStore.serverUrl;
    const apiKey = Config.KUSMUS_API_KEY || 'sk-kusmus-demo-key';

    console.log(`[PythonBridge] Executing dynamic code on ${serverUrl}...`);

    try {
      const response = await axios.post(
        `${serverUrl}/sovereign/execute-dynamic-skill`,
        {
          code: code,
          params: params,
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000, // Longer timeout for dynamic code
        },
      );

      return response.data;
    } catch (error: any) {
      console.warn(`[PythonBridge] Dynamic execution failed:`, error.message);
      return {
        success: false,
        skill_id: 'dynamic_code',
        error: error.response?.data?.error || error.message,
      };
    }
  }
}

export const pythonBridgeService = new PythonBridgeService();
