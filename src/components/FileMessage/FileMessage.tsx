import * as React from 'react';
import {Image, Text, View, TouchableOpacity} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {audiobookService} from '../../kusmus/services/AudiobookService';
import {useTheme} from '../../hooks';
import {styles} from './styles';

import {MessageType} from '../../utils/types';
import {formatBytes, L10nContext, UserContext} from '../../utils';
import {CircularActivityIndicator} from '../CircularActivityIndicator';

export interface FileMessageProps {
  message: MessageType.DerivedFile;
}

export const FileMessage = ({message}: FileMessageProps) => {
  const l10n = React.useContext(L10nContext);
  const user = React.useContext(UserContext);
  const theme = useTheme();
  const [isLoadingText, setIsLoadingText] = React.useState(false);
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
        disabled={isLoadingText}
        onPress={async () => {
          setIsLoadingText(true);
          try {
            const { ragService } = require('../../kusmus/services/RagService');
            const { chatSessionStore } = require('../../store/ChatSessionStore');
            
            const sessionId = chatSessionStore.activeSessionId;
            let textToRead = (message as any).text;
            
            if (!textToRead && sessionId) {
              textToRead = await ragService.getDocumentText(sessionId, message.name);
            }
            
            if (!textToRead) {
              textToRead = `Reading document: ${message.name}. No text available.`;
            }
            
            audiobookService.loadDocument(message.name, textToRead);
            audiobookService.play();
          } finally {
            setIsLoadingText(false);
          }
        }}
      >
        {isLoadingText ? (
          <CircularActivityIndicator size={28} color={theme.colors.primary} />
        ) : (
          <Icon name="play-circle" size={28} color={theme.colors.primary} />
        )}
      </TouchableOpacity>
    </View>
  );
};
