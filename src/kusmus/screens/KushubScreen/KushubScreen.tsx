/**
 * KUSMUS V1.0 — Kushub Agent Hub Screen
 * Registry of available AI personas (Agents).
 */
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {observer} from 'mobx-react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {GlassmorphicCard} from '../../components/GlassmorphicCard/GlassmorphicCard';
import {StatusIndicator} from '../../components/StatusIndicator/StatusIndicator';
import {ONYX, VOLT, TEXT, GLASS, SPACING, RADIUS} from '../../theme/colors';

import {personaStore, Persona, KUSMUS_PERSONAS} from '../../store/PersonaStore';

const AgentCard: React.FC<{persona: Persona}> = observer(({persona}) => {
  const isActive = personaStore.activePersonaId === persona.id;

  const handleToggle = () => {
    personaStore.setPersona(persona.id);
  };

  return (
    <GlassmorphicCard style={[styles.agentCard, isActive && styles.activeCard]}>
      <View style={styles.agentHeader}>
        <View style={styles.iconContainer}>
          <Text style={styles.agentIcon}>{persona.icon}</Text>
        </View>
        <View style={styles.agentMeta}>
          <Text style={styles.agentName}>{persona.name}</Text>
          <Text style={styles.agentCategory}>
            {persona.preferredEliteRole.toUpperCase()} ROLE
          </Text>
        </View>
        <StatusIndicator
          status={isActive ? 'active' : 'idle'}
          size={6}
          showLabel={false}
        />
      </View>

      <Text style={styles.agentDesc}>{persona.description}</Text>

      <View style={styles.agentFooter}>
        <Text style={[styles.inspectBtnText, {marginRight: SPACING.md, color: isActive ? VOLT.primary : TEXT.tertiary}]}>
          {isActive ? 'AGENT ACTIVE' : 'SWITCH ON'}
        </Text>
        <Switch
          value={isActive}
          onValueChange={handleToggle}
          trackColor={{false: '#333', true: VOLT.primary}}
          thumbColor={isActive ? '#fff' : '#aaa'}
        />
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
          <Text style={styles.subtitle}>AGENTIC PERSONA HUB</Text>
        </View>

        <View style={styles.registryInfo}>
          <Text style={styles.infoText}>
            AgentKusmus Dispatcher automatically routes your tasks to the best agent behind the scenes. 
            You can also manually switch on a specific agent below to link it to Kushub Specialists in the chat screen.
          </Text>
        </View>

        <Text style={styles.sectionHeader}>AVAILABLE AGENTS</Text>

        {KUSMUS_PERSONAS.map(persona => (
          <AgentCard key={persona.id} persona={persona} />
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
  sectionHeader: {
    fontSize: 12,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 1.5,
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
    borderLeftWidth: 2,
    borderLeftColor: VOLT.primary,
    paddingLeft: SPACING.sm,
  },
  agentCard: {
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: GLASS.border,
  },
  activeCard: {
    borderColor: `${VOLT.primary}40`,
    backgroundColor: 'rgba(57, 255, 20, 0.03)',
  },
  agentHeader: {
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
  agentIcon: {
    fontSize: 20,
  },
  agentMeta: {
    flex: 1,
  },
  agentName: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
  },
  agentCategory: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: VOLT.tertiary,
    letterSpacing: 1,
  },
  agentDesc: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: TEXT.secondary,
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  agentFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: GLASS.border,
    paddingTop: SPACING.md,
  },
  inspectBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  activateBtn: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: GLASS.border,
  },
  deactivateBtn: {
    backgroundColor: `${VOLT.primary}20`,
    borderWidth: 1,
    borderColor: `${VOLT.primary}40`,
  },
  inspectBtnText: {
    fontSize: 10,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 1,
  },
  activateText: {
    color: TEXT.primary,
  },
  deactivateText: {
    color: VOLT.primary,
  },
});
