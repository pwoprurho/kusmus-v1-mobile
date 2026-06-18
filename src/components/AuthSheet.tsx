import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Vibration, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { BottomSheetModal, BottomSheetBackdrop } from '@gorhom/bottom-sheet';
import { observer } from 'mobx-react';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTheme } from '../hooks';
import { authStore } from '../store/AuthStore';
import { Theme } from '../utils/types';

interface AuthSheetProps {
  isVisible: boolean;
  onClose: () => void;
}

const PIN_LENGTH = 6;

const PasswordStrengthIndicator = ({ password, theme }: { password: string, theme: Theme }) => {
  const hasMinLength = password.length >= 8;
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  const hasUppercase = /[A-Z]/.test(password);

  let strength = 0;
  if (hasMinLength) strength++;
  if (hasNumber) strength++;
  if (hasSymbol) strength++;
  if (hasUppercase) strength++;

  let color = theme.colors.error;
  if (strength >= 4) color = theme.colors.primary;
  else if (strength >= 2) color = theme.colors.tertiary;

  return (
    <View style={{ width: '100%', marginTop: 8 }}>
      <View style={{ flexDirection: 'row', height: 4, borderRadius: 2, overflow: 'hidden' }}>
        {[1, 2, 3, 4].map((level) => (
          <View
            key={level}
            style={{
              flex: 1,
              backgroundColor: strength >= level ? color : theme.colors.elevation.level3,
              marginRight: level < 4 ? 4 : 0,
            }}
          />
        ))}
      </View>
      <Text style={{ ...theme.fonts.labelSmall, color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
        {strength < 2 ? 'Weak' : strength < 4 ? 'Fair' : 'Strong'}
      </Text>
    </View>
  );
};

export const AuthSheet = observer(({ isVisible, onClose }: AuthSheetProps) => {
  const theme = useTheme();
  const styles = createStyles(theme);
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);

  const [authType, setAuthType] = useState<'pin' | 'password'>('pin');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState('');

  const mode = authStore.isPinSet ? 'login' : 'create';
  
  let title = '';
  if (mode === 'create') {
    title = isConfirming ? `Confirm Your ${authType === 'pin' ? 'PIN' : 'Password'}` : `Create a ${authType === 'pin' ? 'PIN' : 'Password'}`;
  } else {
    title = `Enter Your ${authType === 'pin' ? 'PIN' : 'Password'}`;
  }

  useEffect(() => {
    if (isVisible) {
      bottomSheetModalRef.current?.present();
    } else {
      bottomSheetModalRef.current?.dismiss();
    }
  }, [isVisible]);

  const resetState = () => {
    setPin('');
    setConfirmPin('');
    setPassword('');
    setConfirmPassword('');
    setIsConfirming(false);
    setError('');
  };

  const submitPassword = async () => {
    if (error) setError('');

    if (mode === 'create') {
      if (!isConfirming) {
        if (password.length < 4) {
          setError('Password must be at least 4 characters.');
          return;
        }
        setIsConfirming(true);
      } else {
        if (password === confirmPassword) {
          await authStore.setPassword(password);
          onClose();
          resetState();
        } else {
          Vibration.vibrate(100);
          setError('Passwords do not match. Please try again.');
          setTimeout(() => resetState(), 1000);
        }
      }
    } else { // mode === 'login'
      const success = await authStore.validatePassword(password);
      if (success) {
        onClose();
        resetState();
      } else {
        Vibration.vibrate(100);
        setError('Incorrect Password. Please try again.');
        setTimeout(() => setPassword(''), 1000);
      }
    }
  };

  const handlePinChange = async (newPin: string) => {
    if (error) setError('');

    if (mode === 'create') {
      if (!isConfirming) {
        setPin(newPin);
        if (newPin.length === PIN_LENGTH) {
          setIsConfirming(true);
        }
      } else {
        setConfirmPin(newPin);
        if (newPin.length === PIN_LENGTH) {
          if (pin === newPin) {
            await authStore.setPin(pin);
            onClose();
            resetState();
          } else {
            Vibration.vibrate(100);
            setError('PINs do not match. Please try again.');
            setTimeout(() => {
              resetState();
            }, 1000);
          }
        }
      }
    } else { // mode === 'login'
      setPin(newPin);
      if (newPin.length === PIN_LENGTH) {
        const success = await authStore.unlock(newPin);
        if (success) {
          onClose();
          resetState();
        } else {
          Vibration.vibrate(100);
          setError('Incorrect PIN. Please try again.');
          setTimeout(() => {
            setPin('');
          }, 1000);
        }
      }
    }
  };

  const handleKeyPress = (key: string) => {
    const currentPin = isConfirming ? confirmPin : pin;
    if (currentPin.length < PIN_LENGTH) {
      handlePinChange(currentPin + key);
    }
  };

  const handleDelete = () => {
    const currentPin = isConfirming ? confirmPin : pin;
    if (currentPin.length > 0) {
      handlePinChange(currentPin.slice(0, -1));
    }
  };

  const snapPoints = useMemo(() => ['70%', '90%'], []);

  const renderBackdrop = React.useCallback(
    (props: any) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="none"
      />
    ),
    [],
  );

  const PinDots = () => {
    const currentPinLength = (isConfirming ? confirmPin : pin).length;
    return (
      <View style={styles.dotsContainer}>
        {Array.from({ length: PIN_LENGTH }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              index < currentPinLength ? styles.dotFilled : {},
              error ? styles.dotError : {},
            ]}
          />
        ))}
      </View>
    );
  };

  const KeypadButton = ({ value, onPress }: { value: string; onPress: (val: string) => void }) => (
    <TouchableOpacity style={styles.keypadButton} onPress={() => onPress(value)}>
      <Text style={styles.keypadText}>{value}</Text>
    </TouchableOpacity>
  );

  return (
    <BottomSheetModal
      ref={bottomSheetModalRef}
      index={1}
      snapPoints={snapPoints}
      onDismiss={() => {
        onClose();
        resetState();
      }}
      backdropComponent={renderBackdrop}
      handleComponent={null}
      backgroundStyle={{ backgroundColor: theme.colors.elevation.level2 }}
    >
      <View style={styles.contentContainer}>
        <Text style={styles.title}>{title}</Text>
        
        {authType === 'pin' ? (
          <>
            <PinDots />
            {error ? <Text style={styles.errorText}>{error}</Text> : <View style={styles.errorPlaceholder} />}

            <View style={styles.keypadContainer}>
              {[
                ['1', '2', '3'],
                ['4', '5', '6'],
                ['7', '8', '9'],
              ].map((row, rowIndex) => (
                <View key={rowIndex} style={styles.keypadRow}>
                  {row.map(key => (
                    <KeypadButton key={key} value={key} onPress={handleKeyPress} />
                  ))}
                </View>
              ))}
              <View style={styles.keypadRow}>
                <View style={styles.keypadButton} />
                <KeypadButton value="0" onPress={handleKeyPress} />
                <TouchableOpacity style={styles.keypadButton} onPress={handleDelete}>
                  <Icon name="backspace-outline" size={28} color={theme.colors.onSurface} />
                </TouchableOpacity>
              </View>
            </View>
          </>
        ) : (
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.passwordContainer}>
            <TextInput
              style={[styles.passwordInput, error ? { borderColor: theme.colors.error } : {}]}
              secureTextEntry
              autoFocus
              placeholder={isConfirming ? "Confirm Password" : "Enter Password"}
              placeholderTextColor={theme.colors.onSurfaceVariant}
              value={isConfirming ? confirmPassword : password}
              onChangeText={isConfirming ? setConfirmPassword : setPassword}
              onSubmitEditing={submitPassword}
              returnKeyType="done"
            />
            {mode === 'create' && !isConfirming && (
              <PasswordStrengthIndicator password={password} theme={theme} />
            )}
            {error ? <Text style={styles.errorText}>{error}</Text> : <View style={styles.errorPlaceholder} />}
            <TouchableOpacity style={styles.submitButton} onPress={submitPassword}>
              <Text style={styles.submitButtonText}>{mode === 'create' && !isConfirming ? 'Next' : 'Submit'}</Text>
            </TouchableOpacity>
          </KeyboardAvoidingView>
        )}

        <TouchableOpacity 
          style={styles.toggleButton} 
          onPress={() => {
            setAuthType(prev => prev === 'pin' ? 'password' : 'pin');
            resetState();
          }}
        >
          <Text style={styles.toggleText}>
            Use {authType === 'pin' ? 'Alphanumeric Password' : 'PIN'}
          </Text>
        </TouchableOpacity>
      </View>
    </BottomSheetModal>
  );
});

