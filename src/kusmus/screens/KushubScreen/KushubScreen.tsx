/**
 * KUSMUS V1.0 — Kushub Skills Screen
 * Registry of available agentic skills and their OpenClaw schemas.
 */
import React, {useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
} from 'react-native';
import {observer} from 'mobx-react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {GlassmorphicCard} from '../../components/GlassmorphicCard/GlassmorphicCard';
import {StatusIndicator} from '../../components/StatusIndicator/StatusIndicator';
import {KUSHUB_SKILLS, KushubSkill} from '../../skills/registry';
import {ONYX, VOLT, TEXT, GLASS, SPACING, RADIUS} from '../../theme/colors';

import {kusmusStore} from '../../store/KusmusStore';
import {ragService} from '../../services/RagService';
import {pick, types} from '@react-native-documents/picker';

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
        <Text style={styles.schemaLabel}>KUSHUB V1.0 READY</Text>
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

  // Companion States
  const [videoOverlay, setVideoOverlay] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [webrtcCompanion, setWebrtcCompanion] = useState(false);

  // RAG States
  const [pdfFolder, setPdfFolder] = useState('/sdcard/Documents/PDFs');
  const [pdfQuery, setPdfQuery] = useState('neural networks');
  const [ragResult, setRagResult] = useState('');

  // OCR States
  const [ocrImageUri, setOcrImageUri] = useState('/sdcard/Pictures/screenshot_01.png');
  const [ocrResult, setOcrResult] = useState('');

  // Voice Cloner States
  const [clonerWavPath, setClonerWavPath] = useState('/sdcard/Recordings/sample.wav');
  const [clonerVoiceName, setClonerVoiceName] = useState('Specialist Voice A');
  const [voiceResult, setVoiceResult] = useState('');

  const triggerRAGSearch = async () => {
    if (!pdfQuery.trim()) {
      Alert.alert('RAG Search', 'Please enter a query.');
      return;
    }
    const res = await ragService.ingestAndQueryPdf(pdfQuery, pdfFolder);
    if (res.success) {
      setRagResult(res.context);
      Alert.alert('Success', `Indexed ${res.sourceFiles.length} file(s) and retrieved context.`);
    } else {
      Alert.alert('RAG Error', res.message);
    }
  };

  const triggerOCRExtract = async () => {
    if (!ocrImageUri.trim()) {
      Alert.alert('OCR Extraction', 'Please specify an image URI.');
      return;
    }
    const res = await ragService.extractTextFromImage(ocrImageUri);
    if (res.success) {
      setOcrResult(res.text);
      Alert.alert('Success', 'Text extracted from image.');
    } else {
      Alert.alert('OCR Error', res.message);
    }
  };

  const triggerVoiceCloning = async () => {
    if (!clonerWavPath.trim() || !clonerVoiceName.trim()) {
      Alert.alert('Voice Cloning', 'Please fill in audio URI and Voice Name.');
      return;
    }
    const res = await ragService.cloneVoice(clonerWavPath, clonerVoiceName);
    if (res.success) {
      setVoiceResult(res.message);
      Alert.alert('Success', `Registered cloned profile: ${res.voiceId}`);
    } else {
      Alert.alert('Cloning Error', res.message);
    }
  };

  const selectPdfFile = async () => {
    try {
      const res = await pick({
        type: [types.pdf],
      });
      if (res && res.length > 0) {
        setPdfFolder(res[0].uri);
      }
    } catch (err) {
      console.warn('PDF picker failed:', err);
    }
  };

  const selectOcrImage = async () => {
    try {
      const res = await pick({
        type: [types.images],
      });
      if (res && res.length > 0) {
        setOcrImageUri(res[0].uri);
      }
    } catch (err) {
      console.warn('Image picker failed:', err);
    }
  };

  const selectVoiceWav = async () => {
    try {
      const res = await pick({
        type: [types.audio],
      });
      if (res && res.length > 0) {
        setClonerWavPath(res[0].uri);
      }
    } catch (err) {
      console.warn('Audio picker failed:', err);
    }
  };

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
            data and native device features using the KusHub standard.
          </Text>
        </View>

        {/* Sovereign Agentic Companions section */}
        <Text style={styles.sectionHeader}>SOVEREIGN COMPANIONS</Text>

        <GlassmorphicCard style={styles.companionCard}>
          <View style={styles.companionRow}>
            <View style={styles.companionMeta}>
              <View style={styles.companionTitleRow}>
                <Icon name="camera-front" size={20} color={VOLT.primary} />
                <Text style={styles.companionTitle}>Live Video Overlay Camera</Text>
              </View>
              <Text style={styles.companionDesc}>
                Enables a floating overlay of the front/rear camera for spatial awareness tasks.
              </Text>
            </View>
            <Switch
              value={videoOverlay}
              onValueChange={setVideoOverlay}
              trackColor={{false: '#333', true: VOLT.primary}}
              thumbColor={videoOverlay ? '#fff' : '#aaa'}
            />
          </View>
        </GlassmorphicCard>

        <GlassmorphicCard style={styles.companionCard}>
          <View style={styles.companionRow}>
            <View style={styles.companionMeta}>
              <View style={styles.companionTitleRow}>
                <Icon name="monitor-screenshot" size={20} color={VOLT.primary} />
                <Text style={styles.companionTitle}>Screen-Sharing Companion</Text>
              </View>
              <Text style={styles.companionDesc}>
                Allows the SLM model to read screen-buffer layout contents for interactive help.
              </Text>
            </View>
            <Switch
              value={screenSharing}
              onValueChange={setScreenSharing}
              trackColor={{false: '#333', true: VOLT.primary}}
              thumbColor={screenSharing ? '#fff' : '#aaa'}
            />
          </View>
        </GlassmorphicCard>

        <GlassmorphicCard style={styles.companionCard}>
          <View style={styles.companionRow}>
            <View style={styles.companionMeta}>
              <View style={styles.companionTitleRow}>
                <Icon name="transit-connection-variant" size={20} color={VOLT.primary} />
                <Text style={styles.companionTitle}>WebRTC Remote Connector</Text>
              </View>
              <Text style={styles.companionDesc}>
                Connect to desktop brain hub weights and sync local/remote device contexts.
              </Text>
            </View>
            <Switch
              value={webrtcCompanion}
              onValueChange={setWebrtcCompanion}
              trackColor={{false: '#333', true: VOLT.primary}}
              thumbColor={webrtcCompanion ? '#fff' : '#aaa'}
            />
          </View>
        </GlassmorphicCard>

        {/* Interactive Ingestors and Tools */}
        <Text style={styles.sectionHeader}>INTEGRATED UTILITIES</Text>

        {/* PDF RAG indexing card */}
        <GlassmorphicCard style={styles.toolTriggerCard}>
          <Text style={styles.toolCardTitle}>📄 Sovereign PDF RAG indexing</Text>
          <Text style={styles.toolCardDesc}>Index college/school PDFs in a directory and retrieve search context.</Text>
          
          <Text style={styles.inputLabel}>Folder or File Path</Text>
          <View style={styles.rowContainer}>
            <TextInput
              style={[styles.textInput, styles.rowInput]}
              value={pdfFolder}
              onChangeText={setPdfFolder}
              placeholder="e.g. /sdcard/Documents/PDFs"
              placeholderTextColor={TEXT.tertiary}
            />
            <TouchableOpacity style={styles.selectButton} onPress={selectPdfFile}>
              <Text style={styles.selectButtonText}>SELECT</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.inputLabel}>Query / Search term</Text>
          <TextInput
            style={styles.textInput}
            value={pdfQuery}
            onChangeText={setPdfQuery}
            placeholder="e.g. quantum mechanics"
            placeholderTextColor={TEXT.tertiary}
          />

          <TouchableOpacity style={styles.triggerButton} onPress={triggerRAGSearch}>
            <Text style={styles.triggerBtnText}>EXECUTE RAG INDEX</Text>
          </TouchableOpacity>

          {ragResult ? (
            <View style={styles.resultContainer}>
              <Text style={styles.resultTitle}>RAG Output Context Preview:</Text>
              <Text style={styles.resultText} numberOfLines={4}>{ragResult}</Text>
            </View>
          ) : null}
        </GlassmorphicCard>

        {/* Image OCR reader card */}
        <GlassmorphicCard style={styles.toolTriggerCard}>
          <Text style={styles.toolCardTitle}>📷 Sovereign Image OCR Reader</Text>
          <Text style={styles.toolCardDesc}>Extract raw text/formulas from screenshot image paths.</Text>
          
          <Text style={styles.inputLabel}>Screenshot File Uri / Path</Text>
          <View style={styles.rowContainer}>
            <TextInput
              style={[styles.textInput, styles.rowInput]}
              value={ocrImageUri}
              onChangeText={setOcrImageUri}
              placeholder="e.g. /sdcard/Pictures/screenshot.png"
              placeholderTextColor={TEXT.tertiary}
            />
            <TouchableOpacity style={styles.selectButton} onPress={selectOcrImage}>
              <Text style={styles.selectButtonText}>SELECT</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.triggerButton} onPress={triggerOCRExtract}>
            <Text style={styles.triggerBtnText}>RUN OCR EXTRACTION</Text>
          </TouchableOpacity>

          {ocrResult ? (
            <View style={styles.resultContainer}>
              <Text style={styles.resultTitle}>OCR Text Output Preview:</Text>
              <Text style={styles.resultText} numberOfLines={4}>{ocrResult}</Text>
            </View>
          ) : null}
        </GlassmorphicCard>

        {/* Voice Cloning Profile card */}
        <GlassmorphicCard style={styles.toolTriggerCard}>
          <Text style={styles.toolCardTitle}>🗣️ Sovereign Voice Cloner</Text>
          <Text style={styles.toolCardDesc}>Clone style vectors from audio recordings to customize TTS profiles.</Text>
          
          <Text style={styles.inputLabel}>Audio WAV Reference Path</Text>
          <View style={styles.rowContainer}>
            <TextInput
              style={[styles.textInput, styles.rowInput]}
              value={clonerWavPath}
              onChangeText={setClonerWavPath}
              placeholder="e.g. /sdcard/Recordings/sample.wav"
              placeholderTextColor={TEXT.tertiary}
            />
            <TouchableOpacity style={styles.selectButton} onPress={selectVoiceWav}>
              <Text style={styles.selectButtonText}>SELECT</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.inputLabel}>Profile Voice Name</Text>
          <TextInput
            style={styles.textInput}
            value={clonerVoiceName}
            onChangeText={setClonerVoiceName}
            placeholder="e.g. My Voice Profile"
            placeholderTextColor={TEXT.tertiary}
          />

          <TouchableOpacity style={styles.triggerButton} onPress={triggerVoiceCloning}>
            <Text style={styles.triggerBtnText}>GENERATE VOICE PROFILE</Text>
          </TouchableOpacity>

          {voiceResult ? (
            <View style={styles.resultContainer}>
              <Text style={styles.resultTitle}>Voice Cloner Output Preview:</Text>
              <Text style={styles.resultText}>{voiceResult}</Text>
            </View>
          ) : null}
        </GlassmorphicCard>

        <Text style={styles.sectionHeader}>STANDARD SKILLS REGISTER</Text>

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
  companionCard: {
    marginBottom: SPACING.md,
    padding: SPACING.md,
  },
  companionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  companionMeta: {
    flex: 1,
    marginRight: SPACING.md,
  },
  companionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  companionTitle: {
    fontSize: 14,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
  },
  companionDesc: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    color: TEXT.tertiary,
    lineHeight: 16,
  },
  toolTriggerCard: {
    marginBottom: SPACING.md,
    padding: SPACING.md,
  },
  toolCardTitle: {
    fontSize: 14,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
    marginBottom: 4,
  },
  toolCardDesc: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    color: TEXT.tertiary,
    marginBottom: SPACING.md,
  },
  inputLabel: {
    fontSize: 10,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    marginBottom: 4,
    marginTop: 8,
  },
  textInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: GLASS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    color: TEXT.primary,
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    marginBottom: SPACING.sm,
  },
  triggerButton: {
    backgroundColor: `${VOLT.primary}15`,
    borderColor: `${VOLT.primary}40`,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  triggerBtnText: {
    fontSize: 10,
    fontFamily: 'Inter-Bold',
    color: VOLT.primary,
    letterSpacing: 1,
  },
  resultContainer: {
    marginTop: SPACING.md,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    borderWidth: 1,
    borderColor: GLASS.border,
  },
  resultTitle: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: VOLT.tertiary,
    marginBottom: 4,
  },
  resultText: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    color: TEXT.secondary,
    lineHeight: 16,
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
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.md,
  },
  rowInput: {
    flex: 1,
    marginBottom: 0,
  },
  selectButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: GLASS.border,
    justifyContent: 'center',
    alignItems: 'center',
    height: 40,
  },
  selectButtonText: {
    fontSize: 10,
    fontFamily: 'Inter-Bold',
    color: VOLT.tertiary,
    letterSpacing: 1,
  },
});

