import React, {useRef, useEffect} from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import {observer} from 'mobx-react';
import {BottomSheetModalMethods} from '@gorhom/bottom-sheet/lib/typescript/types';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {Sheet} from '../Sheet';
import {useTheme} from '../../hooks';
import {audiobookService} from '../../kusmus/services/AudiobookService';

export const AudiobookBottomSheet = observer(() => {
  const theme = useTheme();
  const bottomSheetRef = useRef<BottomSheetModalMethods>(null);
  
  const isVisible = audiobookService.state !== 'idle';
  
  useEffect(() => {
    if (isVisible) {
      bottomSheetRef.current?.present();
    } else {
      bottomSheetRef.current?.close();
    }
  }, [isVisible]);

  const onDismiss = () => {
    audiobookService.pause();
    // Setting state to idle closes it
    audiobookService.state = 'idle';
  };

  return (
    <Sheet
      ref={bottomSheetRef}
      title="Audiobook Player"
      isVisible={isVisible}
      onClose={onDismiss}
    >
      <Sheet.View style={styles.contentContainer}>
        <Text style={[styles.title, {color: theme.colors.text}]}>
          {audiobookService.documentTitle || 'Unknown Document'}
        </Text>
        
        <Text style={[styles.progress, {color: theme.colors.textSecondary}]}>
          Chunk {audiobookService.currentChunkIndex + 1} of {Math.max(1, audiobookService.chunks.length)}
        </Text>

        <View style={styles.controls}>
          <TouchableOpacity onPress={() => audiobookService.previous()} style={styles.btn}>
            <Icon name="skip-previous" size={40} color={theme.colors.primary} />
          </TouchableOpacity>
          
          {audiobookService.state === 'playing' ? (
            <TouchableOpacity onPress={() => audiobookService.pause()} style={styles.btn}>
              <Icon name="pause-circle" size={60} color={theme.colors.primary} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => audiobookService.play()} style={styles.btn}>
              <Icon name="play-circle" size={60} color={theme.colors.primary} />
            </TouchableOpacity>
          )}

          <TouchableOpacity onPress={() => audiobookService.next()} style={styles.btn}>
            <Icon name="skip-next" size={40} color={theme.colors.primary} />
          </TouchableOpacity>
        </View>
      </Sheet.View>
    </Sheet>
  );
});

const styles = StyleSheet.create({
  contentContainer: {
    padding: 20,
    alignItems: 'center',
    paddingBottom: 40,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  progress: {
    fontSize: 14,
    marginBottom: 24,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  btn: {
    padding: 10,
  }
});