const createStyles = (theme: Theme) => StyleSheet.create({
  contentContainer: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 40,
    paddingHorizontal: 20,
  },
  title: {
    ...theme.fonts.headlineSmall,
    color: theme.colors.onSurface,
    marginBottom: 24,
  },
  dotsContainer: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.outline,
    marginHorizontal: 12,
  },
  dotFilled: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  dotError: {
    backgroundColor: theme.colors.error,
    borderColor: theme.colors.error,
  },
  errorText: {
    ...theme.fonts.bodyMedium,
    color: theme.colors.error,
    height: 40,
    textAlign: 'center',
  },
  errorPlaceholder: {
    height: 40,
  },
  keypadContainer: {
    marginTop: 'auto',
    marginBottom: 20,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
    width: '100%',
  },
  keypadButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.elevation.level1,
  },
  keypadText: {
    ...theme.fonts.displaySmall,
    color: theme.colors.onSurface,
  },
  toggleButton: {
    padding: 16,
    marginBottom: 20,
    marginTop: 'auto',
  },
  toggleText: {
    ...theme.fonts.labelLarge,
    color: theme.colors.primary,
  },
  passwordContainer: {
    width: '100%',
    paddingHorizontal: 20,
    marginTop: 20,
    flex: 1,
  },
  passwordInput: {
    width: '100%',
    height: 56,
    borderWidth: 1,
    borderColor: theme.colors.outline,
    borderRadius: 8,
    paddingHorizontal: 16,
    color: theme.colors.onSurface,
    ...theme.fonts.bodyLarge,
    backgroundColor: theme.colors.elevation.level1,
  },
  submitButton: {
    width: '100%',
    height: 56,
    backgroundColor: theme.colors.primary,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  submitButtonText: {
    ...theme.fonts.labelLarge,
    color: theme.colors.onPrimary,
  },
});