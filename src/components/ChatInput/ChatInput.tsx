import * as React from 'react';
import {
  TextInput,
  TextInputProps,
  View,
  Animated,
  TouchableOpacity,
  Alert,
  ScrollView,
  Image,
  Modal,
} from 'react-native';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {useCameraPermission} from 'react-native-vision-camera';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';
import {pick, pickDirectory, keepLocalCopy, types} from '@react-native-documents/picker';

import {observer} from 'mobx-react';
import {IconButton, Text} from 'react-native-paper';

import {hasVideoCapability} from '../../utils/pal-capabilities';
import {VisionStreamWidget} from '../../kusmus/components/VisionStreamWidget/VisionStreamWidget';
import {ModelCapabilities} from '../../utils/modelCapabilities';

import {
  ChevronUpIcon,
  VideoRecorderIcon,
  PlusIcon,
  AtomIcon,
} from '../../assets/icons';

import {useTheme} from '../../hooks';

import {createStyles} from './styles';

import {chatSessionStore, modelStore, palStore, uiStore, ttsStore} from '../../store';
import {personaStore} from '../../kusmus/store/PersonaStore';
import {ragService} from '../../kusmus/services/RagService';
import {speechToTextService} from '../../kusmus/services/SpeechToTextService';

import {MessageType} from '../../utils/types';
import {L10nContext, UserContext} from '../../utils';

import {SendButton} from '../SendButton/SendButton';
import {StopButton} from '../StopButton/StopButton';
import {Menu} from '../Menu/Menu';
import {VoiceChip} from '../VoiceChip/VoiceChip';
import {ArtifactDrawerSheet} from '../ArtifactDrawerSheet/ArtifactDrawerSheet';

export interface ChatInputTopLevelProps {
  /** Whether the AI is currently streaming tokens */
  isStreaming?: boolean;
  /** Will be called on {@link SendButton} tap. Has {@link MessageType.PartialText} which can
   * be transformed to {@link MessageType.Text} and added to the messages list. */
  onSendPress: (message: MessageType.PartialText) => void;
  onStopPress?: () => void;
  onCancelEdit?: () => void;
  onPalBtnPress?: () => void;
  isStopVisible?: boolean;
  /** Controls the visibility behavior of the {@link SendButton} based on the
   * `TextInput` state. Defaults to `editing`. */
  sendButtonVisibilityMode?: 'always' | 'editing';
  textInputProps?: TextInputProps;
  isPickerVisible?: boolean;
  inputBackgroundColor?: string;
  /** External control for selected images (for edit mode) */
  defaultImages?: string[];
  onDefaultImagesChange?: (images: string[]) => void;
  onDocumentSelect?: (file: { name: string; uri: string }) => void;
  /** Callback for multi-document selection (files or folder) */
  onDocumentsSelect?: (files: Array<{ name: string; uri: string }>) => void;
  onLiveVisionPress?: () => void;

  /** Camera-specific props */
  isCameraActive?: boolean;
  onStartCamera?: () => void;
  /** For camera input, allows direct editing of the prompt text */
  promptText?: string;
  onPromptTextChange?: (text: string) => void;
  /** Whether to show the image upload button */
  showImageUpload?: boolean;
  /** Model capabilities object for driving + button menu */
  modelCapabilities?: ModelCapabilities;
  /** @deprecated Use modelCapabilities.hasVision instead */
  isVisionEnabled?: boolean;
  /** Whether to show the thinking toggle button */
  showThinkingToggle?: boolean;
  /** Whether thinking mode is currently enabled */
  isThinkingEnabled?: boolean;
  /** Callback when thinking toggle is pressed */
  onThinkingToggle?: (enabled: boolean) => void;
}

export interface ChatInputAdditionalProps {
  /** Camera-specific props */
  isCameraActive?: boolean;
  onStartCamera?: () => void;
  /** For camera input, allows direct editing of the prompt text */
  promptText?: string;
  onPromptTextChange?: (text: string) => void;
  /** Whether to show the image upload button */
  showImageUpload?: boolean;
  /** Whether to show the thinking toggle button */
  showThinkingToggle?: boolean;
  /** Whether thinking mode is currently enabled */
  isThinkingEnabled?: boolean;
  /** Callback when thinking toggle is pressed */
  onThinkingToggle?: (enabled: boolean) => void;
}

export type ChatInputProps = ChatInputTopLevelProps & ChatInputAdditionalProps;

