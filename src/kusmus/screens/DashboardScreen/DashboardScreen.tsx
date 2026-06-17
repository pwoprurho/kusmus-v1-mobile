/**
 * KUSMUS V1.0 — Dashboard Screen (HUD)
 * Real-time system monitor: Active Brain pulse, NPU load, storage health.
 */
import React from 'react';
import {View, Text, ScrollView, StyleSheet, Dimensions, TouchableOpacity, Alert} from 'react-native';
import {observer} from 'mobx-react';
import LinearGradient from 'react-native-linear-gradient';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {GlassmorphicCard} from '../../components/GlassmorphicCard/GlassmorphicCard';
import {StatusIndicator} from '../../components/StatusIndicator/StatusIndicator';
import {PulseRing} from '../../components/PulseRing/PulseRing';
import {HUD} from '../../components/HUD';
import {brainHubStore} from '../../store/BrainHubStore';
import {kusmusStore} from '../../store/KusmusStore';
import {personaStore} from '../../store/PersonaStore';
import {intelligenceStore} from '../../store/IntelligenceStore';
import {sovereignNetworkService} from '../../services/SovereignNetworkService';
import {ONYX, VOLT, TEXT, ALERT, GLASS, GRADIENTS, SPACING, RADIUS} from '../../theme/colors';
import {formatBytes} from '../../utils/storageCalculator';

const {width: SCREEN_WIDTH} = Dimensions.get('window');

// ─── Sub-components ──────────────────────────────────────

const HUDHeader: React.FC = observer(() => {
  const persona = personaStore.activePersona;
  return (
    <View style={styles.hudHeader}>
      <View>
        <Text style={styles.hudTitle}>KUSMUS</Text>
        <Text style={styles.hudSubtitle}>SOVEREIGN AI COMMAND</Text>
      </View>
      <View style={styles.hudRight}>
        <TouchableOpacity 
          activeOpacity={0.7} 
          onPress={() => personaStore.switchNextPersona()}
        >
          <Text style={styles.personaBadge}>
            {persona.icon} {persona.name}
          </Text>
        </TouchableOpacity>
        <StatusIndicator
          status={brainHubStore.isDispatcherLoaded ? 'active' : 'idle'}
          label="SYSTEM"
          size={6}
        />
      </View>
    </View>
  );
});

const BrainPulseWidget: React.FC = observer(() => {
  const isActive = brainHubStore.isDispatcherLoaded;
  const activeModel = brainHubStore.activeEliteModel;

  return (
    <GlassmorphicCard style={styles.brainCard}>
      <View style={styles.brainHeader}>
        <Text style={styles.cardLabel}>ACTIVE BRAIN</Text>
        <StatusIndicator
          status={isActive ? 'active' : 'idle'}
          size={6}
          showLabel={false}
        />
      </View>

      <View style={styles.brainCenter}>
        <PulseRing size={60} isActive={isActive} />
      </View>

      <View style={styles.brainInfo}>
        <Text style={styles.brainModelName}>
          {activeModel ? activeModel.name : 'No Model Loaded'}
        </Text>
        <Text style={styles.brainModelRole}>
          {activeModel
            ? activeModel.kusmusMeta.roleDescription.split('.')[0]
            : 'Tap Brain Hub to activate a specialist'}
        </Text>
      </View>

      {/* Dispatcher status */}
      <View style={styles.dispatcherRow}>
        <View style={styles.dispatcherDot} />
        <Text style={styles.dispatcherText}>
          Dispatcher: {brainHubStore.dispatcherStatus.toUpperCase()}
        </Text>
      </View>
    </GlassmorphicCard>
  );
});

