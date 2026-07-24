import * as React from 'react';
import {Image, Text, View, TouchableOpacity} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {audiobookService} from '../../kusmus/services/AudiobookService';
import {useTheme} from '../../hooks';

import {styles} from './styles';

import {MessageType} from '../../utils/types';
import {formatBytes, L10nContext, UserContext} from '../../utils';

export interface FileMessageProps {
  message: MessageType.DerivedFile;
}

export const FileMessage = ({message}: FileMessageProps) => {
  const l10n = React.useContext(L10nContext);
  const user = React.useContext(UserContext);
  const theme = useTheme();
  const {container, icon, iconContainer, name, size, textContainer} = styles({
    message,
    theme,
    user,
  });

  return (
    <View
      accessibilityLabel={
        l10n.components.fileMessage.fileButtonAccessibilityLabel
      }
      style={container}>
      <View style={iconContainer}>
        {theme.icons?.documentIcon?.() ?? (
          <Image
            source={require('../../assets/icon-document.png')}
            style={icon}
          />
        )}
      </View>
      <View style={textContainer}>
        <Text style={name}>{message.name}</Text>
        <Text style={size}>{formatBytes(message.size)}</Text>
      </View>
      <TouchableOpacity 
        style={{ marginLeft: 'auto', padding: 8 }}
        onPress={() => {
          // Trigger audiobook service for this document
          // For now, if we don't have raw text in message, we just read the name
          // Realistically, the RAG service should provide the extracted text.
          const textToRead = (message as any).text || `Reading document: ${message.name}. No text available.`;
          audiobookService.loadDocument(message.name, textToRead);
          audiobookService.play();
        }}
      >
        <Icon name="play-circle" size={28} color={theme.colors.primary} />
      </TouchableOpacity>
    </View>
  );
};
