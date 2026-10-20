import * as React from 'react';
import {Dimensions, StyleSheet} from 'react-native';

import {observer} from 'mobx-react';
import {NavigationContainer} from '@react-navigation/native';
import {Provider as PaperProvider} from 'react-native-paper';
import {BottomSheetModalProvider} from '@gorhom/bottom-sheet';
import {createDrawerNavigator} from '@react-navigation/drawer';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {KeyboardProvider} from 'react-native-keyboard-controller';
import {
  gestureHandlerRootHOC,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';

import {ttsStore, uiStore} from './src/store';
import {useTheme} from './src/hooks';
import {useDeepLinking} from './src/hooks/useDeepLinking';
import {Theme} from './src/utils/types';

import {l10n, initLocale} from './src/locales';
import {L10nContext} from './src/utils';
import {ROUTES} from './src/utils/navigationConstants';

import {
  SidebarContent,
  ModelsHeaderRight,
  PalHeaderRight,
  HeaderLeft,
  AppWithMigration,
  MemorySnapshotTrigger,
  TTSSetupSheet,
} from './src/components';
import {
  ChatScreen,
  ModelsScreen,
  SettingsScreen,
  BenchmarkScreen,
  AboutScreen,

  // Dev tools screen. Only available in debug mode.
  DevToolsScreen,
} from './src/screens';
import PalsScreen from './src/screens/PalsScreen';

// KUSMUS V1.0 screens
import {DashboardScreen} from './src/kusmus/screens/DashboardScreen/DashboardScreen';
import {BrainHubScreen} from './src/kusmus/screens/BrainHubScreen/BrainHubScreen';
import {KushubScreen} from './src/kusmus/screens/KushubScreen/KushubScreen';
import {PythonIdeScreen} from './src/kusmus/screens/PythonIdeScreen/PythonIdeScreen';
import {NewsScreen} from './src/kusmus/screens/NewsScreen/NewsScreen';
import {BiometricGateWrapper, OnboardingWrapper} from './src/kusmus/components';
import {TourGuideProvider} from 'rn-tourguide';
import LinearGradient from 'react-native-linear-gradient';

// Check if app is in debug mode
const isDebugMode = __DEV__;

const Drawer = createDrawerNavigator();

const screenWidth = Dimensions.get('window').width;

// Component that handles deep linking - must be inside NavigationContainer
const DeepLinkHandler = () => {
  useDeepLinking();
  return null;
};

const App = observer(() => {
  // Explicit throw checks to capture undefined screens in release crash logs
  if (!ChatScreen) throw new Error('[KUSMUS-CRASH] ChatScreen is undefined');
  if (!ModelsScreen) throw new Error('[KUSMUS-CRASH] ModelsScreen is undefined');
  if (!SettingsScreen) throw new Error('[KUSMUS-CRASH] SettingsScreen is undefined');
  if (!BenchmarkScreen) throw new Error('[KUSMUS-CRASH] BenchmarkScreen is undefined');
  if (!AboutScreen) throw new Error('[KUSMUS-CRASH] AboutScreen is undefined');
  if (!DevToolsScreen) throw new Error('[KUSMUS-CRASH] DevToolsScreen is undefined');
  if (!DashboardScreen) throw new Error('[KUSMUS-CRASH] DashboardScreen is undefined');
  if (!BrainHubScreen) throw new Error('[KUSMUS-CRASH] BrainHubScreen is undefined');
  if (!KushubScreen) throw new Error('[KUSMUS-CRASH] KushubScreen is undefined');
  if (!PythonIdeScreen) throw new Error('[KUSMUS-CRASH] PythonIdeScreen is undefined');
  if (!SidebarContent) throw new Error('[KUSMUS-CRASH] SidebarContent is undefined');
  if (!ModelsHeaderRight) throw new Error('[KUSMUS-CRASH] ModelsHeaderRight is undefined');
  if (!PalHeaderRight) throw new Error('[KUSMUS-CRASH] PalHeaderRight is undefined');
  if (!HeaderLeft) throw new Error('[KUSMUS-CRASH] HeaderLeft is undefined');
  if (!AppWithMigration) throw new Error('[KUSMUS-CRASH] AppWithMigration is undefined');
  if (!MemorySnapshotTrigger) throw new Error('[KUSMUS-CRASH] MemorySnapshotTrigger is undefined');
  if (!TTSSetupSheet) throw new Error('[KUSMUS-CRASH] TTSSetupSheet is undefined');
  if (!BiometricGateWrapper) throw new Error('[KUSMUS-CRASH] BiometricGateWrapper is undefined');
  if (!OnboardingWrapper) throw new Error('[KUSMUS-CRASH] OnboardingWrapper is undefined');
  if (!LinearGradient) throw new Error('[KUSMUS-CRASH] LinearGradient is undefined');

  const theme = useTheme();
  const styles = createStyles(theme);
  const currentL10n = l10n[uiStore.language];

  // Initialize locale with the current language
  React.useEffect(() => {
    initLocale(uiStore.language);
  }, []);

  // Initialize TTS store (memory gate + AppState/session listeners).
  // Fire-and-forget: `init()` is idempotent and swallows its own errors.
  React.useEffect(() => {
    ttsStore.init().catch(() => {
      // init() swallows its own errors; catch to satisfy no-floating-promises.
    });
  }, []);

  // Initialize KUSMUS BrainHub into PocketPal's ecosystem & start metrics tracking
  React.useEffect(() => {
    const {initializeBrainHubWithPocketPal} = require('./src/kusmus/store/initBrainHub');
    initializeBrainHubWithPocketPal();

    const {systemHealthService} = require('./src/kusmus/services/SystemHealthService');
    systemHealthService.start();

    return () => {
      systemHealthService.stop();
    };
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <MemorySnapshotTrigger />
      <SafeAreaProvider>
        <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
          <PaperProvider theme={theme}>
            <L10nContext.Provider value={currentL10n}>
              <NavigationContainer>
                <BiometricGateWrapper>
                  <OnboardingWrapper>
                    <TourGuideProvider
                      preventOutsideInteraction
                      androidStatusBarVisible
                      backdropColor="rgba(0, 0, 0, 0.7)">
                      <DeepLinkHandler />
                      <BottomSheetModalProvider>
                        <Drawer.Navigator
                    id="MainDrawer"
                    screenOptions={{
                      headerLeft: () => <HeaderLeft />,
                      drawerStyle: {
                        width: screenWidth > 400 ? 320 : screenWidth * 0.8,
                      },
                      headerStyle: {
                        backgroundColor: theme.colors.background,
                      },
                      headerTintColor: theme.colors.onBackground,
                      headerTitleStyle: styles.headerTitle,
                    }}
                    drawerContent={props => <SidebarContent {...props} />}>
                    <Drawer.Screen
                      name={ROUTES.CHAT}
                      component={gestureHandlerRootHOC(ChatScreen)}
                      options={{
                        headerShown: false,
                      }}
                    />
                    <Drawer.Screen
                      name={ROUTES.BENCHMARK}
                      component={gestureHandlerRootHOC(BenchmarkScreen)}
                      options={{
                        headerStyle: styles.headerWithoutDivider,
                        title: currentL10n.screenTitles.benchmark,
                      }}
                    />
                    <Drawer.Screen
                      name={ROUTES.SETTINGS}
                      component={gestureHandlerRootHOC(SettingsScreen)}
                      options={{
                        headerStyle: styles.headerWithoutDivider,
                        title: currentL10n.screenTitles.settings,
                      }}
                    />
                    <Drawer.Screen
                      name={ROUTES.APP_INFO}
                      component={gestureHandlerRootHOC(AboutScreen)}
                      options={{
                        headerStyle: styles.headerWithoutDivider,
                        title: currentL10n.screenTitles.appInfo,
                      }}
                    />

                    {/* Original Models Screen (Hidden from Sidebar, used for HF Search) */}
                    <Drawer.Screen
                      name={ROUTES.MODELS}
                      component={gestureHandlerRootHOC(ModelsScreen)}
                      options={{
                        headerStyle: styles.headerWithoutDivider,
                        title: currentL10n.screenTitles.models,
                      }}
                    />

                    {/* KUSMUS V1.0 Screens */}
                    <Drawer.Screen
                      name={ROUTES.KUSMUS_DASHBOARD}
                      component={gestureHandlerRootHOC(DashboardScreen)}
                      options={{
                        headerStyle: styles.headerWithoutDivider,
                        title: 'KUSMUS',
                      }}
                    />
                    <Drawer.Screen
                      name={ROUTES.KUSMUS_BRAIN_HUB}
                      component={gestureHandlerRootHOC(BrainHubScreen)}
                      options={{
                        headerStyle: styles.headerWithoutDivider,
                        title: 'Brain Hub',
                      }}
                    />
                    <Drawer.Screen
                      name={ROUTES.KUSMUS_KUSHUB}
                      component={gestureHandlerRootHOC(KushubScreen)}
                      options={{
                        headerStyle: styles.headerWithoutDivider,
                        title: 'KusHub',
                      }}
                    />
                    <Drawer.Screen
                      name={ROUTES.KUSMUS_PYTHON_IDE}
                      component={gestureHandlerRootHOC(PythonIdeScreen)}
                      options={{
                        headerStyle: styles.headerWithoutDivider,
                        title: 'Python IDE',
                      }}
                    />
                    <Drawer.Screen
                      name={ROUTES.KUSMUS_NEWS}
                      component={gestureHandlerRootHOC(NewsScreen)}
                      options={{
                        headerStyle: styles.headerWithoutDivider,
                        title: 'Global News',
                      }}
                    />

                    {/* Only show Dev Tools screen in debug mode */}
                    {isDebugMode && (
                      <Drawer.Screen
                        name={ROUTES.DEV_TOOLS}
                        component={gestureHandlerRootHOC(DevToolsScreen)}
                        options={{
                          headerStyle: styles.headerWithoutDivider,
                          title: 'Dev Tools',
                        }}
                      />
                    )}
                  </Drawer.Navigator>
                      <TTSSetupSheet />
                      </BottomSheetModalProvider>
                    </TourGuideProvider>
                  </OnboardingWrapper>
                </BiometricGateWrapper>
              </NavigationContainer>
            </L10nContext.Provider>
          </PaperProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
});

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
    },
    headerWithoutDivider: {
      elevation: 0,
      shadowOpacity: 0,
      borderBottomWidth: 0,
      backgroundColor: theme.colors.background,
    },
    headerWithDivider: {
      backgroundColor: theme.colors.background,
    },
    headerTitle: {
      ...theme.fonts.titleSmall,
    },
  });

// Wrap the App component with AppWithMigration to show migration UI when needed
const AppWithMigrationWrapper = () => {
  return (
    <AppWithMigration>
      <App />
    </AppWithMigration>
  );
};

export default AppWithMigrationWrapper;
