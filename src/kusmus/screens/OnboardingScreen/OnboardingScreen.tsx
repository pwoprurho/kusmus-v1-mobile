import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Dimensions,
  TouchableOpacity,
  ScrollView,
  Animated,
  Easing,
  Switch,
  TextInput,
  Alert,
} from 'react-native';
import { Text, Button } from 'react-native-paper';
import { observer } from 'mobx-react';
import { runInAction } from 'mobx';
import { kusmusStore } from '../../store/KusmusStore';
import { modelStore } from '../../../store';
import {
  GEMMA_3_1B_DISPATCHER,
  QWEN_25_CODER_05B_DISPATCHER,
} from '../../models/dispatcherModel';
import { UNIFIED_BRAIN_MODEL_ID } from '../../services/unifiedBrain';
import { ELITE_7_MODELS } from '../../models/elite7Models';
import { useTheme } from '../../../hooks';
import LinearGradient from 'react-native-linear-gradient';

const { width, height } = Dimensions.get('window');

// 3D Orbital Background component
const OrbitalBackground = () => {
  const rotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 20000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, [rotateAnim]);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const spinReverse = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg'],
  });

  return (
    <View style={styles.orbitContainer}>
      {/* Ring 1: rotateX(60deg) */}
      <Animated.View
        style={[
          styles.orbitRing,
          styles.ring1,
          {
            transform: [
              { perspective: 1000 },
              { rotateX: '60deg' },
              { rotateZ: spin },
            ],
          },
        ]}
      />
      {/* Ring 2: rotateY(60deg) */}
      <Animated.View
        style={[
          styles.orbitRing,
          styles.ring2,
          {
            transform: [
              { perspective: 1000 },
              { rotateY: '60deg' },
              { rotateZ: spin },
            ],
          },
        ]}
      />
      {/* Ring 3: rotateX(45deg) rotateY(45deg) */}
      <Animated.View
        style={[
          styles.orbitRing,
          styles.ring3,
          {
            transform: [
              { perspective: 1000 },
              { rotateX: '45deg' },
              { rotateY: '45deg' },
              { rotateZ: spinReverse },
            ],
          },
        ]}
      />
    </View>
  );
};

const SLIDES = [
  {
    title: 'Sovereign Intelligence',
    description:
      'Your data never leaves this device. KUSMUS architecture ensures zero-trust privacy with execution-grade security.',
    icon: '🛡️',
    color: ['#0072ff', '#00c6ff'],
  },
  {
    title: 'Elite Specialists',
    description:
      'Interact with intelligent specialists like Rurho, Onos, and Ogoro, each fine-tuned and running locally with custom logic.',
    icon: '👥',
    color: ['#FFD700', '#ED8F03'],
  },
  {
    title: 'Agentic Kushub',
    description:
      'Deploy specialized AI agents for real estate, finance, and design. Modular skills executed in a secure physical sandbox.',
    icon: '🤖',
    color: ['#6a11cb', '#2575fc'],
  },
  {
    title: 'Sovereign Security',
    description:
      'Configure access parameters. Secure your environment using optional fingerprint biometrics and/or a custom numeric passcode.',
    icon: '🔐',
    color: ['#111111', '#1f1f2e'],
    isSecuritySlide: true,
  },
  {
    title: 'Sovereign AI Brain',
    description:
      'Your on-device brain: Gemma 4 2B handles routing, vision, tools and chat in a single model.',
    icon: '🧠',
    color: ['#00f2fe', '#4facfe'],
    isModelSelectionSlide: true,
  },
];

