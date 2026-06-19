import React from 'react';
import {StyleSheet, View, Text, TouchableOpacity, Dimensions} from 'react-native';
import {observer} from 'mobx-react';
import {kusmusStore} from '../store/KusmusStore';
import {VOLT, ONYX, TEXT} from '../theme/colors';

const {width, height} = Dimensions.get('window');

const TUTORIAL_STEPS = [
  {
    step: 1,
    title: 'Step 1: Swapping Your Brain Hub',
    description: 'Tap the Chevron/Pal switcher at the bottom to select or configure your active local model.',
  },
  {
    step: 2,
    title: 'Step 2: Upload Documents Securely',
    description: 'Use the attachment (+) menu inside the chat input panel to select and index files directly into the offline RAG system.',
  },
  {
    step: 3,
    title: 'Step 3: Enable Sovereignty Companions',
    description: 'Switch to the KUSHUB skills page and toggle screensharing or video overlay for advanced features.',
  },
];

export const TutorialOverlay = observer(() => {
  const currentStep = kusmusStore.tutorialStep;

  if (currentStep < 1 || currentStep > 3) {
    return null;
  }

  const stepInfo = TUTORIAL_STEPS.find(s => s.step === currentStep);
  if (!stepInfo) return null;

  const handleNext = () => {
    kusmusStore.setTutorialStep(currentStep + 1);
  };

  return (
    <View style={styles.overlayContainer} pointerEvents="box-none">
      {/* Dimmed backdrop background */}
      <View style={styles.backdrop} />

      <View style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.stepText}>ONBOARDING TUTORIAL</Text>
          <Text style={styles.stepIndicator}>{currentStep}/3</Text>
        </View>

        <Text style={styles.title}>{stepInfo.title}</Text>
        <Text style={styles.description}>{stepInfo.description}</Text>

        <TouchableOpacity style={styles.button} onPress={handleNext} activeOpacity={0.8}>
          <Text style={styles.buttonText}>
            {currentStep === 3 ? 'GOT IT, START USING APP' : 'NEXT STEP'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  overlayContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  card: {
    width: width * 0.85,
    backgroundColor: 'rgba(28, 28, 30, 0.85)',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 10},
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  stepText: {
    color: VOLT.primary,
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  stepIndicator: {
    color: TEXT.tertiary,
    fontSize: 12,
    fontWeight: 'bold',
  },
  title: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  description: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 24,
  },
  button: {
    backgroundColor: VOLT.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: ONYX.black,
    fontWeight: 'bold',
    fontSize: 14,
    letterSpacing: 1,
  },
});
