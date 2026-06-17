import {NativeModules} from 'react-native';
import {sovereignNetworkService} from './SovereignNetworkService';

// Access the native Python module powered by Chaquopy
const {PythonModule} = NativeModules;

export interface PythonSkillResult {
  success: boolean;
  data?: any;
  error?: string;
  logs?: string[];
}

class PythonBridgeService {
  /**
   * Executes a Python-based skill by calling the embedded Chaquopy environment via NativeModules.
   * @param skillName The schema name of the skill to execute (maps to a Python function).
   * @param params The parameters for the skill.
   * @returns The result from the Python execution.
   */
  async executeSkill(
    skillName: string,
    params: any,
  ): Promise<PythonSkillResult> {
    if (!PythonModule) {
      return {
        success: false,
        error: 'Python native module (Chaquopy) is not available.',
      };
    }

    try {
      // Call the Chaquopy native bridge
      const resultJson = await PythonModule.executeSkill(skillName, params);
      const result = typeof resultJson === 'string' ? JSON.parse(resultJson) : resultJson;

      // Phase 7: Enforce Airtight Sandbox (Air-Gap)
      // Drop all network interfaces securely after execution completes
      if (skillName === 'research_web_topic' || skillName === 'ingest_knowledge_folder') {
        await sovereignNetworkService.engageAirGap();
      }

      if (result.logs) {
        console.log(`[PythonBridge] Logs for ${skillName}:\n`, result.logs.join('\n'));
      }

      return result;
    } catch (error: any) {
      console.error(`[PythonBridge] Native execution failed for skill ${skillName}:`, error);
      const errorMessage = error.message || 'An unknown error occurred during Python execution.';
      return {success: false, error: errorMessage};
    }
  }
}

export const pythonBridgeService = new PythonBridgeService();