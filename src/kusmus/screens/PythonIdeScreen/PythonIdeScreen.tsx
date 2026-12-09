/**
 * KUSMUS V1.0 — Python IDE Playground
 * A premium developer environment to test code execution and list environment libraries.
 */
import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {observer} from 'mobx-react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {pick} from '@react-native-documents/picker';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {WebView} from 'react-native-webview';
import {GlassmorphicCard} from '../../components/GlassmorphicCard/GlassmorphicCard';
import {StatusIndicator} from '../../components/StatusIndicator/StatusIndicator';
import {PythonTerminal} from '../../components/PythonTerminal/PythonTerminal';
import {pythonBridgeService} from '../../services/PythonBridgeService';
import {intelligenceStore} from '../../store/IntelligenceStore';
import {ONYX, VOLT, TEXT, GLASS, RADIUS, SPACING} from '../../theme/colors';

type Tab = 'editor' | 'terminal' | 'preview' | 'packages';

export const PythonIdeScreen: React.FC = observer(() => {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<Tab>('editor');
  
  // Active opened file name (if any)
  const [currentFileName, setCurrentFileName] = useState<string | null>(null);

  // Preview server address
  const [previewUrl, setPreviewUrl] = useState<string>('http://127.0.0.1:5000');
  const [previewKey, setPreviewKey] = useState<number>(0);
  const webViewRef = React.useRef<WebView>(null);

  // Determine file language / format tag
  const getLanguageTag = (fileName: string | null): string => {
    if (!fileName) return 'PYTHON 3';
    const ext = fileName.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'html':
      case 'htm':
        return 'HTML / JINJA2';
      case 'css':
        return 'CSS 3';
      case 'js':
      case 'jsx':
        return 'JAVASCRIPT';
      case 'json':
        return 'JSON';
      case 'sql':
        return 'SQL';
      case 'py':
      default:
        return 'PYTHON 3';
    }
  };

  // Code Editor state
  const [code, setCode] = useState<string>(
    `# KUSMUS Sovereign Flask Server Test
import threading
from flask import Flask, jsonify

app = Flask(__name__)

@app.route('/')
def home():
    return """
    <!DOCTYPE html>
    <html>
      <head>
        <title>KUSMUS Sovereign Node</title>
        <style>
          body { background: #0A0A0A; color: #FFFFFF; font-family: sans-serif; padding: 24px; text-align: center; }
          .card { border: 1px solid #0088FF; padding: 24px; border-radius: 12px; background: #111; max-width: 500px; margin: 0 auto; box-shadow: 0 4px 20px rgba(0, 136, 255, 0.2); }
          h1 { color: #00E5FF; font-size: 20px; }
          p { color: #AAA; line-height: 1.5; font-size: 13px; }
          .badge { display: inline-block; background: rgba(0, 136, 255, 0.15); color: #00E5FF; padding: 4px 12px; border-radius: 20px; font-weight: bold; font-size: 11px; margin-bottom: 12px; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="badge">OFFLINE SOVEREIGN NODE</div>
          <h1>⚡ Flask Server Running on Localhost</h1>
          <p>Powered by local on-device Python engine. Zero external cloud required.</p>
        </div>
      </body>
    </html>
    """

def run_server():
    app.run(host='127.0.0.1', port=5000, debug=False, use_reloader=False, threaded=True)

# Launch daemon thread
threading.Thread(target=run_server, daemon=True).start()
print("Flask server running at http://127.0.0.1:5000")
`
  );

  // Executing state
  const [isExecuting, setIsExecuting] = useState<boolean>(false);

  // Line numbers toggle state
  const [showLineNumbers, setShowLineNumbers] = useState<boolean>(true);

  // Packages loading state
  const [isPackagesLoading, setIsPackagesLoading] = useState<boolean>(false);

  // Open / Pick a .py file from device storage
  const handleOpenFile = async () => {
    try {
      const results = await pick({
        allowMultiSelection: false,
      });

      if (!results || results.length === 0) return;
      const file = results[0];
      const filePath = file.uri;
      const fileName = file.name || 'script.py';

      let fileContent = '';
      if (filePath.startsWith('content://')) {
        // Read via RNFS using temp copy if needed or direct read
        const tempPath = `${RNFS.CachesDirectoryPath}/temp_${Date.now()}_${fileName}`;
        await RNFS.copyFile(filePath, tempPath);
        fileContent = await RNFS.readFile(tempPath, 'utf8');
        try {
          await RNFS.unlink(tempPath);
        } catch (_) {}
      } else {
        const cleanPath = filePath.startsWith('file://') ? filePath.replace('file://', '') : filePath;
        fileContent = await RNFS.readFile(cleanPath, 'utf8');
      }

      setCode(fileContent);
      setCurrentFileName(fileName);
      setActiveTab('editor');
    } catch (err: any) {
      if (err?.message?.includes('cancelled') || err?.code === 'DOCUMENT_PICKER_CANCELED') {
        return;
      }
      console.warn('[PythonIDE] Error reading file:', err);
      Alert.alert('File Error', `Could not open file: ${err?.message || 'Unknown error'}`);
    }
  };

  // Auto-fetch packages on mount
  useEffect(() => {
    fetchPackages();
  }, []);

  const fetchPackages = async () => {
    setIsPackagesLoading(true);
    try {
      const pkgList = await pythonBridgeService.fetchInstalledPackages();
      intelligenceStore.setInstalledPackages(pkgList);
    } catch (e) {
      console.warn('[PythonIDE] Packages fetch failed:', e);
    } finally {
      setIsPackagesLoading(false);
    }
  };

  const handleExecute = async () => {
    if (isExecuting) return;
    setIsExecuting(true);
    setActiveTab('terminal');

    const fileName = currentFileName || 'editor_script.py';
    pythonBridgeService.emitTerminalMessage(
      `\n\x1b[36m>>> [Executing: ${fileName}]...\x1b[0m\n`
    );

    // Brief yield to allow the UI to switch to the terminal tab before output streams
    await new Promise(resolve => setTimeout(resolve, 150));

    try {
      const executed = await pythonBridgeService.executeCodeBlock(code);
      if (!executed) {
        throw new Error(
          'The native Python runtime did not accept the execution request. Check that the Android Python module is available and the terminal session started successfully.',
        );
      }
    } catch (err: any) {
      console.warn('[PythonIDE] Execution error:', err);
      pythonBridgeService.emitTerminalMessage(
        `\x1b[31m[Execution Error] ${err?.message || err}\x1b[0m\n>>> `,
        true
      );
    } finally {
      setIsExecuting(false);
    }
  };

  const lineCount = code.split('\n').length;
  const lineNumbersText = Array.from({length: lineCount}, (_, i) => i + 1).join('\n');

  return (
    <View style={[styles.container, {paddingTop: insets.top, paddingBottom: insets.bottom}]}>
      {/* HUD Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>PYTHON IDE & REPL</Text>
          <Text style={styles.subtitle}>INTERACTIVE SANDBOX & TERMINAL V2</Text>
        </View>
        <StatusIndicator status="active" label="PTY STREAM READY" size={6} />
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        {(['editor', 'terminal', 'preview', 'packages'] as Tab[]).map(tab => (
          <TouchableOpacity
            key={tab}
            activeOpacity={0.7}
            onPress={() => setActiveTab(tab)}
            style={[styles.tabButton, activeTab === tab && styles.tabButtonActive]}>
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Main Content Area */}
      <View style={styles.contentContainer}>
        {activeTab === 'editor' && (
          <GlassmorphicCard style={styles.card}>
            {/* Editor Toolbar */}
            <View style={styles.editorToolbar}>
              <View style={styles.editorToolbarLeft}>
                <Text style={styles.editorLangTag}>{getLanguageTag(currentFileName)}</Text>
                {currentFileName ? (
                  <Text style={[styles.editorMetaText, {color: VOLT.secondary, fontWeight: '700'}]}>
                    📄 {currentFileName}
                  </Text>
                ) : (
                  <Text style={styles.editorMetaText}>{lineCount} LINES</Text>
                )}
              </View>
              <View style={styles.editorToolbarRight}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleOpenFile}
                  style={[styles.toolbarPill, {backgroundColor: 'rgba(0, 136, 255, 0.18)', borderColor: VOLT.primary}]}>
                  <Text style={[styles.toolbarPillText, {color: VOLT.secondary, fontWeight: '700'}]}>
                    📂 OPEN
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setShowLineNumbers(prev => !prev)}
                  style={[
                    styles.toolbarPill,
                    showLineNumbers && styles.toolbarPillActive,
                  ]}>
                  <Text
                    style={[
                      styles.toolbarPillText,
                      showLineNumbers && styles.toolbarPillTextActive,
                    ]}>
                    # LN {showLineNumbers ? 'ON' : 'OFF'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => {
                    setCode('');
                    setCurrentFileName(null);
                  }}
                  style={styles.toolbarPill}>
                  <Text style={styles.toolbarPillText}>CLEAR</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Split Line Numbers + Code Input */}
            <View style={styles.editorBody}>
              {showLineNumbers && (
                <View style={styles.gutterContainer}>
                  <Text style={styles.gutterText}>{lineNumbersText}</Text>
                </View>
              )}
              <TextInput
                style={styles.editorInput}
                multiline
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect={false}
                spellCheck={false}
                value={code}
                onChangeText={setCode}
              />
            </View>
          </GlassmorphicCard>
        )}

        {/* Keep PythonTerminal mounted continuously without display:none so Android WebView does not suspend or drop output */}
        <View
          style={[
            styles.terminalContainer,
            activeTab === 'terminal' ? styles.terminalActive : styles.terminalHidden,
          ]}>
          <PythonTerminal />
        </View>

        {activeTab === 'preview' && (
          <GlassmorphicCard style={[styles.card, {padding: 0, overflow: 'hidden'}]}>
            {/* Preview Address Bar & Controls */}
            <View style={styles.previewBar}>
              <View style={styles.previewInputWrapper}>
                <Text style={styles.previewProtocol}>🔗</Text>
                <TextInput
                  style={styles.previewInput}
                  value={previewUrl}
                  onChangeText={setPreviewUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="http://127.0.0.1:5000"
                  placeholderTextColor={TEXT.secondary}
                />
              </View>
              <TouchableOpacity
                style={styles.previewReloadButton}
                activeOpacity={0.7}
                onPress={() => setPreviewKey(k => k + 1)}>
                <Text style={styles.previewReloadText}>↻ RELOAD</Text>
              </TouchableOpacity>
            </View>

            {/* Web View Live Rendering */}
            {React.createElement(WebView as any, {
              key: previewKey,
              ref: webViewRef as any,
              source: {uri: previewUrl},
              style: styles.previewWebView,
              javaScriptEnabled: true,
              domStorageEnabled: true,
              startInLoadingState: true,
              renderLoading: () => (
                <View style={styles.previewLoading}>
                  <ActivityIndicator color={VOLT.primary} size="large" />
                  <Text style={styles.previewLoadingText}>Connecting to {previewUrl}...</Text>
                </View>
              ),
              renderError: () => (
                <View style={styles.previewErrorContainer}>
                  <Text style={styles.previewErrorTitle}>🔌 Server Not Detected</Text>
                  <Text style={styles.previewErrorBody}>
                    Make sure your Flask server is running in the Terminal or via "EXECUTE IN TERMINAL".
                  </Text>
                  <TouchableOpacity
                    style={styles.previewRetryBtn}
                    onPress={() => setPreviewKey(k => k + 1)}>
                    <Text style={styles.previewRetryBtnText}>Retry Connection</Text>
                  </TouchableOpacity>
                </View>
              ),
            })}
          </GlassmorphicCard>
        )}

        {activeTab === 'packages' && (
          <GlassmorphicCard style={styles.card}>
            <View style={styles.packagesHeader}>
              <Text style={styles.packagesTitle}>Available Packages</Text>
              <TouchableOpacity activeOpacity={0.7} onPress={fetchPackages}>
                <Text style={styles.refreshLink}>REFRESH</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.scroll}>
              {isPackagesLoading ? (
                <ActivityIndicator color={VOLT.primary} style={{marginTop: 20}} />
              ) : (
                intelligenceStore.installedPackages.map((pkg, idx) => (
                  <View key={pkg + idx} style={styles.packageItem}>
                    <Text style={styles.packageIcon}>📦</Text>
                    <Text style={styles.packageName}>{pkg}</Text>
                  </View>
                ))
              )}
            </ScrollView>
          </GlassmorphicCard>
        )}
      </View>

      {/* Action Footer */}
      {activeTab === 'editor' && (
        <View style={styles.footer}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleExecute}
            disabled={isExecuting}
            style={[styles.executeButton, isExecuting && styles.executeButtonDisabled]}>
            {isExecuting ? (
              <ActivityIndicator color={ONYX.black} size="small" />
            ) : (
              <Text style={styles.executeButtonText}>EXECUTE IN TERMINAL</Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ONYX.black,
    paddingHorizontal: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: SPACING.lg,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: TEXT.primary,
  },
  subtitle: {
    fontSize: 10,
    color: TEXT.secondary,
    letterSpacing: 1.5,
    marginTop: 2,
  },
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: GLASS.borderSubtle,
    marginBottom: SPACING.md,
  },
  tabButton: {
    flex: 1,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabButtonActive: {
    borderBottomColor: VOLT.primary,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: TEXT.secondary,
  },
  tabTextActive: {
    color: VOLT.primary,
  },
  contentContainer: {
    flex: 1,
    marginBottom: SPACING.md,
  },
  card: {
    flex: 1,
    padding: SPACING.md,
    backgroundColor: ONYX.surface,
  },
  editorToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: GLASS.borderSubtle,
    paddingBottom: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  editorToolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editorLangTag: {
    fontSize: 10,
    fontWeight: '700',
    color: VOLT.primary,
    letterSpacing: 1,
  },
  editorMetaText: {
    fontSize: 10,
    color: TEXT.secondary,
    letterSpacing: 0.5,
  },
  editorToolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolbarPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    backgroundColor: GLASS.background,
    borderWidth: 1,
    borderColor: GLASS.borderSubtle,
  },
  toolbarPillActive: {
    borderColor: VOLT.primary,
    backgroundColor: 'rgba(0, 136, 255, 0.15)',
  },
  toolbarPillText: {
    fontSize: 10,
    fontWeight: '600',
    color: TEXT.secondary,
  },
  toolbarPillTextActive: {
    color: VOLT.primary,
  },
  editorBody: {
    flex: 1,
    flexDirection: 'row',
  },
  gutterContainer: {
    paddingRight: SPACING.sm,
    marginRight: SPACING.xs,
    borderRightWidth: 1,
    borderRightColor: GLASS.borderSubtle,
    alignItems: 'flex-end',
  },
  gutterText: {
    fontFamily: 'monospace',
    fontSize: 14,
    lineHeight: 20,
    color: TEXT.secondary,
    opacity: 0.5,
    textAlign: 'right',
  },
  editorInput: {
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 14,
    lineHeight: 20,
    color: TEXT.primary,
    textAlignVertical: 'top',
    padding: 0,
    margin: 0,
  },
  packagesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: GLASS.borderSubtle,
    paddingBottom: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  packagesTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: TEXT.primary,
  },
  refreshLink: {
    fontSize: 11,
    fontWeight: 'bold',
    color: VOLT.primary,
  },
  scroll: {
    flex: 1,
  },
  packageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: GLASS.borderSubtle,
  },
  packageIcon: {
    marginRight: SPACING.sm,
  },
  packageName: {
    fontSize: 14,
    color: TEXT.primary,
  },
  footer: {
    paddingVertical: SPACING.sm,
  },
  executeButton: {
    backgroundColor: VOLT.primary,
    borderRadius: RADIUS.md,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  executeButtonDisabled: {
    opacity: 0.6,
  },
  executeButtonText: {
    color: ONYX.black,
    fontWeight: 'bold',
    fontSize: 14,
    letterSpacing: 1,
  },
  // Preview Styles
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.sm,
    backgroundColor: ONYX.surfaceElevated,
    borderBottomWidth: 1,
    borderBottomColor: GLASS.borderSubtle,
    gap: SPACING.sm,
  },
  previewInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ONYX.surface,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm,
    borderWidth: 1,
    borderColor: GLASS.borderSubtle,
  },
  previewProtocol: {
    fontSize: 12,
    marginRight: 6,
  },
  previewInput: {
    flex: 1,
    height: 36,
    fontFamily: 'monospace',
    fontSize: 12,
    color: TEXT.primary,
    padding: 0,
  },
  previewReloadButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(0, 136, 255, 0.15)',
    borderWidth: 1,
    borderColor: VOLT.primary,
  },
  previewReloadText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: VOLT.secondary,
  },
  previewWebView: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  previewLoading: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: ONYX.surface,
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  previewLoadingText: {
    fontSize: 12,
    color: TEXT.secondary,
    fontFamily: 'monospace',
  },
  previewErrorContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: ONYX.surface,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  previewErrorTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: VOLT.secondary,
  },
  previewErrorBody: {
    fontSize: 12,
    color: TEXT.secondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  previewRetryBtn: {
    marginTop: SPACING.sm,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: VOLT.primary,
  },
  previewRetryBtnText: {
    color: ONYX.black,
    fontWeight: 'bold',
    fontSize: 12,
  },
  terminalContainer: {
    flex: 1,
  },
  terminalActive: {
    opacity: 1,
    zIndex: 2,
  },
  terminalHidden: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
    zIndex: -1,
    pointerEvents: 'none',
  },
});
