import * as React from 'react';
import {
  Linking,
  Text,
  View,
  Image,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import {IconButton} from 'react-native-paper';

import ParsedText from 'react-native-parsed-text';
import {
  LinkPreview,
  PreviewData,
  REGEX_LINK,
} from '@flyerhq/react-native-link-preview';

import {useTheme} from '../../hooks';

import {styles} from './styles';
import {MarkdownView} from '../MarkdownView';
import {SkillExecutionCard} from '../../kusmus/components';

import {MessageType} from '../../utils/types';
import {
  excludeDerivedMessageProps,
  getUserName,
  UserContext,
} from '../../utils';

export interface TextMessageTopLevelProps {
  /** @see {@link LinkPreviewProps.onPreviewDataFetched} */
  onPreviewDataFetched?: ({
    message,
    previewData,
  }: {
    message: MessageType.Text;
    previewData: PreviewData;
  }) => void;
  /** Enables link (URL) preview */
  usePreviewData?: boolean;
}

export interface TextMessageProps extends TextMessageTopLevelProps {
  enableAnimation?: boolean;
  message: MessageType.DerivedText;
  messageWidth: number;
  showName: boolean;
}

export const TextMessage = ({
  enableAnimation,
  message,
  messageWidth,
  onPreviewDataFetched,
  showName,
  usePreviewData,
}: TextMessageProps) => {
  const theme = useTheme();
  const user = React.useContext(UserContext);
  const [previewData, setPreviewData] = React.useState(message.previewData);
  const [selectedImageIndex, setSelectedImageIndex] = React.useState<
    number | null
  >(null);
  const [loadedImages, setLoadedImages] = React.useState<Record<string, boolean>>({});
  const [failedImages, setFailedImages] = React.useState<Record<string, boolean>>({});
  const [fallbackUris, setFallbackUris] = React.useState<Record<string, string>>({});

  const {
    descriptionText,
    headerText,
    titleText,
    text,
    textContainer,
    imageContainer,
    imageThumbnail,
    plotImageThumbnail,
    imageContent,
    imagePreviewModal,
    imagePreviewCloseButton,
    imagePreviewContent,
  } = styles({
    message,
    theme,
    user,
  });

  // Extract imageUris from the message if available, or fallback to kusmusAction plot image
  let imageUris = (message as any).imageUris || (message as any).metadata?.imageUris || [];
  if ((!imageUris || imageUris.length === 0) && (message as any).metadata?.kusmusAction?.result?.plotImagePath) {
    imageUris = [(message as any).metadata.kusmusAction.result.plotImagePath];
  }
  const hasImages = imageUris && imageUris.length > 0;

  const handleEmailPress = (email: string) => {
    try {
      Linking.openURL(`mailto:${email}`);
    } catch {}
  };

  const handlePreviewDataFetched = (data: PreviewData) => {
    setPreviewData(data);
    onPreviewDataFetched?.({
      // It's okay to cast here since we know it is a text message
      // type-coverage:ignore-next-line
      message: excludeDerivedMessageProps(message) as MessageType.Text,
      previewData: data,
    });
  };

  const handleUrlPress = (url: string) => {
    const uri = url.toLowerCase().startsWith('http') ? url : `https://${url}`;

    Linking.openURL(uri);
  };

  const renderPreviewDescription = (description: string) => {
    return (
      <Text numberOfLines={3} style={descriptionText}>
        {description}
      </Text>
    );
  };

  const renderPreviewHeader = (header: string) => {
    return (
      <Text numberOfLines={1} style={headerText}>
        {header}
      </Text>
    );
  };

  const renderPreviewText = (previewText: string) => {
    return (
      <ParsedText
        accessibilityRole="link"
        parse={[
          {
            onPress: handleEmailPress,
            style: [text, {textDecorationLine: 'underline'}],
            type: 'email',
          },
          {
            onPress: handleUrlPress,
            pattern: REGEX_LINK,
            style: [text, {textDecorationLine: 'underline'}],
          },
        ]}
        style={text}>
        {previewText}
      </ParsedText>
    );
  };

  const renderPreviewTitle = (title: string) => {
    return (
      <Text numberOfLines={2} style={titleText}>
        {title}
      </Text>
    );
  };

  // Auto-collapse external media images (non-plots) that fail to load within 15 seconds
  React.useEffect(() => {
    if (!hasImages) return;
    const timer = setTimeout(() => {
      imageUris.forEach((rawUri: string) => {
        const isPlot = rawUri.includes('plot_') || rawUri.includes('/plots/') || rawUri.startsWith('data:image');
        // Do NOT collapse plot images on timeout
        if (!isPlot && !loadedImages[rawUri] && !failedImages[rawUri]) {
          console.warn(`[TextMessage] Non-plot image timed out: ${rawUri}`);
          setFailedImages(prev => ({...prev, [rawUri]: true}));
        }
      });
    }, 15000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasImages, imageUris.length]);

  // Render image thumbnails — hidden by default, visible only after onLoad fires
  const renderImages = () => {
    if (!hasImages) {
      return null;
    }

    const validUris = imageUris.filter((u: string) => !failedImages[u]);
    if (validUris.length === 0) {
      return null;
    }

    const kusmusResult = (message as any).metadata?.kusmusAction?.result;
    const base64Fallback = kusmusResult?.plotBase64 || (kusmusResult?.plotImagePath?.startsWith('data:') ? kusmusResult.plotImagePath : undefined);

    return (
      <View style={imageContainer}>
        {validUris.map((rawUri: string, index: number) => {
          // Check if uri has fallen back to base64
          const effectiveRawUri = fallbackUris[rawUri] || rawUri;
          const uri = effectiveRawUri.startsWith('/') ? `file://${effectiveRawUri}` : effectiveRawUri;
          const isPlot = uri.includes('plot_') || uri.includes('/media/') || uri.includes('/plots/') || uri.startsWith('data:image');
          const isLoaded = loadedImages[effectiveRawUri] || loadedImages[rawUri];

          return (
            <TouchableOpacity
              key={index}
              style={[
                isPlot ? plotImageThumbnail : imageThumbnail,
                {justifyContent: 'center', alignItems: 'center'},
              ]}
              onPress={() => isLoaded && setSelectedImageIndex(index)}
              disabled={!isLoaded}>
              {!isLoaded && (
                <ActivityIndicator
                  size="small"
                  color={theme.colors.primary}
                  style={{position: 'absolute', zIndex: 1}}
                />
              )}
              <Image
                source={{uri}}
                style={[imageContent, !isLoaded && {opacity: 0}]}
                resizeMode={isPlot ? 'contain' : 'cover'}
                onError={(err) => {
                  const {diagnosticLogger} = require('../../kusmus/services/DiagnosticLoggerService');
                  diagnosticLogger.logWarn('TextMessage', `Image load error for ${uri.slice(0, 60)}...`, err.nativeEvent);
                  if (base64Fallback && effectiveRawUri !== base64Fallback) {
                    diagnosticLogger.logInfo('TextMessage', 'Triggered Base64 in-memory fallback for plot image');
                    setFallbackUris(prev => ({...prev, [rawUri]: base64Fallback}));
                  } else {
                    diagnosticLogger.logBreak('TextMessage', `Plot image collapsed — both file URI and Base64 fallback failed. URI: ${uri.slice(0, 60)}`);
                    setFailedImages(prev => ({...prev, [rawUri]: true}));
                  }
                }}
                onLoad={() => {
                  console.log(`[TextMessage] Image loaded successfully: ${uri.slice(0, 50)}...`);
                  setLoadedImages(prev => ({...prev, [rawUri]: true, [effectiveRawUri]: true}));
                }}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  // Render image preview modal
  const renderImagePreview = () => {
    if (selectedImageIndex === null) {
      return null;
    }

    const rawUri = imageUris[selectedImageIndex] || '';
    const uri = rawUri.startsWith('/') ? `file://${rawUri}` : rawUri;

    return (
      <Modal
        visible={selectedImageIndex !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedImageIndex(null)}>
        <View style={imagePreviewModal}>
          <IconButton
            icon="close"
            size={24}
            iconColor="white"
            style={imagePreviewCloseButton}
            onPress={() => setSelectedImageIndex(null)}
          />
          <Image
            source={{uri}}
            style={imagePreviewContent}
            resizeMode="contain"
          />
        </View>
      </Modal>
    );
  };

    const renderDocumentAttachments = () => {
      const documentUris = message.metadata?.documentUris || (message as any).documentUris;
      if (!documentUris || documentUris.length === 0) return null;
    return (
      <View style={{flexDirection: 'row', flexWrap: 'wrap', marginTop: 8}}>
        {documentUris.map((doc: any, idx: number) => (
          <View
            key={idx}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              borderColor: 'rgba(255, 255, 255, 0.15)',
              borderWidth: 1,
              borderRadius: 6,
              paddingVertical: 4,
              paddingHorizontal: 8,
              marginRight: 6,
              marginBottom: 6,
            }}>
            <Text style={{fontSize: 12, marginRight: 4}}>📄</Text>
            <Text style={{fontSize: 11, color: theme.colors.onSurfaceVariant, fontFamily: 'Inter-Medium'}} numberOfLines={1}>
              {doc.name}
            </Text>
          </View>
        ))}
      </View>
    );
  };

  return (
    <>
      {usePreviewData &&
      !!onPreviewDataFetched &&
      REGEX_LINK.test(message.text.toLowerCase()) ? (
        <LinkPreview
          containerStyle={{
            width: previewData?.image ? messageWidth : undefined,
          }}
          enableAnimation={enableAnimation}
          header={showName ? getUserName(message.author) : undefined}
          onPreviewDataFetched={handlePreviewDataFetched}
          previewData={previewData}
          renderDescription={renderPreviewDescription}
          renderHeader={renderPreviewHeader}
          renderText={renderPreviewText}
          renderTitle={renderPreviewTitle}
          text={message.text}
          textContainerStyle={textContainer}
          touchableWithoutFeedbackProps={{
            accessibilityRole: undefined,
            accessible: false,
            disabled: true,
          }}
        />
      ) : (
        <View style={textContainer}>
          {
            // Tested inside the link preview
            /* istanbul ignore next */ showName
              ? renderPreviewHeader(getUserName(message.author))
              : null
          }

          {(() => {
            const fullText = message.text.trim();
            const consoleIndex = fullText.indexOf('\n\n**Console Output:**');
            const errorIndex = fullText.indexOf('\n\n**Execution Error:**');
            
            // Find the split point (if any)
            let splitIndex = -1;
            if (consoleIndex !== -1) {
              splitIndex = consoleIndex;
            } else if (errorIndex !== -1) {
              splitIndex = errorIndex;
            }
            
            const reasoning = message.metadata?.completionResult?.reasoning_content ||
                              message.metadata?.partialCompletionResult?.reasoning_content;

            if (splitIndex !== -1) {
              const mainText = fullText.substring(0, splitIndex).trim();
              const consoleText = fullText.substring(splitIndex).trim();
              return (
                <>
                  {mainText ? (
                    <MarkdownView
                      markdownText={mainText}
                      maxMessageWidth={messageWidth}
                      selectable={false}
                      reasoningContent={reasoning}
                    />
                  ) : null}
                  
                  {renderImages()}
                  {renderDocumentAttachments()}
                  
                  <MarkdownView
                    markdownText={consoleText}
                    maxMessageWidth={messageWidth}
                    selectable={false}
                  />
                </>
              );
            }
            
            return (
              <>
                <MarkdownView
                  markdownText={fullText}
                  maxMessageWidth={messageWidth}
                  selectable={false}
                  reasoningContent={reasoning}
                />
                {renderImages()}
                {renderDocumentAttachments()}
              </>
            );
          })()}

          {/* KUSMUS V1.0: High-fidelity Skill Execution Feedback */}
          {message.metadata?.kusmusAction && (
            <SkillExecutionCard
              skillName={message.metadata.kusmusAction.skillName}
              params={message.metadata.kusmusAction.params}
              result={message.metadata.kusmusAction.result}
            />
          )}

          {/*Platform.OS === 'ios' ? (
            <TextInput
              multiline
              editable={false}
              style={[
                text,
                {
                  lineHeight: undefined,
                },
              ]}>
              {message.text.trim()}
            </TextInput>
          ) : (
            <Text selectable={true} style={text}>
              {message.text}
            </Text>
          )*/}
        </View>
      )}

      {/* Image preview modal */}
      {renderImagePreview()}
    </>
  );
};
