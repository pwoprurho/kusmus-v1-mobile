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
    _params: any,
  ): Promise<PythonExecutionResult> {
    console.error(`[PythonBridge] Remote skill execution for '${skillId}' is disabled.`);
    return {
      success: false,
      skill_id: skillId,
      error: `Remote execution of skill '${skillId}' has been disabled for safety.`,
    };
  }

  /**
   * Execute arbitrary Python code on the KUSMUS backend (Code Interpreter mode).
   */
  async executeDynamicPython(
    code: string,
    params: any = {},
  ): Promise<PythonExecutionResult> {
    // Force local native execution only
    if (NativePythonModule && NativePythonModule.runPythonCode) {
      try {
        console.log('[PythonBridge] Running dynamic code locally via Chaquopy/Apple Support...');
        
        // Wrap user script to pre-configure matplotlib Agg backend, suppress warnings, and capture active plots
        const wrappedCode = `
import os
import warnings
warnings.filterwarnings('ignore')
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

# User Script
${code}

# Post-execution plot capture
try:
    if plt.get_fignums():
        import uuid
        try:
            from com.chaquo.python import Python
            context = Python.getPlatform().getApplication()
            ext_dir = context.getExternalFilesDir(None)
            if ext_dir is not None:
                plot_dir = os.path.join(ext_dir.getAbsolutePath(), "media")
            else:
                plot_dir = "/storage/emulated/0/Android/data/org.kusmus/files/media"
        except Exception:
            plot_dir = "/storage/emulated/0/Android/data/org.kusmus/files/media"

        if not os.path.exists(plot_dir):
            try:
                os.makedirs(plot_dir)
            except Exception:
                plot_dir = "/data/user/0/org.kusmus/files/media"
                if not os.path.exists(plot_dir):
                    os.makedirs(plot_dir)

        plot_path = os.path.join(plot_dir, f"plot_{uuid.uuid4().hex[:8]}.png")
        plt.savefig(plot_path, bbox_inches='tight')
        plt.close('all')
        print(f"[PLOT_IMAGE_PATH]{plot_path}")
except Exception:
    pass
`.trim();

        const result = await NativePythonModule.runPythonCode(wrappedCode);
        return {
          success: true,
          skill_id: 'dynamic_code',
          data: result,
        };
      } catch (localError: any) {
        console.warn('[PythonBridge] Local on-device execution failed:', localError.message);
        return {
          success: false,
          skill_id: 'dynamic_code',
          error: `Local execution error: ${localError.message}`,
        };
      }
    }

    return {
      success: false,
      skill_id: 'dynamic_code',
      error: 'NativePythonModule is not available on this device.',
    };
  }
  /**
   * Fetch all installed/available Python modules on the system.
   */
  async fetchInstalledPackages(): Promise<string[]> {
    const code = `
import sys
# Return list of standard builtins and pip modules configured in build.gradle
common_modules = [
    'sys', 'os', 'math', 'time', 'json', 're', 'urllib',
    'numpy', 'matplotlib', 'Pillow', 'scipy', 'pandas', 'tabulate', 'networkx',
    'requests', 'beautifulsoup4', 'duckduckgo_search', 'googlesearch', 'pdfplumber', 'reportlab',
    'openpyxl', 'docx', 'xlrd', 'pptx', 'chardet', 'markdown'
]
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
    return ['sys', 'os', 'math', 'time', 'json', 're', 'numpy', 'urllib'];
  }
}

export const pythonBridgeService = new PythonBridgeService();

