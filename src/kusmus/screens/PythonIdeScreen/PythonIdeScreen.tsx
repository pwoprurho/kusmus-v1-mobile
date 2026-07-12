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
import {GlassmorphicCard} from '../../components/GlassmorphicCard/GlassmorphicCard';
import {StatusIndicator} from '../../components/StatusIndicator/StatusIndicator';
import {pythonBridgeService} from '../../services/PythonBridgeService';
import {intelligenceStore} from '../../store/IntelligenceStore';
import {ONYX, VOLT, TEXT, GLASS, RADIUS, SPACING} from '../../theme/colors';

type Tab = 'editor' | 'packages' | 'console';

export const PythonIdeScreen: React.FC = observer(() => {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<Tab>('editor');
  
  // Code Editor state
  const [code, setCode] = useState<string>(
    `# KUSMUS Local Python Environment Test\nimport sys\nprint("Python version:", sys.version)\n\n# Let's perform a simple matrix check\nimport numpy as np\narr = np.array([[1, 2], [3, 4]])\nprint("Numpy Array:\\n", arr)\n`
  );

  // Executing state
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [consoleOutput, setConsoleOutput] = useState<string>('Console idle. Press Execute to run code.');
  const [isError, setIsError] = useState<boolean>(false);

  // Packages loading state
  const [isPackagesLoading, setIsPackagesLoading] = useState<boolean>(false);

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
    setConsoleOutput('Running Python script...');
    setIsError(false);
    setActiveTab('console');

    try {
      const result = await pythonBridgeService.executeDynamicPython(code);
      if (result.success) {
        let outputText = '';
        if (typeof result.data === 'string') {
          outputText = result.data;
        } else if (result.data && typeof result.data === 'object') {
          outputText = result.data.output || JSON.stringify(result.data, null, 2);
        } else {
          outputText = 'Execution succeeded with no returned output.';
        }
        setConsoleOutput(outputText || 'Execution completed with empty output.');
      } else {
        setIsError(true);
        setConsoleOutput(result.error || 'Unknown execution failure.');
      }
    } catch (err: any) {
      setIsError(true);
      setConsoleOutput(err.message || 'Fatal execution error.');
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <View style={[styles.container, {paddingTop: insets.top, paddingBottom: insets.bottom}]}>
      {/* HUD Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>PYTHON IDE</Text>
          <Text style={styles.subtitle}>OFFLINE PLAYGROUND & COMPILER</Text>
        </View>
        <StatusIndicator status="active" label="COMPILER READY" size={6} />
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        {(['editor', 'packages', 'console'] as Tab[]).map(tab => (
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

        {activeTab === 'console' && (
          <GlassmorphicCard style={styles.card}>
            <ScrollView style={styles.consoleScroll}>
              <Text style={[styles.consoleText, isError && styles.consoleError]}>
                {consoleOutput}
              </Text>
            </ScrollView>
          </GlassmorphicCard>
        )}
      </View>

      {/* Action Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleExecute}
          disabled={isExecuting}
          style={[styles.executeButton, isExecuting && styles.executeButtonDisabled]}>
          {isExecuting ? (
            <ActivityIndicator color={ONYX.black} size="small" />
          ) : (
            <Text style={styles.executeButtonText}>RUN PYTHON SCRIPT</Text>
          )}
        </TouchableOpacity>
      </View>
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
  editorInput: {
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 14,
    color: TEXT.primary,
    textAlignVertical: 'top',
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
  consoleScroll: {
    flex: 1,
  },
  consoleText: {
    fontFamily: 'monospace',
    fontSize: 13,
    color: '#00FF66', // Console green output
    lineHeight: 18,
  },
  consoleError: {
    color: '#FF3366', // Error red console output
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
});
