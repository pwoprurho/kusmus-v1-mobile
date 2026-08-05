import React, {useContext} from 'react';
import {View} from 'react-native';
import {observer} from 'mobx-react';
import {Text} from 'react-native-paper';

import {styles} from './styles';
import {chatSessionStore, modelStore} from '../../store';
import {L10nContext} from '../../utils';

export const ChatHeaderTitle: React.FC = observer(() => {
  const l10n = useContext(L10nContext);
  const activeSessionId = chatSessionStore.activeSessionId;
  const activeSession = chatSessionStore.sessions.find(
    session => session.id === activeSessionId,
  );
  const activeModel = modelStore.activeModel;

  // KUSMUS V1.0: Active tier & fallback badge
  const {brainHubStore} = require('../../kusmus/store/BrainHubStore');
  const isFallback = brainHubStore.activeEliteRole && 
                     activeModel?.id === 'bartowski/gemma-3-1b-it-GGUF/gemma-3-1b-it-Q4_K_M.gguf';

  let subtitleText = activeModel?.name || '';
  if (isFallback) {
    subtitleText = `${brainHubStore.activeEliteRole.charAt(0).toUpperCase() + brainHubStore.activeEliteRole.slice(1)} (Mounted on Butler)`;
  } else if (activeModel?.kusmusMeta?.tier) {
    subtitleText = `${activeModel.name} [${activeModel.kusmusMeta.tier}]`;
  }

  return (
    <View style={styles.container}>
      <Text numberOfLines={1} variant="titleSmall">
        {activeSession?.title || l10n.components.chatHeaderTitle.defaultTitle}
      </Text>
      {subtitleText !== '' && (
        <Text numberOfLines={1} variant="bodySmall" style={{color: isFallback ? '#ffc107' : undefined}}>
          {subtitleText}
        </Text>
      )}
    </View>
  );
});
