import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Platform,
  StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import * as RNFS from '@dr.pogodin/react-native-fs';
import Share from 'react-native-share';
import {MessageType, Theme} from '../utils/types';

interface VisualizationMessageProps {
  message: MessageType.Text;
  width: number;
  theme: Theme;
}

export const VisualizationMessage = ({
  message,
  width,
  theme,
}: VisualizationMessageProps) => {
  const styles = createStyles(theme);
  const isViz = message.metadata?.isVisualization;
  const visualData = message.metadata?.visualData;
  const visualType = message.metadata?.visualType;

  const handleShare = async () => {
    if (!visualData || !visualType) return;
    try {
      const ext = visualType.split('/')[1] || 'png';
      const path = `${RNFS.CachesDirectoryPath}/visualization_${Date.now()}.${ext}`;
      await RNFS.writeFile(path, visualData, 'base64');
      await Share.open({
        url: `file://${path}`,
        type: visualType,
      });
    } catch (e) {
      console.error('Failed to share visualization:', e);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Icon
          name="cog-outline"
          size={14}
          color={theme.colors.onSurface}
          style={styles.headerIcon}
        />
        <Text style={styles.headerText}>
          TOOL OUTPUT • {message.metadata?.toolName || 'SYSTEM'}
        </Text>
      </View>
      {isViz && visualData ? (
        <View style={[styles.vizContainer, {width: width - 24}]}>
          <Image
            source={{uri: `data:${visualType};base64,${visualData}`}}
            style={styles.image}
          />
          <TouchableOpacity style={styles.downloadButton} onPress={handleShare}>
            <Icon name="download" size={16} color="#FFF" />
          </TouchableOpacity>
        </View>
      ) : (
        <Text style={styles.jsonText} numberOfLines={6} ellipsizeMode="tail">
          {message.text.replace(/```json\n?|\n?```/g, '').trim()}
        </Text>
      )}
    </View>
  );
};

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      padding: 4,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 6,
      opacity: 0.6,
    },
    headerIcon: {
      marginRight: 6,
    },
    headerText: {
      fontSize: 11,
      fontWeight: 'bold',
      color: theme.colors.onSurface,
      letterSpacing: 0.5,
      textTransform: 'uppercase',
    },
    jsonText: {
      fontSize: 12,
      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
      color: theme.colors.onSurface,
      opacity: 0.75,
    },
    vizContainer: {
      marginTop: 8,
      marginBottom: 8,
      borderRadius: 8,
      overflow: 'hidden',
      backgroundColor: '#ffffff',
    },
    image: {
      width: '100%',
      height: 200,
      resizeMode: 'contain',
    },
    downloadButton: {
      position: 'absolute',
      bottom: 8,
      right: 8,
      backgroundColor: 'rgba(0,0,0,0.6)',
      padding: 6,
      borderRadius: 16,
    },
  });