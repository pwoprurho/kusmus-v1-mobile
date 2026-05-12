/**
 * KUSMUS V1.0 — Hive Screen
 * Interface for the Federated Hive (GSP Protocol).
 */
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
} from 'react-native';
import {observer} from 'mobx-react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';

import {GlassmorphicCard} from '../../components/GlassmorphicCard/GlassmorphicCard';
import {StatusIndicator} from '../../components/StatusIndicator/StatusIndicator';
import {hiveStore, HiveNode} from '../../store/HiveStore';
import {kusmusStore} from '../../store/KusmusStore';
import {
  ONYX,
  VOLT,
  TEXT,
  ALERT,
  GLASS,
  SPACING,
  RADIUS,
} from '../../theme/colors';

// ─── Node Component ──────────────────────────────────────

const NodeItem: React.FC<{node: HiveNode}> = ({node}) => (
  <View style={styles.nodeItem}>
    <View style={styles.nodeIconBg}>
      <StatusIndicator
        status={node.status === 'online' ? 'active' : 'idle'}
        size={4}
        showLabel={false}
      />
    </View>
    <View style={styles.nodeInfo}>
      <Text style={styles.nodeName}>{node.name}</Text>
      <Text style={styles.nodeMeta}>
        CONTRIBUTION: {node.contribution} TFLOPS
      </Text>
    </View>
    <Text style={styles.nodeStatusText}>{node.status.toUpperCase()}</Text>
  </View>
);

// ─── Main Screen ─────────────────────────────────────────

