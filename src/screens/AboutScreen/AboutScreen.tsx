import React, {useState, useContext} from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
  Platform,
} from 'react-native';

import DeviceInfo from 'react-native-device-info';
import Clipboard from '@react-native-clipboard/clipboard';
import {Text, Button, SegmentedButtons} from 'react-native-paper';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {BuildInfo} from 'llama.rn';
import {observer} from 'mobx-react';
import {brainHubStore} from '../../kusmus/store/BrainHubStore';
import {formatBytes} from '../../kusmus/utils/storageCalculator';

import {submitFeedback} from '../../api/feedback';

import {
  CopyIcon,
  GithubIcon,
  ChevronRightIcon,
  HeartIcon,
} from '../../assets/icons';

import {Sheet, TextInput} from '../../components';
import {useTheme} from '../../hooks';
import {createStyles} from './styles';
import {L10nContext} from '../../utils';

import MIcon from 'react-native-vector-icons/MaterialCommunityIcons';

const WebButtonIcon = ({color}: {color: string}) => (
  <MIcon name="web" size={20} color={color} />
);

const ChevronRightButtonIcon = ({color}: {color: string}) => (
  <ChevronRightIcon stroke={color} />
);

export const AboutScreen: React.FC = observer(() => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(theme, insets);
  const l10n = useContext(L10nContext);
  const [showFeedback, setShowFeedback] = useState(false);

  const [appInfo, setAppInfo] = React.useState({
    version: '',
    build: '',
  });

  const [useCase, setUseCase] = useState('');
  const [featureRequests, setFeatureRequests] = useState('');
  const [generalFeedback, setGeneralFeedback] = useState('');
  const [usageFrequency, setUsageFrequency] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  React.useEffect(() => {
    const version = DeviceInfo.getVersion();
    const buildNumber = DeviceInfo.getBuildNumber();
    setAppInfo({
      version,
      build: buildNumber,
    });
  }, []);

  const copyVersionToClipboard = () => {
    const versionString = `Version ${appInfo.version} (${appInfo.build})`;
    Clipboard.setString(versionString);
    Alert.alert(
      l10n.about.versionCopiedTitle,
      l10n.about.versionCopiedDescription,
    );
  };

  const handleSubmit = async () => {
    if (!useCase && !featureRequests && !generalFeedback) {
      Alert.alert(l10n.feedback.validation.required);
      return;
    }

    setIsSubmitting(true);
    try {
      await submitFeedback({
        useCase,
        featureRequests,
        generalFeedback,
        usageFrequency,
      });
      Alert.alert('Success', l10n.feedback.success);
      setShowFeedback(false);
      // Clear form
      setUseCase('');
      setFeatureRequests('');
      setGeneralFeedback('');
      setUsageFrequency('');
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : l10n.feedback.error.general;
      Alert.alert('Error', errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <Text variant="titleLarge" style={styles.title}>
                Kusmus
              </Text>
              <Text variant="bodyMedium" style={styles.description}>
                {l10n.about.description}
              </Text>
              <View style={styles.versionContainer}>
                <TouchableOpacity
                  style={styles.versionButton}
                  onPress={copyVersionToClipboard}>
                  <Text style={styles.versionText}>
                    v{appInfo.version} ({appInfo.build})
                  </Text>
                  <CopyIcon
                    width={16}
                    height={16}
                    stroke={theme.colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
              <Text style={styles.llamaBuildText}>
                llama.cpp {BuildInfo.number} ({BuildInfo.commit.substring(0, 7)}
                )
              </Text>
            </View>
          </View>

          {/* KUSMUS Sovereign Status Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Sovereign Environment</Text>
            <View style={{marginTop: 8, gap: 6}}>
              <Text variant="bodyMedium">
                • <Text style={{fontWeight: 'bold'}}>Runtime:</Text> Local On-Device Python (Chaquopy)
              </Text>
              <Text variant="bodyMedium">
                • <Text style={{fontWeight: 'bold'}}>Offline Status:</Text> Network Sandbox Enabled
              </Text>
              
              <View style={{marginTop: 6}}>
                <Text variant="bodyMedium" style={{fontWeight: 'bold'}}>Model Storage Quota:</Text>
                {(() => {
                  const budget = brainHubStore.storageBudget;
                  const dispPercent = (budget.dispatcherSize / budget.totalCeiling) * 100;
                  const elitePercent = (budget.eliteModelsSize / budget.totalCeiling) * 100;
                  const freePercent = Math.max(0, 100 - dispPercent - elitePercent);
                  return (
                    <View style={{marginTop: 6, marginBottom: 12}}>
                      <View style={{height: 12, width: '100%', flexDirection: 'row', borderRadius: 6, overflow: 'hidden', backgroundColor: 'rgba(255, 255, 255, 0.08)'}}>
                        <View style={{width: `${dispPercent}%`, backgroundColor: '#8a2be2'}} />
                        <View style={{width: `${elitePercent}%`, backgroundColor: '#007bff'}} />
                        <View style={{width: `${freePercent}%`}} />
                      </View>
                      <View style={{flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 6}}>
                        <Text style={{fontSize: 11, color: '#a060eb'}}>🟣 Butler: {formatBytes(budget.dispatcherSize)}</Text>
                        <Text style={{fontSize: 11, color: '#3b82f6'}}>🔵 Specialists: {formatBytes(budget.eliteModelsSize)}</Text>
                        <Text style={{fontSize: 11, color: '#888'}}>⚪ Free Quota: {formatBytes(Math.max(0, budget.totalCeiling - budget.used))}</Text>
                      </View>
                    </View>
                  );
                })()}
              </View>

              <Text variant="bodyMedium">
                • <Text style={{fontWeight: 'bold'}}>Local Specialists:</Text> {
                  brainHubStore.downloadedEliteModels.length
                } of 7 modules active
              </Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{l10n.about.supportProject}</Text>
            <Text variant="bodyMedium" style={styles.description}>
              {l10n.about.supportProjectDescription}
            </Text>
            <Button
              mode="outlined"
              onPress={() =>
                Linking.openURL('https://kusmus.org/about')
              }
              style={styles.actionButton}
              icon={WebButtonIcon}>
              Partner with us
            </Button>
            <Text style={styles.orText}>{l10n.about.orBy}</Text>
            <Button
              mode="outlined"
              style={styles.actionButton}
              contentStyle={styles.feedbackButtonContent}
              icon={ChevronRightButtonIcon}
              onPress={() => setShowFeedback(true)}>
              {l10n.feedback.shareThoughtsButton}
            </Button>
          </View>

          <View style={styles.legalRow}>
            <Text
              style={styles.legalLink}
              onPress={() =>
                Linking.openURL('https://kusmus.org/privacy')
              }>
              {l10n.about.privacyPolicy}
            </Text>
            <Text style={styles.legalSeparator}>·</Text>
            <Text
              style={styles.legalLink}
              onPress={() => Linking.openURL('https://kusmus.org/terms')}>
              {l10n.about.termsOfService}
            </Text>
          </View>
        </View>
      </ScrollView>

      <Sheet
        title={l10n.feedback.title}
        isVisible={showFeedback}
        displayFullHeight
        onClose={() => setShowFeedback(false)}>
        <Sheet.ScrollView contentContainerStyle={styles.feedbackForm}>
          <View style={{marginBottom: 12, padding: 12, backgroundColor: 'rgba(0, 136, 255, 0.08)', borderRadius: 8, borderWidth: 1, borderColor: 'rgba(0, 136, 255, 0.2)'}}>
            <Text style={{fontSize: 12, color: '#00E5FF', fontWeight: '600'}}>
              Direct Executive Pipeline:
            </Text>
            <TouchableOpacity onPress={() => Linking.openURL('mailto:akporurho@kusmus.org?subject=Kusmus%20Feedback')}>
              <Text style={{fontSize: 13, color: '#FFFFFF', marginTop: 4}}>
                ✉️ akporurho@kusmus.org
              </Text>
            </TouchableOpacity>
            <Text style={{fontSize: 11, color: '#888888', marginTop: 4}}>
              All submissions route directly through our secure sovereign communication pipeline.
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{l10n.feedback.useCase.label}</Text>
            <TextInput
              defaultValue={useCase}
              onChangeText={setUseCase}
              placeholder={l10n.feedback.useCase.placeholder}
              multiline
              numberOfLines={4}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              {l10n.feedback.featureRequests.label}
            </Text>
            <TextInput
              defaultValue={featureRequests}
              onChangeText={setFeatureRequests}
              placeholder={l10n.feedback.featureRequests.placeholder}
              multiline
              numberOfLines={4}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              {l10n.feedback.generalFeedback.label}
            </Text>
            <TextInput
              defaultValue={generalFeedback}
              onChangeText={setGeneralFeedback}
              placeholder={l10n.feedback.generalFeedback.placeholder}
              multiline
              numberOfLines={4}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              {l10n.feedback.usageFrequency.label}
            </Text>
            <SegmentedButtons
              value={usageFrequency}
              onValueChange={setUsageFrequency}
              buttons={[
                {
                  value: 'daily',
                  label: l10n.feedback.usageFrequency.options.daily,
                },
                {
                  value: 'weekly',
                  label: l10n.feedback.usageFrequency.options.weekly,
                },
                {
                  value: 'monthly',
                  label: l10n.feedback.usageFrequency.options.monthly,
                },
                {
                  value: 'rarely',
                  label: l10n.feedback.usageFrequency.options.rarely,
                },
              ]}
              style={styles.segmentedButtons}
            />
          </View>
        </Sheet.ScrollView>
        <Sheet.Actions>
          <View style={styles.secondaryButtons}>
            <Button mode="text" onPress={() => setShowFeedback(false)}>
              {l10n.common.cancel}
            </Button>
          </View>
          <Button
            mode="contained"
            onPress={handleSubmit}
            loading={isSubmitting}
            disabled={isSubmitting}>
            {l10n.feedback.submit}
          </Button>
        </Sheet.Actions>
      </Sheet>
    </SafeAreaView>
  );
});
