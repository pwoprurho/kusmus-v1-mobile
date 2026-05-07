import type {ReactNode} from 'react';
import React, {useContext} from 'react';
import {View, TouchableOpacity, Animated} from 'react-native';

import {Text} from 'react-native-paper';
import Clipboard from '@react-native-clipboard/clipboard';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';

import {useTheme} from '../../hooks';

import {styles} from './styles';
import {PlayButton} from '../TextMessage/PlayButton';

import {UserContext, L10nContext} from '../../utils';
import {assistant} from '../../utils/chat';
import {MessageType} from '../../utils/types';
import {t} from '../../locales';

const hapticOptions = {
  enableVibrateFallback: true,
  ignoreAndroidSystemSettings: false,
};

export const Bubble = ({
  child,
  message,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  nextMessageInGroup,
  scale = new Animated.Value(1),
}: {
  child: ReactNode;
  message: MessageType.Any;
  nextMessageInGroup: boolean;
  scale?: Animated.Value;
}) => {
  const theme = useTheme();
  const user = useContext(UserContext);
  const l10n = useContext(L10nContext);
  const currentUserIsAuthor = user?.id === message.author.id;
  const {copyable, timings} = message.metadata || {};

  // Build timing string from whichever parts are available
  const timingParts: string[] = [];
  if (timings?.predicted_per_token_ms != null) {
    timingParts.push(
      t(l10n.components.bubble.msPerToken, {
        value: timings.predicted_per_token_ms.toFixed(),
      }),
    );
  }
  if (timings?.predicted_per_second != null) {
    timingParts.push(
      t(l10n.components.bubble.tokensPerSec, {
        value: timings.predicted_per_second.toFixed(2),
      }),
    );
  }
  if (timings?.time_to_first_token_ms != null) {
    timingParts.push(
      t(l10n.components.bubble.ttft, {
        value: timings.time_to_first_token_ms,
      }),
    );
  }
  const fullTimingsString = timingParts.join(', ');

  const {contentContainer, dateHeaderContainer, dateHeader, iconContainer} =
    styles({
      currentUserIsAuthor,
      message,
      roundBorder: true,
      theme,
    });

  const copyToClipboard = () => {
    if (message.type === 'text') {
      ReactNativeHapticFeedback.trigger('impactLight', hapticOptions);
      Clipboard.setString(message.text.trim());
    }
  };

  const isAssistantText =
    message.author?.id === assistant.id && message.type === 'text';
  const showFooter = timings || isAssistantText;

  return (
    <Animated.View
      testID={currentUserIsAuthor ? 'user-message' : 'ai-message'}
      style={[
        contentContainer,
        {
          transform: [{scale}],
        },
      ]}>
      {child}
      {showFooter && (
        <View style={dateHeaderContainer} testID="message-timing">
          {isAssistantText && <PlayButton message={message} />}
          {message.metadata?.kusmusAction && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: message.metadata.kusmusAction.result?.success
                  ? 'rgba(57, 255, 20, 0.08)'
                  : 'rgba(255, 23, 68, 0.08)',
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 6,
                marginRight: 10,
                borderWidth: 1,
                borderColor: message.metadata.kusmusAction.result?.success
                  ? 'rgba(57, 255, 20, 0.3)'
                  : 'rgba(255, 23, 68, 0.3)',
              }}>
              <Icon
                name={
                  message.metadata.kusmusAction.result?.success
                    ? 'check-decagram'
                    : 'alert-decagram'
                }
                size={12}
                color={
                  message.metadata.kusmusAction.result?.success
                    ? '#39FF14'
                    : '#FF1744'
                }
                style={{marginRight: 4}}
              />
              <Text
                style={{
                  fontSize: 9,
                  color: message.metadata.kusmusAction.result?.success
                    ? '#39FF14'
                    : '#FF1744',
                  fontFamily: 'Inter-ExtraBold',
                  letterSpacing: 1,
                }}>
                {`${message.metadata.kusmusAction.skillName?.replace(/_/g, ' ').toUpperCase()}`}
              </Text>
            </View>
          )}
          {timings && copyable && (
            <TouchableOpacity onPress={copyToClipboard}>
              <Icon name="content-copy" style={iconContainer} />
            </TouchableOpacity>
          )}
          {timings && fullTimingsString ? (
            <Text style={dateHeader}>{fullTimingsString}</Text>
          ) : null}
        </View>
      )}
    </Animated.View>
  );
};