export const OnboardingScreen = observer(() => {
  const theme = useTheme();
  const [currentSlide, setCurrentSlide] = useState(0);

  // Security config state
  const [useBio, setUseBio] = useState(false);
  const [passcode, setPasscode] = useState('');
  // Unified Brain: Gemma 4 2B is the single on-device model (no separate router)
  const targetModelId = UNIFIED_BRAIN_MODEL_ID;
  const legacyDispatcherIds = [
    QWEN_25_CODER_05B_DISPATCHER.id,
    GEMMA_3_1B_DISPATCHER.id,
  ];

  const modelInStore = modelStore.models.find(m => m.id === targetModelId);
  const isDownloaded = modelInStore ? modelInStore.isDownloaded : false;

  const slide = SLIDES[currentSlide];

  // Auto-start the Unified Brain download when the brain slide is active
  useEffect(() => {
    if (slide && slide.isModelSelectionSlide) {
      let model = modelStore.models.find(m => m.id === targetModelId);
      if (!model) {
        const flagshipModel = ELITE_7_MODELS.find(m => m.id === targetModelId);
        if (flagshipModel) {
          runInAction(() => {
            modelStore.models.push(flagshipModel);
          });
        }
        model = modelStore.models.find(m => m.id === targetModelId);
      }

      // Stop any leftover legacy router downloads — they are no longer needed
      for (const legacyId of legacyDispatcherIds) {
        modelStore.cancelDownload(legacyId).catch(() => {});
      }

      if (model && !model.isDownloaded) {
        modelStore.checkSpaceAndDownload(targetModelId).catch(err => {
          console.error('[Onboarding] Auto-download start failed:', err);
        });
      }
    }
  }, [slide?.isModelSelectionSlide, targetModelId]);

  const completeOnboardingFlow = (cancelActiveDownload = false) => {
    if (cancelActiveDownload) {
      modelStore.cancelDownload(targetModelId).catch(() => {});
    }

    // Save settings to store
    kusmusStore.setUseBiometrics(useBio);
    if (passcode.length >= 6) {
      kusmusStore.setAppPasscode(passcode);
    } else {
      kusmusStore.setAppPasscode(null);
    }

    // Gemma 4 is always the active brain (even while downloading / skipped)
    const {brainHubStore} = require('../../store/BrainHubStore');
    modelStore.setActiveModel(targetModelId);
    brainHubStore.setActiveElite('graphics');
    const targetModel = modelStore.models.find(m => m.id === targetModelId);
    if (targetModel?.isDownloaded) {
      brainHubStore.markModelDownloaded(targetModelId);
      modelStore.initContext(targetModel).catch(err => {
        console.warn('[Onboarding] Initial Unified Brain load error:', err);
      });
    }

    // Complete onboarding immediately
    kusmusStore.completeOnboarding();
  };

  const handleNext = () => {
    if (currentSlide < SLIDES.length - 1) {
      setCurrentSlide(currentSlide + 1);
    } else {
      if (passcode.trim() && passcode.trim().length < 6) {
        Alert.alert(
          'Security Constraint',
          'A passcode must be at least 6 digits long. Clear the field if you prefer no passcode.'
        );
        return;
      }
      if (!isDownloaded) {
        const progressPct = Math.round(modelInStore?.progress ?? 0);
        Alert.alert(
          'Download in Progress',
          `Your model is currently downloading (${progressPct}%). How would you like to proceed?`,
          [
            {text: 'Wait Here', style: 'cancel'},
            {
              text: 'Continue in Background',
              onPress: () => completeOnboardingFlow(false),
            },
            {
              text: 'Skip for Now',
              style: 'destructive',
              onPress: () => completeOnboardingFlow(true),
            },
          ]
        );
        return;
      }

      completeOnboardingFlow(false);
    }
  };

  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <LinearGradient
        colors={slide.color}
        style={styles.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}>

        {/* Render animated 3D Orbital Background */}
        <OrbitalBackground />

        <View style={styles.content}>
          <Text style={styles.icon}>{slide.icon}</Text>
          <Text style={styles.title}>{slide.title}</Text>

          {slide.isModelSelectionSlide ? (
            <View style={styles.modelSelectionContainer}>
              <View style={[styles.modelCard, styles.modelCardSelected]}>
                <View style={styles.badgeRow}>
                  <Text style={styles.modelTitle}>⭐ Gemma 4 2B — Unified Brain</Text>
                  <View style={styles.recBadge}>
                    <Text style={styles.recBadgeText}>ALL-IN-ONE</Text>
                  </View>
                </View>
                <Text style={styles.modelSubtitle}>One model for routing, vision, device tools, reasoning and chat. No extra router, no routing delay.</Text>
                <Text style={styles.modelMeta}>Size: ~1.1 GB | RAM: 1.5 GB+</Text>
              </View>

              {/* Live Download Status & Progress Bar */}
              <View style={styles.progressContainer}>
                {modelInStore?.isDownloaded ? (
                  <Text style={styles.progressText}>✓ Model fully installed and ready!</Text>
                ) : (modelInStore?.progress ?? 0) > 0 ? (
                  <View style={{ width: '100%', marginTop: 8 }}>
                    <View style={styles.progressBarBg}>
                      <View style={[styles.progressBarFill, { width: `${modelInStore!.progress}%` }]} />
                    </View>
                    <Text style={styles.progressText}>
                      Downloading: {Math.round(modelInStore!.progress)}% {modelInStore!.downloadSpeed ? `(${modelInStore!.downloadSpeed})` : ''}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.progressText}>Initializing download connection...</Text>
                )}

                {/* Non-blocking background download or skip buttons */}
                {modelInStore && !modelInStore.isDownloaded && (
                  <View style={{ width: '100%', alignItems: 'center' }}>
                    <TouchableOpacity
                      style={styles.continueInBackgroundBtn}
                      onPress={() => completeOnboardingFlow(false)}
                    >
                      <Text style={styles.continueInBackgroundText}>
                        ⚡ Continue into App (Download in background) ➔
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.skipDownloadBtn}
                      onPress={() => completeOnboardingFlow(true)}
                    >
                      <Text style={styles.skipDownloadText}>
                        Skip download for now (Set up later on Wi-Fi)
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          ) : !slide.isSecuritySlide ? (
            <Text style={styles.description}>{slide.description}</Text>
          ) : (
            <View style={styles.securityConfigBox}>
              <View style={styles.configRow}>
                <Text style={styles.configLabel}>Enable Fingerprint Biometrics</Text>
                <Switch
                  value={useBio}
                  onValueChange={setUseBio}
                  trackColor={{ false: '#444', true: '#0072ff' }}
                  thumbColor={'#fff'}
                />
              </View>

              <View style={styles.passcodeBox}>
                <Text style={styles.configLabel}>Optional Numeric Passcode (min 6 digits)</Text>
                <TextInput
                  secureTextEntry
                  keyboardType="numeric"
                  maxLength={8}
                  placeholder="Set Passcode"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  value={passcode}
                  onChangeText={setPasscode}
                  style={styles.passcodeInput}
                />
              </View>
            </View>
          )}
        </View>
      </LinearGradient>

      <View style={styles.footer}>
        <View style={styles.pagination}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor:
                    i === currentSlide ? '#fff' : 'rgba(255,255,255,0.3)',
                },
              ]}
            />
          ))}
        </View>

        <Button
          mode="contained"
          onPress={handleNext}
          style={styles.button}
          contentStyle={styles.buttonContent}
          labelStyle={styles.buttonLabel}>
          {currentSlide === SLIDES.length - 1 ? 'ACTIVATE SOVEREIGNTY' : 'NEXT'}
        </Button>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  orbitContainer: {
    position: 'absolute',
    width: width * 1.2,
    height: width * 1.2,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.25,
  },
  orbitRing: {
    position: 'absolute',
    borderRadius: (width * 1.2) / 2,
    borderWidth: 2,
    shadowColor: '#0072ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 4,
  },
  ring1: {
    width: '100%',
    height: '100%',
    borderColor: 'rgba(0, 114, 255, 0.6)',
  },
  ring2: {
    width: '80%',
    height: '80%',
    borderColor: 'rgba(0, 255, 136, 0.4)',
  },
  ring3: {
    width: '60%',
    height: '60%',
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  content: {
    alignItems: 'center',
    width: '100%',
    zIndex: 10,
  },
  icon: {
    fontSize: 80,
    marginBottom: 30,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 20,
    fontFamily: 'Garamond',
  },
  description: {
    fontSize: 18,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    lineHeight: 28,
  },
  securityConfigBox: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginTop: 10,
  },
  configRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    width: '100%',
  },
  configLabel: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
    flex: 1,
    paddingRight: 10,
  },
  passcodeBox: {
    width: '100%',
  },
  passcodeInput: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    color: '#fff',
    padding: 12,
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 18,
    letterSpacing: 4,
    marginTop: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  footer: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 40,
    zIndex: 20,
  },
  pagination: {
    flexDirection: 'row',
    marginBottom: 30,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 5,
  },
  button: {
    width: '100%',
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  buttonContent: {
    height: 56,
  },
  buttonLabel: {
    color: '#000',
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  modelSelectionContainer: {
    width: '100%',
    marginTop: 6,
    gap: 10,
  },
  modelCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modelCardSelected: {
    borderColor: '#00f2fe',
    backgroundColor: 'rgba(0,242,254,0.12)',
    shadowColor: '#00f2fe',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    flexWrap: 'wrap',
    gap: 6,
  },
  recBadge: {
    backgroundColor: '#00f2fe',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  recBadgeText: {
    color: '#000',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  modelTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  modelSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    marginBottom: 8,
  },
  modelMeta: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.5)',
    fontFamily: 'monospace',
  },
  progressContainer: {
    width: '100%',
    alignItems: 'center',
    marginTop: 8,
  },
  progressText: {
    fontSize: 13,
    color: '#fff',
    textAlign: 'center',
    fontWeight: '500',
    marginTop: 6,
  },
  progressBarBg: {
    width: '100%',
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#00f2fe',
    borderRadius: 4,
  },
  continueInBackgroundBtn: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0, 242, 254, 0.4)',
  },
  continueInBackgroundText: {
    color: '#00f2fe',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  skipDownloadBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginTop: 8,
  },
  skipDownloadText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 12,
    textDecorationLine: 'underline',
  },
});
