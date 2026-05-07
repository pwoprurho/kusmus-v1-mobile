/**
 * KUSMUS V1.0 — Skill Execution Card
 * High-fidelity visual feedback for agentic actions.
 */
import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {ONYX, VOLT, TEXT, GLASS, SPACING, RADIUS} from '../../theme/colors';
import {GlassmorphicCard} from '../GlassmorphicCard/GlassmorphicCard';

interface SkillExecutionCardProps {
  skillName: string;
  params: any;
  result: any;
}

export const SkillExecutionCard: React.FC<SkillExecutionCardProps> = ({
  skillName,
  params,
  result,
}) => {
  const isSuccess = result?.success !== false;
  const statusColor = isSuccess ? VOLT.primary : '#FF1744';

  // Try to find a human-readable summary in the result
  const summary =
    result?.summary ||
    result?.message ||
    (isSuccess
      ? 'Action completed successfully.'
      : 'Action failed to execute.');

  return (
    <GlassmorphicCard style={styles.card}>
      <View style={styles.header}>
        <View style={[styles.iconBox, {backgroundColor: `${statusColor}15`}]}>
          <Icon
            name={isSuccess ? 'robot-check' : 'robot-dead'}
            size={18}
            color={statusColor}
          />
        </View>
        <View style={styles.meta}>
          <Text style={styles.skillTitle}>
            {skillName.replace(/_/g, ' ').toUpperCase()}
          </Text>
          <Text style={[styles.statusText, {color: statusColor}]}>
            {isSuccess ? 'EXECUTION SUCCESS' : 'EXECUTION FAILED'}
          </Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>OPENCLAW V1.0</Text>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.summary}>{summary}</Text>

        {/* If there are params, show a small key-value summary */}
        {params && Object.keys(params).length > 0 && (
          <View style={styles.paramsBox}>
            {Object.entries(params)
              .slice(0, 2)
              .map(([key, value]) => (
                <View key={key} style={styles.paramRow}>
                  <Text style={styles.paramKey}>{key}:</Text>
                  <Text style={styles.paramValue} numberOfLines={1}>
                    {String(value)}
                  </Text>
                </View>
              ))}
          </View>
        )}
      </View>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.actionBtn}>
          <Icon name="eye-outline" size={14} color={TEXT.secondary} />
          <Text style={styles.actionBtnText}>VIEW TRACE</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn}>
          <Icon name="share-variant-outline" size={14} color={TEXT.secondary} />
          <Text style={styles.actionBtnText}>SHARE RESULT</Text>
        </TouchableOpacity>
      </View>
    </GlassmorphicCard>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: SPACING.md,
    marginBottom: SPACING.xs,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  meta: {
    flex: 1,
  },
  skillTitle: {
    fontSize: 12,
    fontFamily: 'Inter-ExtraBold',
    color: TEXT.primary,
    letterSpacing: 1,
  },
  statusText: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    letterSpacing: 1,
    marginTop: 2,
  },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 7,
    fontFamily: 'Inter-Black',
    color: TEXT.tertiary,
  },
  body: {
    marginBottom: SPACING.md,
  },
  summary: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    color: TEXT.secondary,
    lineHeight: 18,
  },
  paramsBox: {
    marginTop: SPACING.sm,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
  },
  paramRow: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  paramKey: {
    fontSize: 10,
    fontFamily: 'Inter-Bold',
    color: TEXT.tertiary,
    width: 60,
  },
  paramValue: {
    fontSize: 10,
    fontFamily: 'Inter-Medium',
    color: TEXT.secondary,
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: GLASS.border,
    paddingTop: SPACING.sm,
    gap: SPACING.md,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionBtnText: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 0.5,
  },
});
