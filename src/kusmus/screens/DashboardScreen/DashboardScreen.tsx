/**
 * KUSMUS V1.0 — Dashboard Screen (HUD)
 * Real-time system monitor: Active Brain pulse, NPU load, storage health.
 */
import React from 'react';
import {View, Text, ScrollView, StyleSheet, Dimensions, TouchableOpacity, Alert, Platform} from 'react-native';
import {observer} from 'mobx-react';
import LinearGradient from 'react-native-linear-gradient';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';

import {GlassmorphicCard} from '../../components/GlassmorphicCard/GlassmorphicCard';
import {StatusIndicator} from '../../components/StatusIndicator/StatusIndicator';
import {PulseRing} from '../../components/PulseRing/PulseRing';
import {HUD} from '../../components/HUD';
import {VisionStreamWidget} from '../../components/VisionStreamWidget/VisionStreamWidget';
import {brainHubStore} from '../../store/BrainHubStore';
import {kusmusStore} from '../../store/KusmusStore';
import {personaStore} from '../../store/PersonaStore';
import {agendaStore} from '../../store/AgendaStore';
import {newsStore} from '../../store/NewsStore';
import {environmentStore} from '../../store/EnvironmentStore';
import {ONYX, VOLT, TEXT, ALERT, GLASS, GRADIENTS, SPACING, RADIUS} from '../../theme/colors';
import {formatBytes} from '../../utils/storageCalculator';
import * as rssParser from 'react-native-rss-parser';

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
  const navigation = useNavigation();
  const isActive = brainHubStore.isDispatcherLoaded;
  const activeModel = brainHubStore.activeEliteModel;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => {
        const {ROUTES} = require('../../../utils/navigationConstants');
        (navigation as any).navigate(ROUTES.BRAIN_HUB);
      }}>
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
            {activeModel ? activeModel.name : 'No Sovereign Brain Loaded'}
          </Text>
          <Text style={[styles.brainModelRole, !activeModel && {color: VOLT.primary, fontWeight: 'bold'}]}>
            {activeModel
              ? activeModel.kusmusMeta.roleDescription.split('.')[0]
              : '⭐ Tap to download Gemma 4 2B (Recommended)'}
          </Text>
        </View>

        {/* Unified Brain Architecture status */}
        <View style={styles.dispatcherRow}>
          <View style={[styles.dispatcherDot, activeModel && {backgroundColor: VOLT.primary}]} />
          <Text style={[styles.dispatcherText, activeModel && {color: VOLT.primary}]}>
            Unified Brain: {activeModel ? 'ACTIVE' : 'IDLE'}
          </Text>
        </View>
      </GlassmorphicCard>
    </TouchableOpacity>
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

const DASHBOARD_NEWS_FEEDS = [
  'http://feeds.bbci.co.uk/news/world/rss.xml',
  'https://rss.nytimes.com/services/xml/rss/nyt/World.xml',
  'http://rss.cnn.com/rss/edition_world.rss',
  'https://moxie.foxnews.com/google-publisher/world.xml',
  'https://www.theguardian.com/world/rss',
  'https://www.arise.tv/feed/',
  'https://www.vanguardngr.com/feed/',
  'https://www.channelstv.com/feed/',
  'https://www.espn.com/espn/rss/news',
  'https://www.vogue.com/feed/rss',
  'https://techcrunch.com/feed/',
  'https://news.ycombinator.com/rss',
  'https://www.nasa.gov/rss/dyn/breaking_news.rss'
];

const AgendaSentinelWidget: React.FC = observer(() => {
  React.useEffect(() => {
    agendaStore.fetchTodayEvents();
  }, []);

  const {events, isLoading, hasPermission, dailyBriefing, isGeneratingBriefing} = agendaStore;
  const nextEvent = events.length > 0 ? events[0] : null;

  return (
    <GlassmorphicCard style={styles.marketCard}>
      <View style={styles.storageHeader}>
        <Text style={styles.cardLabel}>AGENDA SENTINEL</Text>
        <TouchableOpacity onPress={() => agendaStore.fetchTodayEvents()}>
          <StatusIndicator
            status={isLoading || isGeneratingBriefing ? 'loading' : 'active'}
            size={6}
            showLabel={false}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.marketContent}>
        <View style={styles.marketLeft}>
          <Text style={[styles.marketStatus, {color: hasPermission ? VOLT.primary : TEXT.secondary}]}>
            {!hasPermission ? 'NO ACCESS' : nextEvent ? 'NEXT EVENT' : 'NO EVENTS TODAY'}
          </Text>
          {hasPermission && !nextEvent && (
            <Text style={styles.marketScore}>SCHEDULE CLEAR</Text>
          )}
          {nextEvent && (
            <View>
              <Text style={styles.marketScore} numberOfLines={1}>
                {nextEvent.title}
              </Text>
              <Text style={styles.marketChange}>
                {new Date(nextEvent.startDate).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} 
                {nextEvent.location ? ` • ${nextEvent.location}` : ''}
              </Text>
            </View>
          )}
        </View>
      </View>
      
      {hasPermission && (
        <View style={[styles.marketContent, {marginTop: SPACING.md, paddingTop: SPACING.md, borderTopWidth: 1, borderTopColor: GLASS.borderSubtle}]}>
          <View style={styles.marketLeft}>
            <Text style={[styles.marketStatus, {color: TEXT.secondary}]}>DAILY BRIEFING</Text>
            {isGeneratingBriefing ? (
              <Text style={styles.preferenceSubtext}>Synthesizing schedule...</Text>
            ) : dailyBriefing ? (
              <Text style={styles.preferenceSubtext}>{dailyBriefing.text}</Text>
            ) : (
              <Text style={styles.preferenceSubtext}>Waiting for local LLM...</Text>
            )}
          </View>
        </View>
      )}

      {!hasPermission && (
        <TouchableOpacity style={[styles.sniperBtn, {marginTop: SPACING.md}]} onPress={() => agendaStore.requestPermission()}>
          <Text style={styles.sniperBtnText}>GRANT CALENDAR ACCESS</Text>
        </TouchableOpacity>
      )}
    </GlassmorphicCard>
  );
});

