import * as React from 'react';
import {Image, ImageBackground, Text, View} from 'react-native';

import {useTheme} from '../../hooks';

import styles from './styles';

import {MessageType, Size} from '../../utils/types';
import {formatBytes, UserContext} from '../../utils';

export interface ImageMessageProps {
  message: MessageType.DerivedImage;
  /** Maximum message width */
  messageWidth: number;
}

/** Image message component. Supports different
 * aspect ratios, renders blurred image as a background which is visible
 * if the image is narrow, renders image in form of a file if aspect
 * ratio is very small or very big. */
export const ImageMessage = ({message, messageWidth}: ImageMessageProps) => {
  const theme = useTheme();
  const user = React.useContext(UserContext);
  const defaultHeight = message.height ?? 0;
  const defaultWidth = message.width ?? 0;
  const [hasLoadError, setHasLoadError] = React.useState(false);
  const [size, setSize] = React.useState<Size>({
    height: defaultHeight,
    width: defaultWidth,
  });
  const aspectRatio = size.width / (size.height || 1);
  const isMinimized = hasLoadError || aspectRatio < 0.1 || aspectRatio > 10;
  const {
    horizontalImage,
    minimizedImage,
    minimizedImageContainer,
    nameText,
    sizeText,
    textContainer,
    verticalImage,
  } = styles({
    aspectRatio,
    message,
    messageWidth,
    theme,
    user,
  });

  React.useEffect(() => {
    setHasLoadError(false);
    if (defaultHeight <= 0 || defaultWidth <= 0) {
      Image.getSize(
        message.uri,
        (width, height) => setSize({height, width}),
        () => {
          setHasLoadError(true);
          setSize({height: 240, width: 320});
        },
      );
    }
  }, [defaultHeight, defaultWidth, message.uri]);

  const renderImage = () => {
    return (
      <Image
        accessibilityRole="image"
        testID="message-image"
        resizeMode={isMinimized ? 'cover' : 'contain'}
        source={{uri: message.uri}}
        style={
          isMinimized
            ? minimizedImage
            : aspectRatio < 1
              ? verticalImage
              : horizontalImage
        }
      />
    );
  };

  return isMinimized ? (
    <View style={minimizedImageContainer}>
      {renderImage()}
      <View style={textContainer}>
        <Text style={nameText}>{message.name}</Text>
        <Text style={sizeText}>{formatBytes(message.size)}</Text>
      </View>
    </View>
  ) : (
    <ImageBackground blurRadius={26} source={{uri: message.uri}} style={{}}>
      {renderImage()}
    </ImageBackground>
  );
};
