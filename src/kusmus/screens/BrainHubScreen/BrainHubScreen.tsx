/**
 * KUSMUS V1.0 — BrainHub Screen
 * Model download/swap/delete interface for the Elite 7.
 */
import React, {useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {observer} from 'mobx-react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';

import {GlassmorphicCard} from '../../components/GlassmorphicCard/GlassmorphicCard';
import {StatusIndicator} from '../../components/StatusIndicator/StatusIndicator';
import {brainHubStore, ModelSlot} from '../../store/BrainHubStore';
import {
  ONYX,
  VOLT,
  TEXT,
  ALERT,
  GLASS,
  SPACING,
  RADIUS,
} from '../../theme/colors';
import {formatBytes} from '../../utils/storageCalculator';
import {modelStore} from '../../../store';

// ─── Model Card ──────────────────────────────────────────

const ModelCard: React.FC<{slot: ModelSlot}> = observer(({slot}) => {
  const {model, status} = slot;
  const isDownloaded = status === 'ready' || status === 'active';
  const isActive = status === 'active';

  const isDispatcher = model.kusmusMeta.kusmusRole === 'dispatcher';

  const handleAction = () => {
    if (isDispatcher) {
      const {dispatcherService} = require('../../services/DispatcherService');
      if (isActive) {
        dispatcherService.release().catch(console.error);
      } else {
        dispatcherService.initialize().catch(console.error);
      }
      return;
    }

    if (status === 'downloading') {
      modelStore.cancelDownload(model.id).catch(console.error);
      return;
    }

    if (isActive) {
      brainHubStore.releaseElite();
    } else if (isDownloaded) {
      brainHubStore.setActiveElite(model.kusmusMeta.kusmusRole);
      modelStore.initContext(model)
        .then(() => {
          brainHubStore.setEliteActive();
        })
        .catch(err => {
          console.error('[BrainHub] Failed to initialize model context:', err);
          brainHubStore.setEliteError();
        });
    } else {
      // Check budget before download
      if (!brainHubStore.canDownloadModel(model)) {
        Alert.alert(
          'Storage Full',
          `Not enough storage budget. Free up ${formatBytes(model.size - brainHubStore.storageBudget.available)} to download this model.`,
        );
        return;
      }
      // Phase 2 integration: Trigger actual native download via ModelStore
      Alert.alert(
        'Download Model',
        `Download ${model.name} (${formatBytes(model.size)})?`,
        [
          {text: 'Cancel', style: 'cancel'},
          {
            text: 'Download',
            onPress: async () => {
              try {
                // modelStore handles the download queue, filesystem writes, and notifications
                await modelStore.checkSpaceAndDownload(model.id);
              } catch (e) {
                console.error('[BrainHub] Failed to start download:', e);
              }
            },
          },
        ],
      );
    }
  };

  const handleDelete = () => {
    if (isDispatcher) return;
    Alert.alert(
      'Delete Model',
      `Remove ${model.name}? The GGUF file will be deleted from device storage.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await modelStore.deleteModel(model);
              brainHubStore.markModelDeleted(model.id);
            } catch (err) {
              console.error('Failed to delete model:', err);
            }
          },
        },
      ],
    );
  };

  return (
    <GlassmorphicCard
      style={[styles.modelCard, isActive && styles.modelCardActive]}
      glowColor={
        isActive
          ? VOLT.primary
          : isDownloaded
            ? 'rgba(0, 255, 136, 0.15)'
            : GLASS.border
      }
      glowIntensity={isActive ? 0.15 : 0.05}>
      <View style={styles.modelHeader}>
        <View style={styles.modelMeta}>
          <Text style={styles.modelPriority}>#{model.kusmusMeta.priority}</Text>
          <Text style={styles.modelRole}>
            {model.kusmusMeta.kusmusRole.toUpperCase()}
          </Text>
        </View>
        <StatusIndicator
          status={isActive ? 'active' : isDownloaded ? 'idle' : 'error'}
          size={6}
          showLabel={false}
        />
      </View>

      <Text style={styles.modelName}>{model.name}</Text>
      <Text style={styles.modelDesc}>{model.kusmusMeta.roleDescription}</Text>

      <View style={styles.modelStats}>
        <Text style={styles.modelStat}>{formatBytes(model.size)}</Text>
        <Text style={styles.modelStatSep}>•</Text>
        <Text style={styles.modelStat}>
          {(model.params / 1e9).toFixed(1)}B params
        </Text>
        <Text style={styles.modelStatSep}>•</Text>
        <Text style={styles.modelStat}>
          {model.kusmusMeta.minRAM_GB}GB+ RAM
        </Text>
      </View>

      {status === 'downloading' && (
        <View style={{marginBottom: 12}}>
          <View style={{height: 6, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden'}}>
            <View style={{height: '100%', backgroundColor: VOLT.primary, width: `${slot.downloadProgress}%`}} />
          </View>
          <Text style={{fontSize: 10, fontFamily: 'Inter-Regular', color: TEXT.secondary, marginTop: 4, textAlign: 'right'}}>
            Downloading... {slot.downloadProgress.toFixed(0)}%
          </Text>
        </View>
      )}

      <View style={styles.modelActions}>
        <TouchableOpacity
          style={[
            styles.actionBtn,
            isActive
              ? styles.actionBtnRelease
              : isDownloaded
                ? styles.actionBtnActivate
                : status === 'downloading'
                  ? styles.deleteBtn
                  : styles.actionBtnDownload,
          ]}
          onPress={handleAction}>
          <Text
            style={[
              styles.actionBtnText,
              isActive
                ? styles.actionBtnTextRelease
                : isDownloaded
                  ? styles.actionBtnTextActivate
                  : status === 'downloading'
                    ? {color: ALERT.danger}
                    : styles.actionBtnTextDownload,
            ]}>
            {isActive ? 'RELEASE' : isDownloaded ? 'ACTIVATE' : status === 'downloading' ? 'CANCEL' : 'DOWNLOAD'}
          </Text>
        </TouchableOpacity>

        {isDownloaded && !isActive && !isDispatcher && (
          <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
            <Text style={styles.deleteBtnText}>DELETE</Text>
          </TouchableOpacity>
        )}
      </View>
    </GlassmorphicCard>
  );
});

const HiveControlCard: React.FC = observer(() => {
  const isOptedIn = brainHubStore.hiveOptIn;

  return (
    <GlassmorphicCard style={styles.hiveCard}>
      <View style={styles.hiveHeader}>
        <View>
          <Text style={styles.cardLabel}>FEDERATED HIVE</Text>
          <Text style={styles.hiveProtocol}>GSP PROTOCOL V1.0</Text>
        </View>
        <StatusIndicator
          status={isOptedIn ? 'active' : 'idle'}
          size={6}
          showLabel={false}
        />
      </View>

      <Text style={styles.hiveDesc}>
        Contribute to the collective intelligence of KUSMUS without sharing raw
        data. Nodes exchange encrypted weights when charging.
      </Text>

      <View style={styles.hiveStats}>
        <View style={styles.hiveStatItem}>
          <Text style={styles.hiveStatValue}>42k</Text>
          <Text style={styles.hiveStatLabel}>NODES</Text>
        </View>
        <View style={styles.hiveStatItem}>
          <Text style={styles.hiveStatValue}>12.4</Text>
          <Text style={styles.hiveStatLabel}>TFLOPS</Text>
        </View>
        <View style={styles.hiveStatItem}>
          <Text style={[styles.hiveStatValue, {color: VOLT.primary}]}>
            ACTIVE
          </Text>
          <Text style={styles.hiveStatLabel}>STATUS</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.hiveBtn,
          isOptedIn ? styles.hiveBtnActive : styles.hiveBtnInactive,
        ]}
        onPress={() => brainHubStore.toggleHiveOptIn()}>
        <Text
          style={[
            styles.hiveBtnText,
            isOptedIn ? styles.hiveBtnTextActive : styles.hiveBtnTextInactive,
          ]}>
          {isOptedIn ? 'OPTED-IN TO HIVE' : 'JOIN THE HIVE'}
        </Text>
      </TouchableOpacity>
    </GlassmorphicCard>
  );
});

// ─── Main Screen ─────────────────────────────────────────

export const BrainHubScreen: React.FC = observer(() => {
  const insets = useSafeAreaInsets();
  const budget = brainHubStore.storageBudget;
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState<'conversational' | 'tutor' | 'analyst' | 'vision' | 'graphics' | 'dispatcher'>('conversational');

  const filteredSlots = brainHubStore.modelSlots.filter(
    slot => slot.model.kusmusMeta.kusmusRole === activeTab
  );

  return (
    <View style={[styles.screen, {paddingTop: insets.top}]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[styles.header, {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}]}>
          <View>
            <Text style={styles.title}>KUSPOD BRAINS</Text>
            <Text style={styles.subtitle}>THE ELITE 7</Text>
          </View>
          <TouchableOpacity
            style={{
              backgroundColor: 'rgba(0, 136, 255, 0.15)',
              borderWidth: 1,
              borderColor: 'rgba(0, 136, 255, 0.3)',
              paddingVertical: 8,
              paddingHorizontal: 16,
              borderRadius: 20,
            }}
            onPress={() => {
              const {ROUTES} = require('../../../utils/navigationConstants');
              (navigation as any).navigate(ROUTES.MODELS);
            }}
          >
            <Text style={{color: '#0088FF', fontSize: 11, fontFamily: 'Inter-Bold', letterSpacing: 1.5}}>SEARCH HF</Text>
          </TouchableOpacity>
        </View>

        {/* Storage Budget Bar */}
        <GlassmorphicCard style={styles.budgetCard}>
          <View style={styles.budgetRow}>
            <Text style={styles.budgetLabel}>STORAGE BUDGET</Text>
            <Text style={styles.budgetValue}>
              {brainHubStore.getStorageString()}
            </Text>
          </View>
          <View style={styles.budgetBarBg}>
            <View
              style={[
                styles.budgetBarFill,
                {
                  width: `${Math.min(100, budget.percentUsed)}%`,
                  backgroundColor:
                    budget.percentUsed > 90
                      ? ALERT.danger
                      : budget.percentUsed > 70
                        ? ALERT.warning
                        : VOLT.primary,
                },
              ]}
            />
          </View>
          <Text style={styles.budgetFree}>
            {formatBytes(budget.available)} available
          </Text>
        </GlassmorphicCard>

        {/* Specialization Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 16}}>
          <View style={[styles.tabsContainer, {marginBottom: 0, paddingHorizontal: 4}]}>
            <TouchableOpacity
              style={[styles.tabButton, {paddingHorizontal: 16}, activeTab === 'conversational' && styles.tabButtonActive]}
              onPress={() => setActiveTab('conversational')}
            >
              <Text style={[styles.tabText, activeTab === 'conversational' && styles.tabTextActive]}>CHAT 💬</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, {paddingHorizontal: 16}, activeTab === 'tutor' && styles.tabButtonActive]}
              onPress={() => setActiveTab('tutor')}
            >
              <Text style={[styles.tabText, activeTab === 'tutor' && styles.tabTextActive]}>TUTOR 🎓</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, {paddingHorizontal: 16}, activeTab === 'analyst' && styles.tabButtonActive]}
              onPress={() => setActiveTab('analyst')}
            >
              <Text style={[styles.tabText, activeTab === 'analyst' && styles.tabTextActive]}>ANALYST 📊</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, {paddingHorizontal: 16}, activeTab === 'vision' && styles.tabButtonActive]}
              onPress={() => setActiveTab('vision')}
            >
              <Text style={[styles.tabText, activeTab === 'vision' && styles.tabTextActive]}>VISION 👁️</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.tabButton, {paddingHorizontal: 16}, activeTab === 'graphics' && styles.tabButtonActive]}
              onPress={() => setActiveTab('graphics')}
            >
              <Text style={[styles.tabText, activeTab === 'graphics' && styles.tabTextActive]}>GRAPHICS 🐢</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, {paddingHorizontal: 16}, activeTab === 'dispatcher' && styles.tabButtonActive]}
              onPress={() => setActiveTab('dispatcher')}
            >
              <Text style={[styles.tabText, activeTab === 'dispatcher' && styles.tabTextActive]}>ROUTER 🤖</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Model Cards */}
        {filteredSlots.length > 0 ? (
          filteredSlots.map(slot => (
            <ModelCard key={slot.model.id} slot={slot} />
          ))
        ) : (
          <Text style={styles.emptyText}>No models registered for this specialization.</Text>
        )}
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

  // Budget card
  budgetCard: {
    marginBottom: SPACING.xl,
    padding: SPACING.md,
  },
  budgetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  budgetLabel: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 1.5,
  },
  budgetValue: {
    fontSize: 13,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
  },
  budgetBarBg: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  budgetBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  budgetFree: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    color: TEXT.secondary,
    marginTop: SPACING.xs,
    textAlign: 'right',
  },

  tabsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: RADIUS.lg,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: RADIUS.md,
  },
  tabButtonActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  tabText: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 1,
  },
  tabTextActive: {
    color: VOLT.primary,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: 'Inter-Medium',
    color: TEXT.secondary,
    textAlign: 'center',
    marginTop: 40,
  },

  // Model card
  modelCard: {
    marginBottom: SPACING.md,
  },
  modelCardActive: {
    borderColor: VOLT.primary,
    borderWidth: 1,
  },
  modelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  modelMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  modelPriority: {
    fontSize: 20,
    fontFamily: 'Inter-ExtraBold',
    color: VOLT.primary,
  },
  modelRole: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 2,
    backgroundColor: 'rgba(255,255,255,0.04)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  modelName: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
    marginBottom: 4,
  },
  modelDesc: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: TEXT.secondary,
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  modelStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: SPACING.md,
  },
  modelStat: {
    fontSize: 11,
    fontFamily: 'Inter-Medium',
    color: TEXT.tertiary,
  },
  modelStatSep: {
    fontSize: 11,
    color: TEXT.tertiary,
  },
  modelActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  actionBtnDownload: {
    backgroundColor: 'rgba(0, 229, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.25)',
  },
  actionBtnActivate: {
    backgroundColor: 'rgba(57, 255, 20, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.25)',
  },
  actionBtnRelease: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  actionBtnText: {
    fontSize: 11,
    fontFamily: 'Inter-Bold',
    letterSpacing: 1.5,
  },
  actionBtnTextDownload: {color: VOLT.tertiary},
  actionBtnTextActivate: {color: VOLT.primary},
  actionBtnTextRelease: {color: TEXT.secondary},
  deleteBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(255, 23, 68, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 23, 68, 0.2)',
    alignItems: 'center',
  },
  deleteBtnText: {
    fontSize: 11,
    fontFamily: 'Inter-Bold',
    color: ALERT.danger,
    letterSpacing: 1,
  },

  // Hive Card
  hiveCard: {
    marginBottom: SPACING.xl,
    padding: SPACING.md,
    borderLeftWidth: 3,
    borderLeftColor: VOLT.secondary,
  },
  hiveHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  hiveProtocol: {
    fontSize: 9,
    fontFamily: 'Inter-ExtraBold',
    color: VOLT.secondary,
    letterSpacing: 1,
    marginTop: 2,
  },
  hiveDesc: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: TEXT.secondary,
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  hiveStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255,255,255,0.03)',
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.sm,
    marginBottom: SPACING.md,
  },
  hiveStatItem: {
    alignItems: 'center',
  },
  hiveStatValue: {
    fontSize: 14,
    fontFamily: 'Inter-ExtraBold',
    color: TEXT.primary,
  },
  hiveStatLabel: {
    fontSize: 8,
    fontFamily: 'Inter-Bold',
    color: TEXT.tertiary,
    marginTop: 2,
  },
  hiveBtn: {
    paddingVertical: 12,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    borderWidth: 1,
  },
  hiveBtnInactive: {
    backgroundColor: 'rgba(0, 114, 255, 0.08)',
    borderColor: 'rgba(0, 114, 255, 0.25)',
  },
  hiveBtnActive: {
    backgroundColor: 'rgba(57, 255, 20, 0.1)',
    borderColor: VOLT.primary,
  },
  hiveBtnText: {
    fontSize: 11,
    fontFamily: 'Inter-Bold',
    letterSpacing: 1.5,
  },
  hiveBtnTextInactive: {color: VOLT.secondary},
  hiveBtnTextActive: {color: VOLT.primary},
  cardLabel: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 1.5,
  },
});
