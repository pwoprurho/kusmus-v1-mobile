/**
 * KUSMUS V1.0 — Kushub Skills Screen
 * Registry of available agentic skills and their OpenClaw schemas.
 */
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import {observer} from 'mobx-react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {GlassmorphicCard} from '../../components/GlassmorphicCard/GlassmorphicCard';
import {StatusIndicator} from '../../components/StatusIndicator/StatusIndicator';
import {KUSHUB_SKILLS, KushubSkill} from '../../skills/registry';
import {ONYX, VOLT, TEXT, GLASS, SPACING, RADIUS} from '../../theme/colors';

import {kusmusStore} from '../../store/KusmusStore';

const SkillCard: React.FC<{skill: KushubSkill}> = observer(({skill}) => {
  const isInstalled = kusmusStore.installedSkills.includes(skill.id);

  const handleToggle = () => {
    kusmusStore.toggleSkill(skill.id);
  };

  return (
    <GlassmorphicCard style={styles.skillCard}>
      <View style={styles.skillHeader}>
        <View style={styles.iconContainer}>
          <Text style={styles.skillIcon}>{skill.icon}</Text>
        </View>
        <View style={styles.skillMeta}>
          <Text style={styles.skillName}>{skill.name}</Text>
          <Text style={styles.skillCategory}>
            {skill.category.toUpperCase()}
          </Text>
        </View>
        <StatusIndicator
          status={isInstalled ? 'active' : 'idle'}
          size={6}
          showLabel={false}
        />
      </View>

      <Text style={styles.skillDesc}>{skill.description}</Text>

      <View style={styles.schemaBadge}>
        <Text style={styles.schemaLabel}>OPENCLAW V1.0 READY</Text>
      </View>

      <View style={styles.skillFooter}>
        <Text style={styles.versionText}>v{skill.version}</Text>
        <TouchableOpacity
          style={[
            styles.inspectBtn,
            isInstalled ? styles.deactivateBtn : styles.activateBtn,
          ]}
          onPress={handleToggle}>
          <Text
            style={[
              styles.inspectBtnText,
              isInstalled ? styles.deactivateText : styles.activateText,
            ]}>
            {isInstalled ? 'DEACTIVATE' : 'ACTIVATE'}
          </Text>
        </TouchableOpacity>
      </View>
    </GlassmorphicCard>
  );
});

export const KushubScreen: React.FC = observer(() => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, {paddingTop: insets.top}]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>KUSHUB</Text>
          <Text style={styles.subtitle}>AGENTIC SKILLS REGISTRY</Text>
        </View>

        <View style={styles.registryInfo}>
          <Text style={styles.infoText}>
            These skills enable KUSMUS specialists to interact with external
            data and native device features using the OpenClaw standard.
          </Text>
        </View>

        {KUSHUB_SKILLS.map(skill => (
          <SkillCard key={skill.id} skill={skill} />
        ))}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ONYX.black,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
  },
  header: {
    marginBottom: SPACING.xl,
  },
  title: {
    fontSize: 24,
    fontFamily: 'Inter-ExtraBold',
    color: VOLT.primary,
    letterSpacing: 3,
  },
  subtitle: {
    fontSize: 11,
    fontFamily: 'Inter-Medium',
    color: TEXT.secondary,
    letterSpacing: 2,
    marginTop: 2,
  },
  registryInfo: {
    marginBottom: SPACING.xl,
    paddingHorizontal: SPACING.sm,
  },
  infoText: {
    fontSize: 13,
    color: TEXT.tertiary,
    lineHeight: 20,
    fontFamily: 'Inter-Regular',
  },
  skillCard: {
    marginBottom: SPACING.md,
  },
  skillHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  skillIcon: {
    fontSize: 20,
  },
  skillMeta: {
    flex: 1,
  },
  skillName: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
  },
  skillCategory: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: VOLT.tertiary,
    letterSpacing: 1,
  },
  skillDesc: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: TEXT.secondary,
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  schemaBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(57, 255, 20, 0.05)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.1)',
    marginBottom: SPACING.md,
  },
  schemaLabel: {
    fontSize: 8,
    fontFamily: 'Inter-ExtraBold',
    color: VOLT.primary,
    letterSpacing: 1,
  },
  skillFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: GLASS.border,
    paddingTop: SPACING.md,
  },
  versionText: {
    fontSize: 10,
    fontFamily: 'Inter-Medium',
    color: TEXT.tertiary,
  },
  inspectBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  activateBtn: {
    backgroundColor: `${VOLT.primary}20`,
    borderWidth: 1,
    borderColor: `${VOLT.primary}40`,
  },
  deactivateBtn: {
    backgroundColor: 'rgba(255, 23, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 23, 68, 0.2)',
  },
  inspectBtnText: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 1,
  },
  activateText: {
    color: VOLT.primary,
  },
  deactivateText: {
    color: '#FF1744',
  },
});
