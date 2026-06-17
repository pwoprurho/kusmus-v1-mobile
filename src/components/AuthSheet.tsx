import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Vibration } from 'react-native';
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

export const AuthSheet = observer(({ isVisible, onClose }: AuthSheetProps) => {
  const theme = useTheme();
  const styles = createStyles(theme);
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);

  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState('');

  const mode = authStore.isPinSet ? 'login' : 'create';
  const title = mode === 'create' 
    ? (isConfirming ? 'Confirm Your PIN' : 'Create a PIN') 
    : 'Enter Your PIN';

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
    setIsConfirming(false);
    setError('');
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

  const snapPoints = useMemo(() => ['60%', '75%'], []);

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
    marginBottom: 40,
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
});