/**
 * KUSMUS V1.0 — GlassmorphicCard Component
 * Reusable glass-effect card for the Onyx & Volt design system.
 */
import React from 'react';
import {View, StyleSheet, ViewProps, ViewStyle} from 'react-native';
import {GLASS, ONYX, RADIUS} from '../../theme/colors';

interface GlassmorphicCardProps extends ViewProps {
  children: React.ReactNode;
  glowColor?: string;
  glowIntensity?: number;
  borderRadius?: number;
  noBorder?: boolean;
}

export const GlassmorphicCard: React.FC<GlassmorphicCardProps> = ({
  children,
  style,
  glowColor = GLASS.border,
  glowIntensity = 0.08,
  borderRadius = RADIUS.lg,
  noBorder = false,
  ...rest
}) => {
  const cardStyle: ViewStyle = {
    backgroundColor: GLASS.background,
    borderRadius,
    borderWidth: noBorder ? 0 : 1,
    borderColor: glowColor,
    // Neon shadow glow
    shadowColor: glowColor.replace(/[\d.]+\)$/, '1)'),
    shadowOpacity: glowIntensity,
    shadowRadius: 20,
    shadowOffset: {width: 0, height: 0},
    elevation: 4,
  };

  return (
    <View style={[styles.container, cardStyle, style]} {...rest}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    padding: 16,
  },
});