const DashboardNewsWidget: React.FC = observer(() => {
  React.useEffect(() => {
    newsStore.fetchNews();
  }, []);

  const {rawFeed, curatedFeed, isLoading, isCurating, showCurated} = newsStore;
  const displayFeed = showCurated ? curatedFeed : rawFeed;

  return (
    <GlassmorphicCard style={styles.newsCard}>
      <View style={styles.storageHeader}>
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
          <Text style={styles.cardLabel}>GLOBAL INTEL</Text>
          <TouchableOpacity 
            style={[styles.toggleBtn, {backgroundColor: showCurated ? VOLT.primary : 'rgba(255,255,255,0.1)', width: 36, height: 20}]} 
            onPress={() => newsStore.toggleCurated()}
          >
            <View style={[styles.toggleDot, {width: 16, height: 16, alignSelf: showCurated ? 'flex-end' : 'flex-start'}]} />
          </TouchableOpacity>
          <Text style={{fontSize: 9, color: TEXT.tertiary, fontFamily: 'Inter-Medium'}}>
            {showCurated ? 'AI CURATED' : 'RAW FEED'}
          </Text>
        </View>
        <TouchableOpacity onPress={() => newsStore.fetchNews()}>
          <StatusIndicator
            status={isLoading || isCurating ? 'loading' : 'active'}
            size={6}
            showLabel={false}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.newsContent}>
        {isLoading && !displayFeed.length ? (
          <Text style={styles.preferenceSubtext}>Establishing uplink...</Text>
        ) : isCurating && !curatedFeed.length && showCurated ? (
          <Text style={styles.preferenceSubtext}>LLM is analyzing 50 headlines...</Text>
        ) : displayFeed.length === 0 ? (
          <Text style={styles.preferenceSubtext}>No intel available.</Text>
        ) : (
          <View style={{flex: 1, gap: SPACING.md}}>
            {displayFeed.slice(0, 3).map((item, idx) => (
              <TouchableOpacity 
                key={idx}
                activeOpacity={0.7} 
                onPress={() => {
                  if (item.url) {
                    import('react-native').then(({Linking}) => {
                      Linking.openURL(item.url).catch(() => {});
                    });
                  }
                }}
                style={{borderLeftWidth: 2, borderLeftColor: VOLT.primary, paddingLeft: 10}}
              >
                <Text style={{fontSize: 12, color: TEXT.primary, fontFamily: 'Inter-Bold'}} numberOfLines={2}>{item.title}</Text>
                <Text style={{color: TEXT.tertiary, fontSize: 10, marginTop: 4}}>
                  {item.sourceFeedTitle?.toUpperCase()} • {new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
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
        <TouchableOpacity style={styles.actionBtn}>
          <Text style={styles.actionBtnText}>RUN</Text>
        </TouchableOpacity>
      </View>
    </GlassmorphicCard>
  );
});

export const DashboardScreen: React.FC = observer(() => {
  const insets = useSafeAreaInsets();
  const health = kusmusStore.systemHealth;

  React.useEffect(() => {
    brainHubStore.refreshStorage();
    environmentStore.updateEnvironment(); // Initial environment check
    const interval = setInterval(() => {
      brainHubStore.refreshStorage();
      environmentStore.updateEnvironment(); // Check geofencing/weather periodically
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <View style={[styles.screen, {paddingTop: insets.top}]}>
      <LinearGradient
        colors={GRADIENTS.heroGlow as unknown as string[]}
        style={styles.heroGlow}
      />

      {/* Situational Awareness Ticker */}
      <View style={{backgroundColor: 'rgba(0,0,0,0.8)', paddingVertical: 4, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: VOLT.primary}}>
        <Text style={{color: VOLT.primary, fontSize: 10, fontFamily: 'Inter-Medium', letterSpacing: 1}} numberOfLines={1}>
          SYS_THOUGHT // {environmentStore.situationalAwareness}
        </Text>
      </View>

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

        {/* Live Vision Stream & OCR (The Eye) */}
        <VisionStreamWidget />

        {/* Sovereign Calendar (Agenda Sentinel) */}
        <AgendaSentinelWidget />

        {/* Breaking News */}
        <DashboardNewsWidget />

        {/* Storage Health */}
        <StorageWidget />

        {/* Hive Preferences */}
        <HivePreferencesWidget />

        {/* Maintenance */}
        <MaintenanceWidget />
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
  newsCard: {
    marginBottom: SPACING.lg,
    borderLeftWidth: 3,
    borderLeftColor: '#FF2A6D',
  },
  newsContent: {
    marginTop: SPACING.sm,
  },
  newsSourceLabel: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: '#FF2A6D',
    letterSpacing: 1,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  newsTitle: {
    fontSize: 14,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
    lineHeight: 20,
    marginBottom: 4,
  },
  newsTime: {
    fontSize: 10,
    fontFamily: 'Inter-Medium',
    color: TEXT.tertiary,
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
