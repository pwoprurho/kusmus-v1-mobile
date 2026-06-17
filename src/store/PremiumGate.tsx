import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { observer } from 'mobx-react';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { premiumStore } from '../../store/PremiumStore';
import { useTheme } from '../../hooks';
import { Theme } from '../../utils/types';

interface PremiumGateProps {
  children: React.ReactNode;
  featureName: string;
}

export const PremiumGate = observer(({ children, featureName }: PremiumGateProps) => {
  const theme = useTheme();
  const styles = createStyles(theme);

  if (premiumStore.isPremium) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.contentBlur} pointerEvents="none">
        {children}
      </View>
      <View style={styles.overlay}>
        <Icon name="lock-star" size={32} color={theme.colors.primary} />
        <Text style={styles.title}>{featureName}</Text>
        <Text style={styles.subtitle}>Unlock KUSMUS Pro to access this feature.</Text>
        <TouchableOpacity style={styles.upgradeBtn} onPress={() => premiumStore.unlockPremium()}>
          <Text style={styles.upgradeBtnText}>UPGRADE TO PRO</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

const createStyles = (theme: Theme) => StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 12,
  },
  contentBlur: {
    opacity: 0.3, // Visual indicator that the content is locked
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: { ...theme.fonts.titleMedium, color: '#FFF', marginTop: 8 },
  subtitle: { ...theme.fonts.bodySmall, color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginVertical: 8 },
  upgradeBtn: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, marginTop: 8
  },
  upgradeBtnText: { ...theme.fonts.labelLarge, color: theme.colors.onPrimary },
});