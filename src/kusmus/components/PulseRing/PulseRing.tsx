/**
 * KUSMUS V1.0 — PulseRing Component
 * Animated expanding rings for the "Active Brain" dashboard indicator.
 */
import React from 'react';
import {View, StyleSheet} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import {VOLT} from '../../theme/colors';

interface PulseRingProps {
  size?: number;
  color?: string;
  ringCount?: number;
  isActive?: boolean;
}

const Ring: React.FC<{
  size: number;
  color: string;
  delay: number;
  duration: number;
  isActive: boolean;
}> = ({size, color, delay, duration, isActive}) => {
  const scale = useSharedValue(0.5);
  const ringOpacity = useSharedValue(0.8);

  React.useEffect(() => {
    if (isActive) {
      scale.value = withDelay(
        delay,
        withRepeat(
          withTiming(2.5, {duration, easing: Easing.out(Easing.ease)}),
          -1,
          false,
        ),
      );
      ringOpacity.value = withDelay(
        delay,
        withRepeat(
          withTiming(0, {duration, easing: Easing.out(Easing.ease)}),
          -1,
          false,
        ),
      );
    } else {
      scale.value = 0.5;
      ringOpacity.value = 0;
    }
  }, [isActive, delay, duration, scale, ringOpacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{scale: scale.value}],
    opacity: ringOpacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: color,
        },
        animatedStyle,
      ]}
    />
  );
};

export const PulseRing: React.FC<PulseRingProps> = ({
  size = 80,
  color = VOLT.primary,
  ringCount = 3,
  isActive = true,
}) => {
  const duration = 2000;

  return (
    <View style={[styles.container, {width: size * 3, height: size * 3}]}>
      {Array.from({length: ringCount}).map((_, i) => (
        <Ring
          key={i}
          size={size}
          color={color}
          delay={(duration / ringCount) * i}
          duration={duration}
          isActive={isActive}
        />
      ))}
      {/* Center dot */}
      <View
        style={[
          styles.centerDot,
          {
            width: size * 0.4,
            height: size * 0.4,
            borderRadius: (size * 0.4) / 2,
            backgroundColor: isActive ? color : '#333',
            shadowColor: color,
            shadowOpacity: isActive ? 0.8 : 0,
            shadowRadius: 15,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  centerDot: {
    position: 'absolute',
    shadowOffset: {width: 0, height: 0},
    elevation: 5,
  },
});
