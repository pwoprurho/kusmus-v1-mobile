/**
 * KUSMUS V1.0 — Sovereign Onboarding Screen
 * Premium introduction to the KUSMUS ecosystem.
 */
import React, {useState} from 'react';
import {
  StyleSheet,
  View,
  Dimensions,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import {Text, Button} from 'react-native-paper';
import {observer} from 'mobx-react';
import {kusmusStore} from '../../store/KusmusStore';
import {useTheme} from '../../../hooks';
import LinearGradient from 'react-native-linear-gradient';

const {width, height} = Dimensions.get('window');

const SLIDES = [
  {
    title: 'Sovereign Intelligence',
    description:
      'Your data never leaves this device. KUSMUS architecture ensures zero-trust privacy with execution-grade security.',
    icon: '🛡️',
    color: ['#0072ff', '#00c6ff'],
  },
  {
    title: 'Federated Hive',
    description:
      'Participate in the global intelligence swarm. Share model weights securely to improve collective performance without leaking private context.',
    icon: '🐝',
    color: ['#FFD700', '#ED8F03'],
  },
  {
    title: 'Agentic Kushub',
    description:
      'Deploy specialized AI agents for real estate, finance, and design. Modular skills executed in a secure physical sandbox.',
    icon: '🤖',
    color: ['#6a11cb', '#2575fc'],
  },
];

export const OnboardingScreen = observer(() => {
  const theme = useTheme();
  const [currentSlide, setCurrentSlide] = useState(0);

  const handleNext = () => {
    if (currentSlide < SLIDES.length - 1) {
      setCurrentSlide(currentSlide + 1);
    } else {
      kusmusStore.completeOnboarding();
    }
  };

  const slide = SLIDES[currentSlide];

  return (
    <View
      style={[styles.container, {backgroundColor: theme.colors.background}]}>
      <LinearGradient
        colors={slide.color}
        style={styles.gradient}
        start={{x: 0, y: 0}}
        end={{x: 1, y: 1}}>
        <View style={styles.content}>
          <Text style={styles.icon}>{slide.icon}</Text>
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.description}>{slide.description}</Text>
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
  content: {
    alignItems: 'center',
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
  footer: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 40,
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
});