const hapticOptions = {
  enableVibrateFallback: true,
  ignoreAndroidSystemSettings: false,
};

/** Bottom bar input component with a text input, attachment and
 * send buttons inside. By default hides send button when text input is empty. */
export const ChatInput = observer(
  ({
    isStreaming = false,
    onSendPress,
    onStopPress,
    onCancelEdit,
    onPalBtnPress,
    isStopVisible,
    sendButtonVisibilityMode,
    textInputProps,
    isPickerVisible,
    inputBackgroundColor,
    isCameraActive = false,
    onStartCamera,
    promptText,
    onPromptTextChange,
    showImageUpload = false,
    isVisionEnabled = false,
    modelCapabilities,
    defaultImages,
    onDefaultImagesChange,
    showThinkingToggle = false,
    isThinkingEnabled = false,
    onThinkingToggle,
    onDocumentSelect,
    onDocumentsSelect,
    onLiveVisionPress,
  }: ChatInputProps) => {
    const l10n = React.useContext(L10nContext);
    const theme = useTheme();
    const user = React.useContext(UserContext);
    const inputRef = React.useRef<TextInput>(null);
    const editBarHeight = React.useRef(new Animated.Value(0)).current;
    const iconRotation = React.useRef(new Animated.Value(0)).current;
    const activeSession = chatSessionStore.sessions?.find(
      s => s.id === chatSessionStore.activeSessionId,
    );
    const activePalId = activeSession?.activePalId || chatSessionStore.newChatPalId || personaStore.activePersonaId;
    const currentActivePal = palStore.pals.find(pal => pal.id === activePalId);

    // Camera permission hook from react-native-vision-camera
    const {hasPermission, requestPermission} = useCameraPermission();

    const hasActiveModel = !!modelStore.activeModelId;

    const [isArtifactDrawerVisible, setIsArtifactDrawerVisible] = React.useState(false);

    // Use `defaultValue` if provided
    const [text, setText] = React.useState(textInputProps?.defaultValue ?? '');
    // State for selected images - use external control when provided
    const [internalSelectedImages, setInternalSelectedImages] = React.useState<
      string[]
    >([]);
    const selectedImages = defaultImages ?? internalSelectedImages;
    const setSelectedImages =
      onDefaultImagesChange ?? setInternalSelectedImages;
    // State for image upload menu
    const [showImageUploadMenu, setShowImageUploadMenu] = React.useState(false);
    // State for showing "model not loaded" helper text
    const [showModelWarning, setShowModelWarning] = React.useState(false);
    const [isRecording, setIsRecording] = React.useState(false);
    const [isLiveMoodActive, setIsLiveMoodActive] = React.useState(false);
    const [liveMoodType, setLiveMoodType] = React.useState<'screen' | 'camera' | null>(null);
    const [isVisionModalVisible, setIsVisionModalVisible] = React.useState(false);
    // State for selected document attachments (name + uri chips) — per-message, cleared on send
    const [selectedDocuments, setSelectedDocuments] = React.useState<
      Array<{name: string; uri: string}>
    >([]);
    // Merge session-level active documents with per-message local docs for display
    const sessionActiveDocs = chatSessionStore.getActiveDocumentsForCurrentSession?.() ?? [];
    const allDisplayDocuments = React.useMemo(() => {
      const merged = [...sessionActiveDocs];
      for (const doc of selectedDocuments) {
        if (!merged.some(d => d.uri === doc.uri)) {
          merged.push(doc);
        }
      }
      return merged;
    }, [sessionActiveDocs, selectedDocuments]);
    const isEditMode = chatSessionStore.isEditMode;



    // Derive effective vision capability from modelCapabilities or legacy prop
    const effectiveHasVision = modelCapabilities?.hasVision ?? isVisionEnabled;
    const effectiveHasAudio = modelCapabilities?.hasAudio ?? false;
    const effectiveHasVideo = modelCapabilities?.hasVideo ?? false;

    const handleMicPress = async () => {
      if (!isRecording) {
        try {
          await speechToTextService.startRecording();
          setIsRecording(true);
          ReactNativeHapticFeedback.trigger('impactLight', hapticOptions);
        } catch (error) {
          console.warn('[ChatInput] Unable to start voice recording:', error);
          Alert.alert(
            'Microphone unavailable',
            error instanceof Error ? error.message : 'Could not start microphone recording.',
          );
        }
        return;
      }

      setIsRecording(false);
      ReactNativeHapticFeedback.trigger('notificationSuccess', hapticOptions);
      try {
        const transcription = await speechToTextService.stopAndTranscribe();
        setText(previous => previous ? `${previous.trimEnd()} ${transcription}` : transcription);
        inputRef.current?.focus();
      } catch (error) {
        console.warn('[ChatInput] Offline Whisper transcription failed:', error);
        Alert.alert(
          'Voice transcription failed',
          error instanceof Error ? error.message : 'Could not transcribe this recording.',
        );
      }
    };

    const styles = createStyles({theme, isEditMode});

    // For camera input, use promptText if provided
    const isVideoCapable =
      currentActivePal && hasVideoCapability(currentActivePal);
    const value =
      isVideoCapable && promptText !== undefined
        ? promptText
        : (textInputProps?.value ?? text);

    React.useEffect(() => {
      if (isEditMode) {
        // Animate edit bar height
        Animated.spring(editBarHeight, {
          toValue: 28,
          useNativeDriver: false,
          friction: 8,
        }).start();
        // Focus input
        inputRef.current?.focus();
      } else {
        Animated.spring(editBarHeight, {
          toValue: 0,
          useNativeDriver: false,
          friction: 8,
        }).start();
        onCancelEdit?.();
      }
    }, [isEditMode, editBarHeight, onCancelEdit]);

    React.useEffect(() => {
      Animated.spring(iconRotation, {
        toValue: isPickerVisible ? 1 : 0,
        useNativeDriver: true,
        friction: 8,
      }).start();
    }, [isPickerVisible, iconRotation]);

    const handleChangeText = (newText: string) => {
      if (isVideoCapable && onPromptTextChange) {
        onPromptTextChange(newText);
      } else {
        setText(newText);
        textInputProps?.onChangeText?.(newText);
      }
    };

    const handleSend = () => {
      const trimmedValue = value.trim();
      if (trimmedValue) {
        // Check if model is loaded before sending
        if (!hasActiveModel) {
          // Trigger haptic feedback to indicate the action is blocked
          ReactNativeHapticFeedback.trigger(
            'notificationWarning',
            hapticOptions,
          );
          // Show warning helper text
          setShowModelWarning(true);
          // Auto-hide after 3 seconds
          setTimeout(() => setShowModelWarning(false), 3000);
          return;
        }

        // Include imageUris and documentUris in the message object
        onSendPress({
          text: trimmedValue,
          type: 'text',
          imageUris: selectedImages.length > 0 ? selectedImages : undefined,
          documentUris: allDisplayDocuments.length > 0 ? allDisplayDocuments : undefined,
        });
        setText('');
        textInputProps?.onChangeText?.('');
        // Clear per-message attachments after sending (session-level docs persist)
        setSelectedImages([]);
        setSelectedDocuments([]);
      }
    };

    // Handle plus button press to show image upload menu
    const handlePlusButtonPress = () => {
      setShowImageUploadMenu(true);
    };

    // Need to figure this out:
    // Handle taking a photo with the camera using react-native-image-picker
    // but with permission checking from react-native-vision-camera
    const handleTakePhoto = async () => {
      try {
        if (!hasPermission) {
          const permissionResult = await requestPermission();
          if (!permissionResult) {
            Alert.alert(
              l10n.camera.permissionTitle,
              l10n.camera.permissionMessage,
            );
            setShowImageUploadMenu(false);
            return;
          }
        }

        // Disable auto-release during camera operation
        // this is only needed on Android.
        modelStore.disableAutoRelease('camera-photo');

        const result = await launchCamera({
          mediaType: 'photo',
          quality: 0.8,
        });

        if (result.assets && result.assets.length > 0 && result.assets[0].uri) {
          const newImages = [...selectedImages, result.assets[0].uri];
          setSelectedImages(newImages);
        }
        setShowImageUploadMenu(false);
      } catch (error) {
        console.error('Error taking photo:', error);
        Alert.alert(
          l10n.errors.cameraErrorTitle,
          l10n.errors.cameraErrorMessage,
        );
      } finally {
        // Re-enable auto-release after camera operation
        modelStore.enableAutoRelease('camera-photo');
      }
    };

    // Handle selecting images from the gallery
    const handleSelectImages = async () => {
      try {
        // Disable auto-release during gallery operation
        // this is only needed on Android.
        modelStore.disableAutoRelease('image-gallery');

        const result = await launchImageLibrary({
          mediaType: 'photo',
          selectionLimit: 5, // Allow multiple images
          quality: 0.8,
        });

        if (result.assets && result.assets.length > 0) {
          const newUris = result.assets
            .filter(asset => asset.uri)
            .map(asset => asset.uri as string);

          if (newUris.length > 0) {
            const newImages = [...selectedImages, ...newUris];
            setSelectedImages(newImages);
          }
        }
        setShowImageUploadMenu(false);
      } catch (error) {
        console.error('Error selecting images:', error);
        Alert.alert(
          l10n.errors.galleryErrorTitle,
          l10n.errors.galleryErrorMessage,
        );
      } finally {
        // Re-enable auto-release after gallery operation
        modelStore.enableAutoRelease('image-gallery');
      }
    };

    // Remove an image from the selection
    const handleRemoveImage = (index: number) => {
      const newImages = [...selectedImages];
      newImages.splice(index, 1);
      setSelectedImages(newImages);
    };

    const handleUploadDocument = async () => {
      try {
        const res = await pick({
          allowMultiSelection: true,
          type: [
            types.pdf,
            types.doc,
            types.docx,
            types.ppt,
            types.pptx,
            types.xls,
            types.xlsx,
            types.csv,
            types.plainText
          ],
        });
        if (res && res.length > 0) {
          setShowImageUploadMenu(false);
          const pickedFiles = res.filter(f => {
            if (!f.uri) return false;
            if (f.size && f.size > 50 * 1024 * 1024) {
              Alert.alert("File Too Large", `The file ${f.name} exceeds the 50MB size limit and will not be processed.`);
              return false;
            }
            return true;
          });

          // Persist the picker result inside app storage. Android providers
          // commonly return content:// URIs, which are not reliable long-term
          // file paths for offline RAG ingestion after the picker session ends.
          let newDocs: Array<{name: string; uri: string}> = [];
          if (pickedFiles.length > 0) {
            const filesToCopy = pickedFiles.map((file, index) => {
              const originalName = file.name || `document-${index}.bin`;
              const safeName = originalName.split(/[\\/]/).pop()?.replace(/[^a-zA-Z0-9._-]/g, '_') || `document-${index}.bin`;
              const convertible = (file as any).convertibleToMimeTypes?.[0];
              const convertType = typeof convertible === 'string' ? convertible : convertible?.mimeType;
              return {
                uri: file.uri,
                fileName: `${Date.now()}-${index}-${safeName}`,
                ...(file.isVirtual && convertType
                  ? {convertVirtualFileToType: convertType}
                  : {}),
              };
            }) as [{uri: string; fileName: string; convertVirtualFileToType?: string}, ...{uri: string; fileName: string; convertVirtualFileToType?: string}[]];

            const copyResults = await keepLocalCopy({
              files: filesToCopy,
              destination: 'documentDirectory',
            });
            newDocs = copyResults.reduce<Array<{name: string; uri: string}>>((documents, result, index) => {
              if (result.status === 'success') {
                documents.push({
                  name: pickedFiles[index].name || 'Document',
                  uri: result.localUri,
                });
              } else {
                Alert.alert(
                  'Document Import Failed',
                  result.copyError || `Unable to copy ${pickedFiles[index].name || 'document'} into app storage.`,
                );
              }
              return documents;
            }, []);
          }

          // Add persistent local copies to chips and ingestion callbacks.
          if (newDocs.length > 0) {
            setSelectedDocuments(prev => [...prev, ...newDocs]);
            // Also trigger ingestion callbacks
            if (onDocumentsSelect) {
              onDocumentsSelect(newDocs);
            } else {
              // Legacy single-file fallback
              for (const doc of newDocs) {
                onDocumentSelect?.(doc);
              }
            }
          }
        }
      } catch (err) {
        console.warn('Document picker failed:', err);
      }
    };



    // Handle selecting audio files (for audio-capable models)
    const handleSelectAudioFiles = async () => {
      try {
        const res = await pick({
          allowMultiSelection: true,
          type: ['audio/*'],
        });
        if (res && res.length > 0) {
          setShowImageUploadMenu(false);
          const newDocs = res
            .filter(f => f.uri)
            .map(f => ({name: f.name || 'Audio', uri: f.uri!}));
          setSelectedDocuments(prev => [...prev, ...newDocs]);
          if (onDocumentsSelect) {
            onDocumentsSelect(newDocs);
          }
        }
      } catch (err) {
        console.warn('Audio picker failed:', err);
      }
    };

    // Handle selecting video files (for video-capable models)
    const handleSelectVideoFiles = async () => {
      try {
        const res = await pick({
          allowMultiSelection: true,
          type: ['video/*'],
        });
        if (res && res.length > 0) {
          setShowImageUploadMenu(false);
          const newDocs = res
            .filter(f => f.uri)
            .map(f => ({name: f.name || 'Video', uri: f.uri!}));
          setSelectedDocuments(prev => [...prev, ...newDocs]);
          if (onDocumentsSelect) {
            onDocumentsSelect(newDocs);
          }
        }
      } catch (err) {
        console.warn('Video picker failed:', err);
      }
    };

    // Remove a document from the selection (handles both session-level and per-message docs)
    const handleRemoveDocument = (index: number) => {
      const docToRemove = allDisplayDocuments[index];
      if (!docToRemove) return;
      // Remove from session store if it's a session-level active doc
      if (sessionActiveDocs.some(d => d.uri === docToRemove.uri)) {
        chatSessionStore.removeActiveDocumentFromCurrentSession(docToRemove.name);
      }
      // Also remove from local per-message state
      setSelectedDocuments(prev => prev.filter(d => d.uri !== docToRemove.uri));
    };

    const handleCancel = () => {
      setText('');
      onCancelEdit?.();
    };

    const isSendButtonVisible =
      !isStreaming &&
      !isStopVisible &&
      user &&
      !isVideoCapable && // Hide send button for video-capable pals
      (sendButtonVisibilityMode === 'always' || value.trim());
    const isSendButtonEnabled =
      value.trim().length > 0 &&
      !isStreaming &&
      !modelStore.isContextLoading &&
      !modelStore.inferencing &&
      !chatSessionStore.isGenerating;
    const sendButtonOpacity = isSendButtonEnabled ? 1 : 0.4;

    const rotateInterpolate = iconRotation.interpolate({
      inputRange: [0, 1],
      outputRange: ['0deg', '180deg'],
    });

    const onSurfaceColor = currentActivePal?.color?.[0] || theme.colors.text;
    const onSurfaceColorVariant = onSurfaceColor + '55'; // for disabled state or placeholder text
    // Plus button state
    const isPlusButtonEnabled = !isStreaming;

    const plusColor = isPlusButtonEnabled
      ? onSurfaceColor
      : onSurfaceColorVariant;

    const handleReadAloud = async (doc: {name: string; uri: string}) => {
      try {
        const text = await ragService.readTextFromFile(doc.uri, doc.name);
        if (text) {
          // Play using the global TTS store. Using 'supertonic' default voice.
          // The messageId is a unique identifier to handle stop/play collisions.
          ttsStore.play(`read-aloud-${doc.uri}`, text, {hadReasoning: false});
        } else {
          Alert.alert('Read Aloud Failed', 'Could not extract text from document.');
        }
      } catch (e) {
        console.error('Read Aloud Error:', e);
        Alert.alert('Read Aloud Failed', 'An error occurred while reading the document.');
      }
    };

    return (
      <View style={styles.container}>
        <View style={styles.inputContainer}>
          {/* Live Mood Status Overlay */}
          {isLiveMoodActive && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: 'rgba(255, 69, 58, 0.15)',
                paddingVertical: 6,
                paddingHorizontal: 12,
                borderRadius: 8,
                margin: 8,
                borderWidth: 1,
                borderColor: 'rgba(255, 69, 58, 0.3)',
              }}>
              <View style={{flexDirection: 'row', alignItems: 'center'}}>
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: '#FF453A',
                    marginRight: 8,
                  }}
                />
                <Text style={{color: '#FF453A', fontSize: 12, fontWeight: 'bold'}}>
                  LIVE FEED ACTIVE ({liveMoodType === 'screen' ? 'SCREEN SHARE' : 'CAMERA'})
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setIsLiveMoodActive(false);
                  setLiveMoodType(null);
                  Alert.alert("Live Mood", "Live sharing stopped.");
                }}>
                <Text style={{color: '#FF3B30', fontSize: 11, fontWeight: 'bold'}}>STOP</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Edit Bar (when in edit mode) */}
          {isEditMode && (
            <Animated.View
              style={[
                styles.editBar,
                {
                  height: editBarHeight,
                },
              ]}>
              <Text variant="labelSmall" style={styles.editBarText}>
                Editing message
              </Text>
              <IconButton
                icon="close"
                size={16}
                onPress={handleCancel}
                style={styles.editBarButton}
                iconColor={theme.colors.onSurfaceVariant}
                testID="cancel-edit-button"
              />
            </Animated.View>
          )}

          {/* Image Preview Section */}
          {selectedImages.length > 0 && (
            <View
              style={[
                styles.imagePreviewContainer,
                isEditMode && styles.imagePreviewContainerEditMode,
              ]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.imageScrollContent}>
                {selectedImages.map((uri, index) => (
                  <View key={`${uri}-${index}`} style={styles.imageContainer}>
                    <Image
                      source={{uri}}
                      style={styles.previewImage}
                      accessibilityLabel={`Image preview ${index + 1} of ${
                        selectedImages.length
                      }`}
                    />
                    <IconButton
                      icon="close-circle"
                      size={20}
                      iconColor={theme.colors.error}
                      style={styles.removeImageButton}
                      onPress={() => handleRemoveImage(index)}
                      accessibilityLabel={`Remove image ${index + 1}`}
                    />
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Document / File Preview Section — shows session-level + per-message docs */}
          {allDisplayDocuments.length > 0 && (
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: 'transparent',
                paddingHorizontal: 12,
                paddingTop: 8,
                paddingBottom: 4,
              }}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{flexDirection: 'row', gap: 8}}>
                {allDisplayDocuments.map((doc, index) => {
                  const isSessionDoc = sessionActiveDocs.some(d => d.uri === doc.uri);
                  return (
                  <View
                    key={`${doc.uri}-${index}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: isSessionDoc
                        ? theme.colors.primaryContainer
                        : theme.colors.elevation.level2,
                      paddingLeft: 10,
                      paddingRight: 4,
                      paddingVertical: 4,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: isSessionDoc
                        ? theme.colors.primary
                        : theme.colors.outlineVariant,
                    }}>
                    <IconButton
                      icon={
                        doc.name.startsWith('Folder:')
                          ? 'folder'
                          : doc.name.endsWith('.mp3') || doc.name.endsWith('.wav')
                          ? 'music'
                          : doc.name.endsWith('.mp4')
                          ? 'video'
                          : 'file-document-outline'
                      }
                      size={16}
                      style={{margin: 0, padding: 0}}
                    />
                    <Text
                      variant="bodySmall"
                      numberOfLines={1}
                      style={{
                        maxWidth: 120,
                        marginHorizontal: 4,
                        color: isSessionDoc
                          ? theme.colors.onPrimaryContainer
                          : theme.colors.onSurface,
                      }}>
                      {doc.name}
                    </Text>
                    <IconButton
                      icon="volume-high"
                      size={16}
                      iconColor={theme.colors.primary}
                      style={{margin: 0, padding: 0}}
                      onPress={() => handleReadAloud(doc)}
                      accessibilityLabel={`Read aloud ${doc.name}`}
                    />
                    <IconButton
                      icon="close-circle"
                      size={16}
                      iconColor={theme.colors.error}
                      style={{margin: 0, padding: 0}}
                      onPress={() => handleRemoveDocument(index)}
                      accessibilityLabel={`Remove ${doc.name}`}
                    />
                  </View>
                  );
                })}
              </ScrollView>
            </View>
          )}
          <View
            style={[
              styles.textInputArea,
              {
                paddingTop: isEditMode
                  ? selectedImages.length > 0
                    ? 8 // Reduced padding when images present in edit mode
                    : 48 // Edit bar height (28px) + normal padding (20px)
                  : selectedImages.length > 0
                    ? 0
                    : 20,
              },
            ]}>
            {/* Subtle Prompt Label for Video Pals */}
            {isVideoCapable && (
              <Text
                variant="labelSmall"
                style={[styles.promptLabel, {color: onSurfaceColorVariant}]}>
                {l10n.palsScreen.prompt}:
              </Text>
            )}
            <TextInput
              ref={inputRef}
              multiline
              placeholder={
                isVideoCapable
                  ? l10n.video.promptPlaceholder
                  : l10n.components.chatInput.inputPlaceholder
              }
              placeholderTextColor={onSurfaceColorVariant}
              underlineColorAndroid="transparent"
              {...textInputProps}
              style={[
                styles.input,
                textInputProps?.style,
                {
                  color: onSurfaceColor,
                },
                isVideoCapable && styles.inputWithLabel,
              ]}
              onChangeText={handleChangeText}
              value={value}
              editable={
                isVideoCapable
                  ? !isStreaming && !isCameraActive
                  : (!chatSessionStore.isGenerating && !modelStore.isContextLoading && textInputProps?.editable !== false)
              }
              testID="chat-input"
              accessibilityLabel="Message input"
            />
          </View>

          {/* Control Bar (Bottom Row) */}
          <View style={styles.controlBar}>
            {/* Left Controls */}
            <View style={styles.leftControls}>
              {/* Plus Button for Image Upload and Document Upload (only for regular chat) */}
              {!isVideoCapable && (
                <Menu
                  visible={showImageUploadMenu}
                  onDismiss={() => setShowImageUploadMenu(false)}
                  anchorPosition="top"
                  anchor={
                    <TouchableOpacity
                      style={styles.plusButton}
                      disabled={!isPlusButtonEnabled}
                      onPress={
                        isPlusButtonEnabled ? handlePlusButtonPress : () => {}
                      }
                      accessibilityLabel="Add attachment"
                      accessibilityRole="button">
                      <PlusIcon width={20} height={20} stroke={plusColor} />
                    </TouchableOpacity>
                  }>
                  <Menu.Item
                    label={l10n.camera?.takePhoto || 'Camera (Take Photo)'}
                    icon="camera"
                    onPress={() => {
                      setShowImageUploadMenu(false);
                      handleTakePhoto();
                    }}
                  />
                  <Menu.Item
                    label="Live Vision & OCR Scanner"
                    icon="camera-iris"
                    onPress={() => {
                      setShowImageUploadMenu(false);
                      setIsVisionModalVisible(true);
                    }}
                  />
                  <Menu.Item
                    label={l10n.common?.gallery || 'Gallery (Select Images)'}
                    icon="image"
                    onPress={() => {
                      setShowImageUploadMenu(false);
                      handleSelectImages();
                    }}
                  />
                  {effectiveHasAudio && (
                    <Menu.Item
                      label="Attach Audio File(s)"
                      icon="music"
                      onPress={handleSelectAudioFiles}
                    />
                  )}
                  {effectiveHasVideo && (
                    <Menu.Item
                      label="Attach Video File(s)"
                      icon="video"
                      onPress={handleSelectVideoFiles}
                    />
                  )}
                  <Menu.Item
                    label="Attach Document(s)"
                    icon="file-document"
                    onPress={() => {
                      setShowImageUploadMenu(false);
                      handleUploadDocument();
                    }}
                  />
                </Menu>
              )}

              {/* Folder/Artifacts Drawer Trigger */}
              {!isVideoCapable && (
                <IconButton
                  icon="folder-multiple-outline"
                  size={20}
                  iconColor={plusColor}
                  onPress={() => setIsArtifactDrawerVisible(true)}
                  style={{margin: 0, padding: 0, marginLeft: 4}}
                  accessibilityLabel="View session artifacts"
                />
              )}

              {/* Pal Selector */}
              <View style={styles.palSelector}>
                <TouchableOpacity
                  style={[
                    styles.palBtn,
                    {
                      backgroundColor:
                        uiStore.colorScheme === 'dark'
                          ? theme.colors.inverseOnSurface
                          : theme.colors.inverseSurface,
                    },
                    currentActivePal?.color && {
                      backgroundColor: currentActivePal?.color?.[0],
                    },
                  ]}
                  onPress={onPalBtnPress}
                  accessibilityLabel="Select Brain Hub"
                  accessibilityRole="button">
                  <Animated.View
                    style={{
                      transform: [{rotate: rotateInterpolate}],
                    }}>
                    <ChevronUpIcon stroke={inputBackgroundColor} />
                  </Animated.View>
                </TouchableOpacity>

                {/* Pal Name Display */}
                {currentActivePal?.name && hasActiveModel && (
                  <Text
                    style={[
                      styles.palNameCompact,
                      {
                        color: onSurfaceColor,
                      },
                    ]}>
                    Brain Hub:{' '}
                    <Text
                      style={[
                        styles.palNameValueCompact,
                        {
                          color: onSurfaceColor,
                        },
                      ]}>
                      {currentActivePal?.name}
                    </Text>
                  </Text>
                )}
              </View>

              {/* Thinking Toggle Button */}
              {showThinkingToggle && !isCameraActive && (
                <TouchableOpacity
                  style={[
                    styles.thinkingToggleLeft,
                    isThinkingEnabled && {backgroundColor: onSurfaceColor},
                    {borderColor: onSurfaceColorVariant},
                  ]}
                  onPress={() => onThinkingToggle?.(!isThinkingEnabled)}
                  accessibilityLabel={
                    isThinkingEnabled
                      ? l10n.components.chatInput.thinkingToggle.disableThinking
                      : l10n.components.chatInput.thinkingToggle.enableThinking
                  }
                  accessibilityRole="button">
                  <AtomIcon
                    width={14}
                    height={14}
                    stroke={
                      isThinkingEnabled
                        ? inputBackgroundColor
                        : onSurfaceColorVariant
                    }
                    strokeWidth={2}
                  />
                  <Text
                    style={[
                      styles.thinkingToggleText,
                      isThinkingEnabled
                        ? {color: inputBackgroundColor}
                        : {color: onSurfaceColorVariant},
                    ]}>
                    {l10n.components.chatInput.thinkingToggle.thinkText}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Right Controls */}
            <View style={styles.rightControls}>
              {/* Helper text for model not loaded */}
              {showModelWarning && !hasActiveModel && (
                <View style={styles.helperTextContainer}>
                  <Text variant="bodySmall" style={styles.helperText}>
                    {l10n.chat.cannotSendWithoutModel}
                  </Text>
                </View>
              )}

              {/* Microphone Voice Input & Voice Cloning Activator */}
              {!isVideoCapable && (
                <IconButton
                  icon={isRecording ? 'microphone-off' : 'microphone'}
                  iconColor={isRecording ? theme.colors.error : onSurfaceColor}
                  size={20}
                  onPress={handleMicPress}
                  accessibilityLabel="Voice input"
                  accessibilityRole="button"
                  style={{margin: 0}}
                />
              )}

              {/* Voice chip (TTS) — always present so users can stop
                  audio independently of text generation. Self-gates:
                  returns null when TTS is unavailable. */}
              <VoiceChip />

              {/* Send/Stop Button */}
              {isStopVisible ? (
                <StopButton color={onSurfaceColor} onPress={onStopPress} />
              ) : isVideoCapable && !isCameraActive ? (
                /* Compact Start Video Button for Video Pals */
                <TouchableOpacity
                  style={[
                    styles.compactVideoButton,
                    {
                      backgroundColor: onSurfaceColor,
                    },
                  ]}
                  onPress={onStartCamera}
                  accessibilityLabel="Start video analysis"
                  accessibilityRole="button">
                  <VideoRecorderIcon
                    width={16}
                    height={16}
                    stroke="white"
                    strokeWidth={2}
                  />
                  <Text style={styles.compactButtonText}>
                    {l10n.video.startCamera}
                  </Text>
                </TouchableOpacity>
              ) : (
                isSendButtonVisible && (
                  <View style={{opacity: sendButtonOpacity}}>
                    <SendButton 
                      color={onSurfaceColor} 
                      onPress={handleSend} 
                      touchableOpacityProps={{disabled: !isSendButtonEnabled}}
                    />
                  </View>
                )
              )}
            </View>
          </View>
        </View>
        <ArtifactDrawerSheet
          isVisible={isArtifactDrawerVisible}
          onClose={() => setIsArtifactDrawerVisible(false)}
        />

        {/* Live Vision Stream & OCR Modal */}
        {isVisionModalVisible && (
          <Modal
            visible={isVisionModalVisible}
            transparent
            animationType="slide"
            onRequestClose={() => setIsVisionModalVisible(false)}>
            <View style={styles.visionModalOverlay}>
              <View style={styles.visionModalContent}>
                <VisionStreamWidget
                  initialActive={true}
                  onClose={() => setIsVisionModalVisible(false)}
                  onPhotoCaptured={uri => {
                    setSelectedImages([...selectedImages, uri]);
                  }}
                  onExtractedText={extracted => {
                    if (extracted && !extracted.startsWith('No readable text')) {
                      setText(prev => (prev ? `${prev}\n\n[OCR Text]: ${extracted}` : `[OCR Text]: ${extracted}`));
                      setIsVisionModalVisible(false);
                    }
                  }}
                />
              </View>
            </View>
          </Modal>
        )}
      </View>
    );
  },
);
