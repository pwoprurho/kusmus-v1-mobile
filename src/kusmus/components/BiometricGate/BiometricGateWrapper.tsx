/**
 * KUSMUS V1.0 — Biometric Gate Wrapper
 * Wraps the application to enforce biometric authentication on launch.
 */
import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  TextInput,
  Animated,
  Easing,
} from 'react-native';
import {observer} from 'mobx-react';
import {biometricGate} from '../../services/BiometricGate';
import {kusmusStore} from '../../store/KusmusStore';
import {ONYX, VOLT, TEXT, SPACING, RADIUS} from '../../theme/colors';
import {PulseRing} from '../PulseRing/PulseRing';

interface Props {
  children: React.ReactNode;
}

export const BiometricGateWrapper: React.FC<Props> = observer(({children}) => {
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleAuthenticate = async () => {
    setIsAuthenticating(true);
    setAuthError(null);

    try {
      const result = await biometricGate.authenticate();
      if (result.success) {
        kusmusStore.setAuthenticated(true);
      } else {
        setAuthError(result.error || 'Authentication failed');
      }
    } catch (_e) {
      setAuthError('An unexpected error occurred');
    } finally {
      setIsAuthenticating(false);
    }
  };

  useEffect(() => {
    // Initial check and auto-auth
    const init = async () => {
      await biometricGate.initialize();
      
      // If biometrics and passcode are both disabled, bypass authentication automatically
      if (!kusmusStore.useBiometrics && !kusmusStore.appPasscode) {
        kusmusStore.setAuthenticated(true);
        return;
      }

      if (kusmusStore.useBiometrics && biometricGate.isSupported) {
        handleAuthenticate();
      } else if (!kusmusStore.useBiometrics && kusmusStore.appPasscode) {
        // Just wait for user to enter passcode
      } else {
        kusmusStore.setAuthenticated(true);
      }
    };
    init();
  }, []);

  // --- Rotation Animations for Orbital Background ---
  const rotateAnim1 = React.useRef(new Animated.Value(0)).current;
  const rotateAnim2 = React.useRef(new Animated.Value(0)).current;
  const rotateAnim3 = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (kusmusStore.isAuthenticated) return;

    const startOrbit = (value: Animated.Value, duration: number, reverse = false) => {
      Animated.loop(
        Animated.timing(value, {
          toValue: reverse ? -360 : 360,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();
    };

    startOrbit(rotateAnim1, 20000); // 20s ring 1
    startOrbit(rotateAnim2, 30000); // 30s ring 2
    startOrbit(rotateAnim3, 25000, true); // 25s ring 3 (reverse)
  }, [rotateAnim1, rotateAnim2, rotateAnim3]);

  // Passcode entry state
  const [enteredPasscode, setEnteredPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState(false);

  const handlePasscodeSubmit = () => {
    if (enteredPasscode === kusmusStore.appPasscode) {
      setPasscodeError(false);
      kusmusStore.setAuthenticated(true);
    } else {
      setPasscodeError(true);
      setEnteredPasscode('');
    }
  };

  if (kusmusStore.isAuthenticated || (!kusmusStore.useBiometrics && !kusmusStore.appPasscode)) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={ONYX.black} />

      {/* --- 3D ORBITAL BACKGROUND --- */}
      <View style={styles.orbitContainer}>
        <Animated.View 
          style={[
            styles.orbitRing, 
            {
              borderColor: 'rgba(0, 114, 255, 0.6)',
              transform: [
                {perspective: 1000},
                {rotateX: '60deg'},
                {
                  rotateZ: rotateAnim1.interpolate({
                    inputRange: [0, 360],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
              ],
            },
          ]} 
        />
        <Animated.View 
          style={[
            styles.orbitRing, 
            {
              width: '80%',
              height: '80%',
              borderColor: 'rgba(0, 255, 136, 0.4)',
              transform: [
                {perspective: 1000},
                {rotateY: '60deg'},
                {
                  rotateZ: rotateAnim2.interpolate({
                    inputRange: [0, 360],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
              ],
            },
          ]} 
        />
        <Animated.View 
          style={[
            styles.orbitRing, 
            {
              width: '60%',
              height: '60%',
              borderColor: 'rgba(255, 255, 255, 0.3)',
              transform: [
                {perspective: 1000},
                {rotateX: '45deg'},
                {rotateY: '45deg'},
                {
                  rotateZ: rotateAnim3.interpolate({
                    inputRange: [-360, 360],
                    outputRange: ['-360deg', '360deg'],
                  }),
                },
              ],
            },
          ]} 
        />
      </View>

      <View style={styles.content}>
        <View style={styles.logoContainer}>
          <PulseRing size={120} color={VOLT.primary} />
          <Text style={styles.logoText}>KUSMUS</Text>
        </View>

        <View style={styles.statusBox}>
          <Text style={styles.title}>System Locked</Text>
          <Text style={styles.subtitle}>
            {kusmusStore.useBiometrics 
              ? 'Biometric verification required to access sovereign intelligence.'
              : 'Enter passcode to access sovereign intelligence.'}
          </Text>
        </View>

        {kusmusStore.appPasscode && (
          <View style={{width: '100%', marginBottom: 20}}>
            <TextInput
              secureTextEntry
              keyboardType="numeric"
              maxLength={8}
              placeholder="Enter Passcode"
              placeholderTextColor={TEXT.tertiary}
              value={enteredPasscode}
              onChangeText={(text) => {
                setEnteredPasscode(text);
                if (text.length >= 4 && text === kusmusStore.appPasscode) {
                  kusmusStore.setAuthenticated(true);
                }
              }}
              style={{
                backgroundColor: ONYX.surfaceCard,
                color: TEXT.primary,
                padding: 16,
                borderRadius: RADIUS.md,
                textAlign: 'center',
                fontSize: 20,
                letterSpacing: 8,
                borderWidth: 1,
                borderColor: passcodeError ? '#FF1744' : 'transparent',
              }}
            />
            {passcodeError && (
              <Text style={{color: '#FF1744', fontSize: 12, textAlign: 'center', marginTop: 4}}>
                Incorrect passcode. Try again.
              </Text>
            )}
          </View>
        )}

        {authError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{authError}</Text>
          </View>
        )}

        {kusmusStore.useBiometrics && biometricGate.isSupported && (
          <TouchableOpacity
            style={[
              styles.authButton,
              isAuthenticating && styles.authButtonDisabled,
            ]}
            onPress={handleAuthenticate}
            disabled={isAuthenticating}>
            {isAuthenticating ? (
              <ActivityIndicator color={ONYX.black} />
            ) : (
              <Text style={styles.authButtonText}>
                UNLOCK WITH {biometricGate.getDisplayName().toUpperCase()}
              </Text>
            )}
          </TouchableOpacity>
        )}

        <Text style={styles.footerText}>
          SECURE ENCLAVE ACTIVE • AES-256 ENCRYPTED
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ONYX.black,
    justifyContent: 'center',
    alignItems: 'center',
  },
  orbitContainer: {
    position: 'absolute',
    width: '120%',
    height: '120%',
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.15,
  },
  orbitRing: {
    position: 'absolute',
    borderWidth: 1,
    borderRadius: 9999, // Perfect circle
    width: '100%',
    height: '100%',
  },
  content: {
    width: '80%',
    alignItems: 'center',
  },
  logoContainer: {
    marginBottom: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    position: 'absolute',
    fontSize: 18,
    fontFamily: 'Inter-ExtraBold',
    color: VOLT.primary,
    letterSpacing: 4,
    marginTop: 4,
  },
  statusBox: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: TEXT.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  errorBox: {
    backgroundColor: 'rgba(255, 23, 68, 0.1)',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 23, 68, 0.3)',
    marginBottom: 20,
    width: '100%',
  },
  errorText: {
    color: '#FF1744',
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    textAlign: 'center',
  },
  authButton: {
    backgroundColor: VOLT.primary,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: RADIUS.lg,
    width: '100%',
    alignItems: 'center',
    shadowColor: VOLT.primary,
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  authButtonDisabled: {
    opacity: 0.7,
  },
  authButtonText: {
    color: ONYX.black,
    fontSize: 14,
    fontFamily: 'Inter-ExtraBold',
    letterSpacing: 1,
  },
  footerText: {
    marginTop: 40,
    fontSize: 10,
    fontFamily: 'Inter-Medium',
    color: TEXT.tertiary,
    letterSpacing: 2,
  },
});
