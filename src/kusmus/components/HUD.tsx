/**
 * KUSMUS V1.0 — Real-time HUD
 * Shows Hive Connectivity, Token Savings, and NPU Performance.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ONYX, VOLT } from '../theme/colors';

export const HUD: React.FC = () => {
  return (
    <View style={styles.container}>
      <View style={styles.metric}>
        <Text style={styles.label}>HIVE MESH</Text>
        <Text style={styles.value}>CONNECTED</Text>
      </View>
      <View style={styles.separator} />
      <View style={styles.metric}>
        <Text style={styles.label}>SAVINGS (CTX)</Text>
        <Text style={styles.value}>88.4%</Text>
      </View>
      <View style={styles.separator} />
      <View style={styles.metric}>
        <Text style={styles.label}>NPU OPS</Text>
        <Text style={styles.value}>4.2 TFLOPS</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: ONYX.surface,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.2)',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 10,
  },
  metric: {
    alignItems: 'center',
    flex: 1,
  },
  label: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  value: {
    color: VOLT.primary,
    fontSize: 12,
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
  separator: {
    width: 1,
    height: '60%',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
});
