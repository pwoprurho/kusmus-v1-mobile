import {NativeModules} from 'react-native';
import {sovereignNetworkService} from './SovereignNetworkService';

// Access the native Python module powered by Chaquopy or Python-Apple-Support
const {NativePythonModule} = NativeModules;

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
    if (!NativePythonModule) {
      return {
        success: false,
        error: 'Python native module (NativePythonModule) is not available.',
      };
    }

    try {
      const paramStr = JSON.stringify(params).replace(/'/g, "\\'");
      const pythonCode = `
import json
import importlib

def run_skill():
    try:
        # Check standard skills
        try:
            module = importlib.import_module("src.kusmus.skills.${skillName}")
        except ImportError:
            try:
                module = importlib.import_module("kusmus.skills.${skillName}")
            except ImportError:
                module = importlib.import_module("${skillName}")

        params = json.loads('${paramStr}')
        
        # Determine the function to run: check if the module has the exact skillName as function, or a 'run' function
        func = None
        if hasattr(module, "${skillName}"):
            func = getattr(module, "${skillName}")
        elif hasattr(module, "run"):
            func = getattr(module, "run")
        else:
            import types
            funcs = [getattr(module, name) for name in dir(module) if isinstance(getattr(module, name), types.FunctionType)]
            if funcs:
                func = funcs[0]
        
        if func:
            res = func(**params)
            if isinstance(res, str):
                try:
                    return json.loads(res)
                except:
                    return {"success": True, "data": res}
            return res
        else:
            return {"success": False, "error": "No executable function found in module ${skillName}."}
    except Exception as e:
        return {"success": False, "error": str(e)}

print(json.dumps(run_skill()))
`.trim();

      // Call the native bridge
      const resultJson = await NativePythonModule.runPythonCode(pythonCode);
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