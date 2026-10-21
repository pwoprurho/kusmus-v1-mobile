import React, {useEffect, useState, useRef} from 'react';
import {StyleSheet, View, Text, TouchableOpacity, Image, ActivityIndicator} from 'react-native';
import {Camera, useCameraDevice} from 'react-native-vision-camera';
import {observer} from 'mobx-react';
import {GlassmorphicCard} from '../GlassmorphicCard/GlassmorphicCard';
import {StatusIndicator} from '../StatusIndicator/StatusIndicator';
import {ONYX, VOLT, TEXT, SPACING, RADIUS, ALERT} from '../../theme/colors';
import {modelStore} from '../../../store';
import {skillRunner} from '../../services/SkillRunner';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

export interface VisionStreamWidgetProps {
  onPhotoCaptured?: (uri: string) => void;
  onExtractedText?: (text: string) => void;
  onClose?: () => void;
  initialActive?: boolean;
}

export const VisionStreamWidget: React.FC<VisionStreamWidgetProps> = observer(({
  onPhotoCaptured,
  onExtractedText,
  onClose,
  initialActive = false,
}) => {
  const device = useCameraDevice('back');
  const cameraRef = useRef<Camera>(null);
  
  const [hasPermission, setHasPermission] = useState(false);
  const [isActive, setIsActive] = useState(initialActive);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [lastPhotoUri, setLastPhotoUri] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const status = await Camera.requestCameraPermission();
      setHasPermission(status === 'granted');
    })();
  }, []);

  const handleToggle = () => {
    setIsActive(!isActive);
    if (isActive) {
      setAnalysisResult(null);
      setLastPhotoUri(null);
    }
  };

  const handleAnalyze = async () => {
    if (!cameraRef.current) return;
    
    setIsAnalyzing(true);
    setAnalysisResult(null);
    try {
      const photo = await cameraRef.current.takePhoto({
        flash: 'off',
      });
      const uri = `file://${photo.path}`;
      setLastPhotoUri(uri);
      onPhotoCaptured?.(uri);
      
      // Stop live preview while analyzing to save resources
      setIsActive(false);

      // Run OCR skill first
      const ocrResult = await skillRunner.runSkill('image_ocr_extract', {image_uri: uri});
      
      if (!ocrResult.success || !ocrResult.data || ocrResult.data.trim() === '') {
        setAnalysisResult('No readable text detected in the image.');
        setIsAnalyzing(false);
        onExtractedText?.('No readable text detected in the image.');
        return;
      }

      const extractedText = ocrResult.data;

      // Ask LLM to analyze the OCR output
      if (!modelStore.engine) {
        setAnalysisResult(`OCR Extracted Text:\n${extractedText}\n\n(No active LLM to analyze further)`);
        setIsAnalyzing(false);
        return;
      }

      const prompt = `System: You are KUSMUS Vision Assistant. You have just looked at a scene and extracted the following text via on-device OCR. Briefly summarize what you see and what it means in 1-2 concise sentences.
Extracted Text:
"${extractedText}"

KUSMUS Summary:`;

      let responseText = '';
      await modelStore.engine.completion({
        prompt,
        temperature: 0.3,
        n_predict: 80,
      }, (chunk) => {
        responseText += chunk;
      });

      setAnalysisResult(responseText.trim());
      onExtractedText?.(responseText.trim());
    } catch (e: any) {
      setAnalysisResult(`Error: ${e.message}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <GlassmorphicCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.cardLabel}>VISION STREAM (THE EYE)</Text>
          <TouchableOpacity onPress={handleToggle} style={styles.toggleBtn}>
            <View style={[styles.toggleDot, {backgroundColor: isActive ? VOLT.primary : TEXT.secondary}]} />
            <Text style={styles.toggleText}>{isActive ? 'LIVE' : 'STANDBY'}</Text>
          </TouchableOpacity>
        </View>
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
          <StatusIndicator status={isActive ? 'active' : isAnalyzing ? 'loading' : 'idle'} size={6} showLabel={false} />
          {onClose && (
            <TouchableOpacity onPress={onClose} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <Text style={{color: TEXT.secondary, fontSize: 16, fontWeight: 'bold', paddingHorizontal: 4}}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isActive && hasPermission && device && (
        <View style={styles.cameraContainer}>
          <Camera
            ref={cameraRef}
            style={styles.camera}
            device={device}
            isActive={isActive}
            photo={true}
          />
          <TouchableOpacity style={styles.analyzeBtn} onPress={handleAnalyze} disabled={isAnalyzing}>
            <Text style={styles.analyzeBtnText}>ANALYZE SCENE</Text>
          </TouchableOpacity>
        </View>
      )}

      {isActive && hasPermission && !device && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>No camera device detected on this hardware.</Text>
        </View>
      )}

      {isActive && !hasPermission && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Camera permission denied.</Text>
        </View>
      )}

      {lastPhotoUri && !isActive && (
        <View style={styles.resultContainer}>
          <Image source={{uri: lastPhotoUri}} style={styles.thumbnail} />
          <View style={styles.analysisBox}>
            {isAnalyzing ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={VOLT.primary} size="small" />
                <Text style={styles.loadingText}>Synthesizing scene data...</Text>
              </View>
            ) : (
              <Text style={styles.analysisText}>{analysisResult}</Text>
            )}
          </View>
        </View>
      )}
    </GlassmorphicCard>
  );
});

const styles = StyleSheet.create({
  card: {
    marginBottom: SPACING.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardLabel: {
    fontSize: 10,
    fontFamily: 'Inter-Bold',
    color: TEXT.secondary,
    letterSpacing: 2,
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  toggleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  toggleText: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
  },
  cameraContainer: {
    height: 180,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  analyzeBtn: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderWidth: 1,
    borderColor: VOLT.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  analyzeBtnText: {
    fontSize: 11,
    fontFamily: 'Inter-Bold',
    color: VOLT.primary,
    letterSpacing: 1,
  },
  errorContainer: {
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,0,0,0.1)',
    borderRadius: RADIUS.md,
  },
  errorText: {
    color: ALERT.danger,
    fontFamily: 'Inter-Medium',
    fontSize: 12,
  },
  resultContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  thumbnail: {
    width: 80,
    height: 80,
    borderRadius: RADIUS.sm,
    backgroundColor: '#000',
  },
  analysisBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 10,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    color: VOLT.primary,
    fontSize: 11,
    fontFamily: 'Inter-Medium',
  },
  analysisText: {
    color: TEXT.primary,
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    lineHeight: 18,
  }
});
