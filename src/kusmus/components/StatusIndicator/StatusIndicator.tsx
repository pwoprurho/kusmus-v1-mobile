/**
 * KUSMUS V1.0 — StatusIndicator Component
 * Neon-glow status dots with pulse animation.
 */
import React from 'react';
import {View, StyleSheet, Text} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import {STATUS, TEXT} from '../../theme/colors';

type StatusType =
  | 'active'
  | 'idle'
  | 'loading'
  | 'error'
  | 'downloading'
  | 'syncing';

interface StatusIndicatorProps {
  status: StatusType;
  label?: string;
  size?: number;
  showLabel?: boolean;
}

const STATUS_COLORS: Record<StatusType, string> = {
  active: STATUS.active,
  idle: STATUS.idle,
  loading: STATUS.loading,
  error: STATUS.error,
  downloading: STATUS.downloading,
  syncing: STATUS.syncing,
};

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  label,
  size = 8,
  showLabel = true,
}) => {
  const opacity = useSharedValue(1);
  const scale = useSharedValue(1);
  const color = STATUS_COLORS[status];
  const shouldAnimate =
    status === 'active' || status === 'loading' || status === 'downloading';

  React.useEffect(() => {
    if (shouldAnimate) {
      const duration = status === 'loading' ? 600 : 2000;
      opacity.value = withRepeat(
        withSequence(
          withTiming(0.3, {duration: duration / 2, easing: Easing.ease}),
          withTiming(1, {duration: duration / 2, easing: Easing.ease}),
        ),
        -1,
        true,
      );
      scale.value = withRepeat(
        withSequence(
          withTiming(1.3, {duration: duration / 2, easing: Easing.ease}),
          withTiming(1, {duration: duration / 2, easing: Easing.ease}),
        ),
        -1,
        true,
      );
    } else {
      opacity.value = 1;
      scale.value = 1;
    }
  }, [status, shouldAnimate, opacity, scale]);

  const animatedDot = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{scale: scale.value}],
  }));

  const displayLabel =
    label || status.charAt(0).toUpperCase() + status.slice(1);

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.dot,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
            shadowColor: color,
            shadowOpacity: 0.6,
            shadowRadius: size,
          },
          animatedDot,
        ]}
      />
      {showLabel && (
        <Text style={[styles.label, {color: color}]}>{displayLabel}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    shadowOffset: {width: 0, height: 0},
    elevation: 3,
  },
  label: {
    fontSize: 11,
    fontFamily: 'Inter-Medium',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});