export const HiveScreen: React.FC = observer(() => {
  const insets = useSafeAreaInsets();
  const spinValue = React.useRef(new Animated.Value(0)).current;

  const {syncStatus} = hiveStore;

  React.useEffect(() => {
    if (syncStatus === 'discovering' || syncStatus === 'syncing') {
      Animated.loop(
        Animated.timing(spinValue, {
          toValue: 1,
          duration: 2000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ).start();
    } else {
      spinValue.setValue(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncStatus, spinValue]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={[styles.screen, {paddingTop: insets.top}]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>FEDERATED HIVE</Text>
          <Text style={styles.subtitle}>GENERAL SOVEREIGN PROTOCOL (GSP)</Text>
        </View>

        {/* Global Hive Stats */}
        <GlassmorphicCard style={styles.statsCard}>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{hiveStore.totalHivePower}k</Text>
              <Text style={styles.statLabel}>NODES ACTIVE</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={[styles.statValue, {color: VOLT.primary}]}>
                84.2
              </Text>
              <Text style={styles.statLabel}>EXAFLOPS TOTAL</Text>
            </View>
          </View>
        </GlassmorphicCard>

        {/* Hive Toggle — Privacy First */}
        <GlassmorphicCard style={styles.toggleCard}>
          <View style={styles.preferenceRow}>
            <View style={{flex: 1}}>
              <Text style={styles.preferenceTitle}>HIVE PROTOCOL</Text>
              <Text style={styles.preferenceSubtext}>Opt-in to GSP federated weight exchange.</Text>
            </View>
            <TouchableOpacity
              onPress={() => hiveStore.setHiveToggle(!hiveStore.hiveToggle)}
              style={[
                styles.toggleBtn,
                {backgroundColor: hiveStore.hiveToggle ? VOLT.primary : 'rgba(255,255,255,0.1)'}
              ]}
            >
              <View style={[styles.toggleDot, {alignSelf: hiveStore.hiveToggle ? 'flex-end' : 'flex-start'}]} />
            </TouchableOpacity>
          </View>
        </GlassmorphicCard>

        {/* Action Card */}
        <GlassmorphicCard style={styles.actionCard}>
          <View style={styles.syncHeader}>
            <Text style={styles.cardLabel}>HIVE SYNCHRONIZATION</Text>
            <StatusIndicator
              status={hiveStore.syncStatus === 'idle' ? 'idle' : 'active'}
              size={6}
              showLabel={false}
            />
          </View>

          <View style={styles.syncCenter}>
            <Animated.View style={{transform: [{rotate: spin}]}}>
              <View style={styles.syncCircle}>
                <LinearGradient
                  colors={['#39FF14', '#00E5FF']}
                  style={styles.syncCircleGradient}
                />
              </View>
            </Animated.View>
            <View style={styles.syncOverlay}>
              <Text style={styles.syncPercent}>
                {hiveStore.syncStatus === 'syncing'
                  ? `${hiveStore.syncProgress}%`
                  : 'READY'}
              </Text>
            </View>
          </View>

          <Text style={styles.syncStatusText}>
            {hiveStore.syncStatus === 'discovering'
              ? 'DISCOVERING SOVEREIGN PEERS...'
              : hiveStore.syncStatus === 'negotiating'
                ? 'NEGOTIATING GSP WEIGHTS...'
                : hiveStore.syncStatus === 'syncing'
                  ? 'PARTITIONING MODEL GRADIENTS...'
                  : 'IDLE — STANDBY FOR SYNC'}
          </Text>

          <TouchableOpacity
            style={[
              styles.syncBtn,
              !kusmusStore.canRunHive && styles.syncBtnDisabled,
            ]}
            onPress={() => hiveStore.startSync()}
            disabled={
              hiveStore.syncStatus !== 'idle' || !kusmusStore.canRunHive
            }>
            <Text style={styles.syncBtnText}>
              {hiveStore.syncStatus === 'idle'
                ? 'INITIATE WEIGHT EXCHANGE'
                : 'SYNCHRONIZING...'}
            </Text>
          </TouchableOpacity>

          {!kusmusStore.canRunHive && (
            <Text style={styles.syncWarning}>
              Connect to WiFi & Charger to enable Hive contribution.
            </Text>
          )}
        </GlassmorphicCard>

        {/* Nearby Nodes */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>NEARBY PEERS</Text>
          <TouchableOpacity onPress={() => hiveStore.discoverNodes()}>
            <Text style={styles.refreshText}>REFRESH</Text>
          </TouchableOpacity>
        </View>

        {hiveStore.discoveredNodes.length > 0 ? (
          hiveStore.discoveredNodes.map(node => (
            <NodeItem key={node.id} node={node} />
          ))
        ) : (
          <Text style={styles.noNodes}>No peer nodes detected in range.</Text>
        )}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: ONYX.black},
  scrollContent: {padding: SPACING.lg, paddingBottom: SPACING.xxxl},
  header: {marginBottom: SPACING.xl},
  title: {
    fontSize: 24,
    fontFamily: 'Inter-ExtraBold',
    color: VOLT.primary,
    letterSpacing: 3,
  },
  subtitle: {
    fontSize: 10,
    fontFamily: 'Inter-Medium',
    color: TEXT.secondary,
    letterSpacing: 2,
    marginTop: 2,
  },

  // Stats Card
  statsCard: {marginBottom: SPACING.lg, paddingVertical: SPACING.lg},
  statsRow: {flexDirection: 'row', alignItems: 'center'},
  statBox: {flex: 1, alignItems: 'center'},
  statValue: {fontSize: 20, fontFamily: 'Inter-ExtraBold', color: TEXT.primary},
  statLabel: {
    fontSize: 8,
    fontFamily: 'Inter-Bold',
    color: TEXT.tertiary,
    marginTop: 4,
    letterSpacing: 1,
  },
  statDivider: {width: 1, height: 30, backgroundColor: GLASS.borderSubtle},

  // Action Card
  actionCard: {marginBottom: SPACING.xl, alignItems: 'center'},
  syncHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.xl,
  },
  cardLabel: {
    fontSize: 10,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 2,
  },
  syncCenter: {
    position: 'relative',
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xl,
  },
  syncCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: 'rgba(57, 255, 20, 0.1)',
    overflow: 'hidden',
  },
  syncCircleGradient: {flex: 1, opacity: 0.3},
  syncOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncPercent: {
    fontSize: 18,
    fontFamily: 'Inter-ExtraBold',
    color: TEXT.primary,
  },
  syncStatusText: {
    fontSize: 11,
    fontFamily: 'Inter-Medium',
    color: TEXT.tertiary,
    marginBottom: SPACING.xl,
    textAlign: 'center',
  },
  syncBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(57, 255, 20, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.25)',
    alignItems: 'center',
  },
  syncBtnDisabled: {opacity: 0.5},
  syncBtnText: {
    fontSize: 12,
    fontFamily: 'Inter-Bold',
    color: VOLT.primary,
    letterSpacing: 2,
  },
  syncWarning: {
    fontSize: 10,
    fontFamily: 'Inter-Regular',
    color: ALERT.warning,
    marginTop: SPACING.md,
    textAlign: 'center',
  },

  // Nodes
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
    marginTop: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 2,
  },
  refreshText: {fontSize: 10, fontFamily: 'Inter-Bold', color: VOLT.tertiary},
  nodeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: SPACING.md,
    borderRadius: RADIUS.sm,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: GLASS.borderSubtle,
  },
  nodeIconBg: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  nodeInfo: {flex: 1},
  nodeName: {fontSize: 14, fontFamily: 'Inter-Bold', color: TEXT.primary},
  nodeMeta: {
    fontSize: 9,
    fontFamily: 'Inter-Medium',
    color: TEXT.tertiary,
    marginTop: 2,
  },
  nodeStatusText: {fontSize: 9, fontFamily: 'Inter-Bold', color: VOLT.primary},
  noNodes: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    color: TEXT.tertiary,
    textAlign: 'center',
    marginTop: SPACING.xl,
  },
  toggleCard: {
    marginBottom: SPACING.lg,
    padding: SPACING.md,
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
  },
});