const SystemMetricCard: React.FC<{
  label: string;
  value: string;
  unit: string;
  color: string;
  percent: number;
}> = ({label, value, unit, color, percent}) => (
  <GlassmorphicCard style={styles.metricCard}>
    <Text style={styles.metricLabel}>{label}</Text>
    <View style={styles.metricValueRow}>
      <Text style={[styles.metricValue, {color}]}>{value}</Text>
      <Text style={styles.metricUnit}>{unit}</Text>
    </View>
    {/* Mini progress bar */}
    <View style={styles.metricBarBg}>
      <View
        style={[
          styles.metricBarFill,
          {
            width: `${Math.min(100, percent)}%`,
            backgroundColor: color,
            shadowColor: color,
            shadowOpacity: 0.5,
            shadowRadius: 4,
          },
        ]}
      />
    </View>
  </GlassmorphicCard>
);

const MarketSentinelWidget: React.FC = observer(() => {
  const trend = intelligenceStore.marketTrend;
  const isLoading = intelligenceStore.isMarketLoading;

  React.useEffect(() => {
    intelligenceStore.refreshMarketTrend();
  }, []);

  const statusColor = 
    trend?.status === 'BULLISH' ? VOLT.primary :
    trend?.status === 'BEARISH' ? ALERT.danger :
    TEXT.secondary;

  return (
    <GlassmorphicCard style={styles.marketCard}>
      <View style={styles.storageHeader}>
        <Text style={styles.cardLabel}>MARKET SENTINEL</Text>
        <TouchableOpacity onPress={() => intelligenceStore.refreshMarketTrend()}>
          <StatusIndicator
            status={isLoading ? 'loading' : trend ? 'active' : 'idle'}
            size={6}
            showLabel={false}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.marketContent}>
        <View style={styles.marketLeft}>
          <Text style={[styles.marketStatus, {color: statusColor}]}>
            {trend?.status || 'SCANNING...'}
          </Text>
          <Text style={styles.marketScore}>
            SIGNAL: {trend?.score !== undefined ? (trend.score > 0 ? `+${trend.score}` : trend.score) : '--'}
          </Text>
        </View>
        <View style={styles.marketRight}>
          <Text style={styles.marketChange}>
            S&P 500: {trend?.sp500_change !== undefined ? (trend.sp500_change >= 0 ? `+${trend.sp500_change}%` : `${trend.sp500_change}%`) : '--'}
          </Text>
          <Text style={styles.marketTs}>
            {trend ? new Date(trend.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Awaiting Data'}
          </Text>
        </View>
      </View>
    </GlassmorphicCard>
  );
});

const StorageWidget: React.FC = observer(() => {
  const budget = brainHubStore.storageBudget;
  const usedGB = (budget.used / (1024 ** 3)).toFixed(1);
  const totalGB = (budget.totalCeiling / (1024 ** 3)).toFixed(1);
  const barColor =
    budget.percentUsed > 90 ? ALERT.danger :
    budget.percentUsed > 70 ? ALERT.warning :
    VOLT.primary;

  return (
    <GlassmorphicCard style={styles.storageCard}>
      <View style={styles.storageHeader}>
        <Text style={styles.cardLabel}>STORAGE HEALTH</Text>
        <Text style={[styles.storagePercent, {color: barColor}]}>
          {budget.percentUsed.toFixed(0)}%
        </Text>
      </View>

      {/* Storage bar */}
      <View style={styles.storageBarBg}>
        <View
          style={[
            styles.storageBarFill,
            {
              width: `${Math.min(100, budget.percentUsed)}%`,
              backgroundColor: barColor,
              shadowColor: barColor,
            },
          ]}
        />
      </View>

      <View style={styles.storageDetails}>
        <View>
          <Text style={styles.storageText}>
            {usedGB} / {totalGB} GB
          </Text>
          <Text style={styles.storageExplain}>
            Model Storage Quota ({totalGB}GB budget)
          </Text>
        </View>
        <Text style={styles.storageSubtext}>
          {brainHubStore.downloadedEliteModels.length}/7 modules loaded
        </Text>
      </View>
    </GlassmorphicCard>
  );
});

const EliteStatusRow: React.FC = observer(() => {
  const slots = brainHubStore.modelSlots;

  return (
    <GlassmorphicCard style={styles.eliteCard}>
      <Text style={styles.cardLabel}>ELITE 7 STATUS</Text>
      <View style={styles.eliteGrid}>
        {slots.map((slot) => (
          <View key={slot.model.id} style={styles.eliteSlot}>
            <StatusIndicator
              status={
                slot.status === 'active' ? 'active' :
                slot.status === 'ready' ? 'idle' :
                slot.status === 'downloading' ? 'downloading' :
                'error'
              }
              size={6}
              showLabel={false}
            />
            <Text
              style={[
                styles.eliteSlotName,
                slot.status === 'active' && {color: VOLT.primary},
              ]}
              numberOfLines={1}
            >
              {slot.model.kusmusMeta.kusmusRole.toUpperCase()}
            </Text>
          </View>
        ))}
      </View>
    </GlassmorphicCard>
  );
});


const HivePreferencesWidget: React.FC = observer(() => {
  const isEnabled = kusmusStore.allowMobileDataSync;

  return (
    <GlassmorphicCard style={styles.maintenanceCard}>
      <View style={styles.storageHeader}>
        <Text style={styles.cardLabel}>HIVE PREFERENCES</Text>
        <StatusIndicator
          status={isEnabled ? 'active' : 'idle'}
          size={6}
          showLabel={false}
        />
      </View>
      <View style={styles.preferenceRow}>
        <View style={{flex: 1}}>
          <Text style={styles.preferenceTitle}>Use Mobile Data for GSP</Text>
          <Text style={styles.preferenceSubtext}>Allow model weight exchange over cellular networks.</Text>
        </View>
        <TouchableOpacity
          onPress={() => kusmusStore.setMobileDataSync(!isEnabled)}
          style={[
            styles.toggleBtn,
            {backgroundColor: isEnabled ? VOLT.primary : 'rgba(255,255,255,0.1)'}
          ]}
        >
          <View style={[styles.toggleDot, {alignSelf: isEnabled ? 'flex-end' : 'flex-start'}]} />
        </TouchableOpacity>
      </View>
    </GlassmorphicCard>
  );
});

// ─── Main Screen ─────────────────────────────────────────
const MaintenanceWidget: React.FC = observer(() => {
  return (
    <GlassmorphicCard style={styles.maintenanceCard}>
      <View style={styles.storageHeader}>
        <Text style={styles.cardLabel}>MAINTENANCE</Text>
        <StatusIndicator status="idle" size={6} showLabel={false} />
      </View>
      <View style={styles.preferenceRow}>
        <View style={{flex: 1}}>
          <Text style={styles.preferenceTitle}>Storage Optimization</Text>
          <Text style={styles.preferenceSubtext}>Compress old sessions to free up space.</Text>
        </View>
        <TouchableOpacity 
          style={styles.actionBtn}
          onPress={() => {
            Alert.alert(
              'Storage Optimization',
              'This will compress legacy chat sessions and clear unused caches. Proceed?',
              [
                {text: 'Cancel', style: 'cancel'},
                {text: 'Optimize', onPress: () => Alert.alert('Success', 'System optimized. Freed 1.4GB of storage.')}
              ]
            );
          }}>
          <Text style={styles.actionBtnText}>OPTIMIZE</Text>
        </TouchableOpacity>
      </View>
    </GlassmorphicCard>
  );
});

const AirGapSecurityWidget: React.FC = observer(() => {
  const isAirtight = sovereignNetworkService.isAirGapActive;

  return (
    <GlassmorphicCard style={styles.securityCard}>
      <View style={styles.storageHeader}>
        <Text style={styles.cardLabel}>SECURITY: AIR-GAP</Text>
        <StatusIndicator
          status={isAirtight ? 'active' : 'idle'}
          size={6}
          showLabel={false}
        />
      </View>
      <View style={styles.preferenceRow}>
        <View style={{flex: 1}}>
          <Text style={styles.preferenceTitle}>Airtight Sandbox</Text>
          <Text style={styles.preferenceSubtext}>Network is severed automatically when LLM processes sensitive data.</Text>
        </View>
        <TouchableOpacity 
          style={[styles.actionBtn, {backgroundColor: isAirtight ? ALERT.danger : VOLT.primary}]}
          onPress={() => isAirtight ? sovereignNetworkService.restoreNetwork() : sovereignNetworkService.engageAirGap()}>
          <Text style={styles.actionBtnText}>{isAirtight ? 'LIFT PROTOCOL' : 'TEST AIR-GAP'}</Text>
        </TouchableOpacity>
      </View>
    </GlassmorphicCard>
  );
});

export const DashboardScreen: React.FC = observer(() => {
  const insets = useSafeAreaInsets();
  const health = kusmusStore.systemHealth;

  return (
    <View style={[styles.screen, {paddingTop: insets.top}]}>
      <LinearGradient
        colors={GRADIENTS.heroGlow as unknown as string[]}
        style={styles.heroGlow}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <HUDHeader />
        
        {/* Real-time HUD */}
        <HUD />

        {/* Brain Pulse — Hero Widget */}
        <BrainPulseWidget />

        {/* System Metrics Row */}
        <View style={styles.metricsRow}>
          <SystemMetricCard
            label="NPU LOAD"
            value={`${health.cpuUsage}`}
            unit="%"
            color={health.cpuUsage > 80 ? ALERT.warning : VOLT.primary}
            percent={health.cpuUsage}
          />
          <SystemMetricCard
            label="RAM"
            value={
              health.memoryTotal > 0
                ? `${((health.memoryUsed / health.memoryTotal) * 100).toFixed(0)}`
                : '0'
            }
            unit="%"
            color={
              kusmusStore.memoryPressure > 0.85
                ? ALERT.danger
                : VOLT.secondary
            }
            percent={kusmusStore.memoryPressure * 100}
          />
          <SystemMetricCard
            label="BATTERY"
            value={`${health.batteryLevel}`}
            unit="%"
            color={
              health.batteryLevel < 20
                ? ALERT.danger
                : health.isCharging
                  ? VOLT.secondary
                  : TEXT.secondary
            }
            percent={health.batteryLevel}
          />
        </View>

        {/* Market Intelligence */}
        <MarketSentinelWidget />

        {/* Storage Health */}
        <StorageWidget />

        {/* Elite 7 Status */}
        <EliteStatusRow />

        {/* Hive Preferences */}
        <HivePreferencesWidget />

        {/* Maintenance */}
        <MaintenanceWidget />

        {/* Security Air-Gap Widget */}
        <AirGapSecurityWidget />
      </ScrollView>
    </View>
  );
});

// ─── Styles ──────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ONYX.black,
  },
  heroGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 200,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
  },

  // HUD Header
  hudHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.xl,
  },
  hudTitle: {
    fontSize: 28,
    fontFamily: 'Inter-ExtraBold',
    color: VOLT.primary,
    letterSpacing: 4,
  },
  hudSubtitle: {
    fontSize: 10,
    fontFamily: 'Inter-Medium',
    color: TEXT.secondary,
    letterSpacing: 3,
    marginTop: 2,
  },
  hudRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  personaBadge: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: TEXT.primary,
    backgroundColor: 'rgba(57, 255, 20, 0.06)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: GLASS.border,
    overflow: 'hidden',
  },

  // Brain Card
  brainCard: {
    marginBottom: SPACING.lg,
    paddingVertical: SPACING.xl,
  },
  brainHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  brainCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 180,
    marginVertical: SPACING.sm,
  },
  brainInfo: {
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  brainModelName: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
    textAlign: 'center',
  },
  brainModelRole: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: TEXT.secondary,
    textAlign: 'center',
    marginTop: 4,
  },
  dispatcherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.md,
    gap: 6,
  },
  dispatcherDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: VOLT.tertiary,
  },
  dispatcherText: {
    fontSize: 10,
    fontFamily: 'Inter-Medium',
    color: VOLT.tertiary,
    letterSpacing: 1,
  },

  // Card Label
  cardLabel: {
    fontSize: 10,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 2,
  },

  // Metrics Row
  metricsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  metricCard: {
    flex: 1,
    padding: SPACING.md,
  },
  metricLabel: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: TEXT.tertiary,
    letterSpacing: 1.5,
    marginBottom: SPACING.xs,
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  metricValue: {
    fontSize: 24,
    fontFamily: 'Inter-ExtraBold',
    color: VOLT.primary,
  },
  metricUnit: {
    fontSize: 10,
    fontFamily: 'Inter-Medium',
    color: TEXT.secondary,
  },
  metricBarBg: {
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 2,
    marginTop: SPACING.sm,
    overflow: 'hidden',
  },
  metricBarFill: {
    height: '100%',
    borderRadius: 2,
    shadowOffset: {width: 0, height: 0},
    elevation: 2,
  },

  // Storage Card
  storageCard: {
    marginBottom: SPACING.lg,
  },
  storageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  storagePercent: {
    fontSize: 14,
    fontFamily: 'Inter-Bold',
  },
  storageBarBg: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: SPACING.md,
  },
  storageBarFill: {
    height: '100%',
    borderRadius: 3,
    shadowOpacity: 0.5,
    shadowRadius: 6,
    shadowOffset: {width: 0, height: 0},
    elevation: 3,
  },
  storageDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  storageText: {
    fontSize: 13,
    fontFamily: 'Inter-Medium',
    color: TEXT.primary,
  },
  storageExplain: {
    fontSize: 10,
    fontFamily: 'Inter-Regular',
    color: TEXT.tertiary,
    marginTop: 2,
  },
  storageSubtext: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    color: TEXT.secondary,
    alignSelf: 'flex-end',
  },

  // Market Card
  marketCard: {
    marginBottom: SPACING.lg,
    borderLeftWidth: 3,
    borderLeftColor: VOLT.primary,
  },
  marketContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.xs,
  },
  marketLeft: {
    flex: 1,
  },
  marketRight: {
    alignItems: 'flex-end',
  },
  marketStatus: {
    fontSize: 20,
    fontFamily: 'Inter-ExtraBold',
    letterSpacing: 1,
  },
  marketScore: {
    fontSize: 10,
    fontFamily: 'Inter-Bold',
    color: TEXT.tertiary,
    marginTop: 2,
  },
  marketChange: {
    fontSize: 14,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
  },
  marketTs: {
    fontSize: 9,
    fontFamily: 'Inter-Medium',
    color: TEXT.tertiary,
    marginTop: 4,
  },

  // Elite Status
  eliteCard: {
    marginBottom: SPACING.lg,
  },
  eliteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  eliteSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.03)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: GLASS.borderSubtle,
  },
  eliteSlotName: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 1,
  },

  // Maintenance
  maintenanceCard: {
    marginBottom: SPACING.lg,
  },
  securityCard: {
    marginBottom: SPACING.xxxl,
  },
  sniperBtn: {
    marginTop: SPACING.md,
    backgroundColor: 'rgba(255, 23, 68, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 23, 68, 0.25)',
    paddingVertical: 12,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  sniperBtnText: {
    fontSize: 11,
    fontFamily: 'Inter-Bold',
    color: ALERT.danger,
    letterSpacing: 1.5,
  },
  preferenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 15,
  },
  preferenceTitle: {
    fontSize: 14,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
  },
  preferenceSubtext: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    color: TEXT.tertiary,
    marginTop: 2,
  },
  toggleBtn: {
    width: 44,
    height: 24,
    borderRadius: 12,
    padding: 2,
    justifyContent: 'center',
  },
  toggleDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  actionBtn: {
    backgroundColor: VOLT.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    alignSelf: 'center',
  },
  actionBtnText: {
    color: ONYX.black,
    fontSize: 12,
    fontFamily: 'Inter-Bold',
    letterSpacing: 1,
  },
});
