import axios from 'axios';
import { NativeModules } from 'react-native';
import Config from 'react-native-config';
import {intelligenceStore} from '../store/IntelligenceStore';

const { NativePythonModule } = NativeModules;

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
    // Attempt local native execution first if the module is loaded
    if (NativePythonModule && NativePythonModule.runPythonCode) {
      try {
        console.log('[PythonBridge] Running dynamic code locally via Chaquopy/Apple Support...');
        const result = await NativePythonModule.runPythonCode(code);
        return {
          success: true,
          skill_id: 'dynamic_code',
          data: result,
        };
      } catch (localError: any) {
        console.warn('[PythonBridge] Local on-device execution failed, trying remote server fallback:', localError.message);
      }
    }

    const serverUrl = intelligenceStore.serverUrl;
    const apiKey = Config.KUSMUS_API_KEY || 'sk-kusmus-demo-key';

    console.log(`[PythonBridge] Executing dynamic code on remote server ${serverUrl}...`);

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
  /**
   * Fetch all installed/available Python modules on the system.
   */
  async fetchInstalledPackages(): Promise<string[]> {
    const code = `
import sys
# Return list of standard builtins and common third-party modules
common_modules = ['sys', 'os', 'math', 'time', 'json', 're', 'pypdf', 'numpy', 'urllib']
available = []
for m in common_modules:
    try:
        __import__(m)
        available.append(m)
    except ImportError:
        pass
print(",".join(available))
    `;
    
    try {
      const result = await this.executeDynamicPython(code);
      if (result.success && result.data) {
        let output = '';
        if (typeof result.data === 'string') {
          output = result.data;
        } else if (result.data && typeof result.data === 'object') {
          output = result.data.output || result.data.result || '';
        }
        
        if (output) {
          const list = output.split(',').map((x: string) => x.trim()).filter(Boolean);
          if (list.length > 0) return list;
        }
      }
    } catch (e) {
      console.warn('[PythonBridge] Failed to fetch packages:', e);
    }
    return ['sys', 'os', 'math', 'time', 'json', 're', 'pypdf'];
  }
}

export const pythonBridgeService = new PythonBridgeService();

