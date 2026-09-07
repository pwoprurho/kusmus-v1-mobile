import axios from 'axios';
import { NativeModules } from 'react-native';
import Config from 'react-native-config';
import { intelligenceStore } from '../store/IntelligenceStore';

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
        // Basic static analysis to prevent the most dangerous operations
        const dangerousPatterns = [
          'os.system', 'os.popen', 'subprocess', 'pty.spawn', 
          'shutil.rmtree', 'os.remove', 'os.unlink', 'os.rename'
        ];
        
        for (const pattern of dangerousPatterns) {
          if (code.includes(pattern)) {
            console.warn(`[PythonBridge] Execution blocked. Code contains dangerous pattern: ${pattern}`);
            return {
              success: false,
              skill_id: 'dynamic_code',
              error: `Security exception: usage of '${pattern}' is blocked by the KUSMUS sandbox.`,
            };
          }
        }

        console.log('[PythonBridge] Running dynamic code locally via Chaquopy/Apple Support...');

        // Wrap user script to pre-configure matplotlib Agg backend, suppress warnings, and capture active plots
        const wrappedCode = `
import os
import warnings
warnings.filterwarnings('ignore')
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
plt.rcParams['figure.facecolor'] = 'white'
plt.rcParams['axes.facecolor'] = 'white'
# User-accessible storage directories (\Internal shared storage\Android\media\org.kusmus\)
MEDIA_BASE_DIR = "/storage/emulated/0/Android/media/org.kusmus"
PLOTS_DIR = os.path.join(MEDIA_BASE_DIR, "plots")
IMAGES_DIR = os.path.join(MEDIA_BASE_DIR, "images")
DOCS_DIR = os.path.join(MEDIA_BASE_DIR, "documents")
PDFS_DIR = os.path.join(MEDIA_BASE_DIR, "pdfs")
AUDIO_DIR = os.path.join(MEDIA_BASE_DIR, "audio")
PPT_DIR = os.path.join(MEDIA_BASE_DIR, "presentations")

for _dir in [PLOTS_DIR, IMAGES_DIR, DOCS_DIR, PDFS_DIR, AUDIO_DIR, PPT_DIR]:
    try:
        os.makedirs(_dir, exist_ok=True)
    except Exception:
        pass

# User Script
${code}

# Post-execution plot capture
try:
    if plt.get_fignums():
        import uuid
        import io
        import base64
        plot_filename = f"plot_{uuid.uuid4().hex[:8]}.png"

        # 1. Base64 in-memory capture (always works, 100% sandboxed)
        b64_uri = ""
        try:
            buf = io.BytesIO()
            plt.savefig(buf, format='png', dpi=150, bbox_inches='tight', facecolor='white')
            buf.seek(0)
            img_b64 = base64.b64encode(buf.read()).decode('utf-8')
            b64_uri = f"data:image/png;base64,{img_b64}"
            print(f"[PLOT_BASE64_DATA]{b64_uri}")
        except Exception as b64_err:
            print(f"[PLOT_DIAGNOSTIC] Base64 generation error: {b64_err}")

        # 2. Dual-location disk capture: Internal Cache for fast rendering + Android/media for storage
        plot_path = ""
        try:
            from com.chaquo.python import Python
            context = Python.getPlatform().getApplication()
            int_cache = context.getCacheDir().getAbsolutePath()
            int_plot_dir = os.path.join(int_cache, "plots")
            os.makedirs(int_plot_dir, exist_ok=True)
            int_plot_path = os.path.join(int_plot_dir, plot_filename)
            plt.savefig(int_plot_path, dpi=150, bbox_inches='tight', facecolor='white')
            plot_path = int_plot_path
            print(f"[PLOT_IMAGE_PATH]{int_plot_path}")

            # Also copy to Android/media for user media storage
            try:
                media_dir = "/storage/emulated/0/Android/media/org.kusmus/plots"
                os.makedirs(media_dir, exist_ok=True)
                import shutil
                shutil.copy(int_plot_path, os.path.join(media_dir, plot_filename))
            except Exception:
                pass
        except Exception as disk_err:
            print(f"[PLOT_DIAGNOSTIC] Disk save error: {disk_err}")

        plt.close('all')
        print(f"[PLOT_DIAGNOSTIC] Plot captured successfully. File: {plot_path != ''}, Base64: {b64_uri != ''}")
except Exception as e:
    print(f"[PLOT_DIAGNOSTIC] Plot execution error: {e}")
`.trim();

        const result = await NativePythonModule.runPythonCode(wrappedCode);
        const {diagnosticLogger} = require('./DiagnosticLoggerService');
        diagnosticLogger.logInfo('PythonBridge', 'Local Python execution completed', {success: true});
        return {
          success: true,
          skill_id: 'dynamic_code',
          data: result,
        };
      } catch (localError: any) {
        const {diagnosticLogger} = require('./DiagnosticLoggerService');
        diagnosticLogger.logBreak('PythonBridge', `Local Python execution failed: ${localError.message}`, {error: localError});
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
    'requests', 'beautifulsoup4', 'duckduckgo_search', 'markitdown', 'pdfplumber', 
    'reportlab', 'openpyxl', 'docx', 'xlrd', 'pptx', 'chardet', 'markdown'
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

