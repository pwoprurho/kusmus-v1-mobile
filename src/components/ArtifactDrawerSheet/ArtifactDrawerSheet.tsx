import React, {useContext} from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Share,
  Linking,
} from 'react-native';
import {observer} from 'mobx-react';
import {Text, IconButton} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {chatSessionStore} from '../../store';
import {useTheme} from '../../hooks';
import {L10nContext} from '../../utils';
import {ONYX, VOLT, TEXT, GLASS, RADIUS, SPACING} from '../../kusmus/theme/colors';

interface Artifact {
  id: string;
  name: string;
  uri: string;
  type: 'image' | 'document';
}

interface ArtifactDrawerSheetProps {
  isVisible: boolean;
  onClose: () => void;
}

export const ArtifactDrawerSheet: React.FC<ArtifactDrawerSheetProps> = observer(
  ({isVisible, onClose}) => {
    const theme = useTheme();
    const l10n = useContext(L10nContext);

    if (!isVisible) return null;

    // Extract artifacts from active chat session messages
    const getSessionArtifacts = (): Artifact[] => {
      const artifacts: Artifact[] = [];
      const messages = chatSessionStore.currentSessionMessages;

      messages.forEach(msg => {
        // 1. Check for plot images from Python execution
        const action = msg.metadata?.kusmusAction;
        if (action?.result?.plotImagePath) {
          const rawUri = action.result.plotImagePath;
          const uri = rawUri.startsWith('file://') ? rawUri : `file://${rawUri}`;
          const name = rawUri.substring(rawUri.lastIndexOf('/') + 1) || 'plot.png';
          // Avoid duplicates
          if (!artifacts.some(a => a.uri === uri)) {
            artifacts.push({
              id: `${msg.id}-plot`,
              name,
              uri,
              type: 'image',
            });
          }
        }

        // 2. Check for document attachments
        const docUris = msg.metadata?.documentUris;
        if (docUris && Array.isArray(docUris)) {
          docUris.forEach((doc: any, idx: number) => {
            const uri = doc.uri;
            if (!artifacts.some(a => a.uri === uri)) {
              artifacts.push({
                id: `${msg.id}-doc-${idx}`,
                name: doc.name || 'document.txt',
                uri,
                type: 'document',
              });
            }
          });
        }
      });

      return artifacts;
    };

    const artifacts = getSessionArtifacts();

    const handleShare = async (item: Artifact) => {
      try {
        await Share.share({
          url: item.uri,
          title: item.name,
        });
      } catch (err) {
        console.warn('[ArtifactDrawerSheet] Failed to share file:', err);
      }
    };

    const handleOpen = async (item: Artifact) => {
      try {
        const supported = await Linking.canOpenURL(item.uri);
        if (supported) {
          await Linking.openURL(item.uri);
        } else {
          // Fallback alert
          const {Alert} = require('react-native');
          Alert.alert("Cannot Open", `The device does not know how to view: ${item.name}`);
        }
      } catch (err) {
        console.warn('[ArtifactDrawerSheet] Failed to open file:', err);
      }
    };

    const renderItem = ({item}: {item: Artifact}) => (
      <View style={styles.itemRow}>
        <View style={styles.iconWrapper}>
          <Icon
            name={item.type === 'image' ? 'chart-box-outline' : 'file-document-outline'}
            size={24}
            color={VOLT.primary}
          />
        </View>
        <View style={styles.metaWrapper}>
          <Text style={styles.fileName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.fileType}>
            {item.type === 'image' ? 'Generated Plot' : 'Document Asset'}
          </Text>
        </View>
        <View style={styles.actionWrapper}>
          <IconButton
            icon="open-in-new"
            size={20}
            iconColor={TEXT.secondary}
            onPress={() => handleOpen(item)}
          />
          <IconButton
            icon="share-variant-outline"
            size={20}
            iconColor={TEXT.secondary}
            onPress={() => handleShare(item)}
          />
        </View>
      </View>
    );

    return (
      <View style={styles.backdrop}>
        <TouchableOpacity style={styles.dismissOverlay} onPress={onClose} activeOpacity={1} />
        <View style={styles.drawerContainer}>
          <View style={styles.dragHandle} />
          
          <View style={styles.header}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 6}}>
              <Icon name="folder-multiple-outline" size={20} color={VOLT.primary} />
              <Text style={styles.headerTitle}>SESSION ARTIFACTS</Text>
            </View>
            <IconButton icon="close" size={20} iconColor={TEXT.tertiary} onPress={onClose} />
          </View>

          {artifacts.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Icon name="folder-open-outline" size={48} color={TEXT.tertiary} style={{opacity: 0.5}} />
              <Text style={styles.emptyText}>
                No files have been generated in this session. Ask an agent to plot a chart or run Python code to create files!
              </Text>
            </View>
          ) : (
            <FlatList
              data={artifacts}
              keyExtractor={item => item.id}
              renderItem={renderItem}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
    zIndex: 9999,
  },
  dismissOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  drawerContainer: {
    backgroundColor: ONYX.black,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
    maxHeight: '60%',
    minHeight: '35%',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  dragHandle: {
    width: 36,
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  headerTitle: {
    fontSize: 14,
    fontFamily: 'Inter-ExtraBold',
    color: VOLT.primary,
    letterSpacing: 2,
  },
  listContent: {
    paddingVertical: SPACING.md,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(0, 136, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  metaWrapper: {
    flex: 1,
  },
  fileName: {
    fontSize: 13,
    fontFamily: 'Inter-SemiBold',
    color: TEXT.primary,
  },
  fileType: {
    fontSize: 11,
    fontFamily: 'Inter-Medium',
    color: TEXT.tertiary,
    marginTop: 1,
  },
  actionWrapper: {
    flexDirection: 'row',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xxl,
    paddingHorizontal: SPACING.xl,
    gap: 12,
  },
  emptyText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: TEXT.tertiary,
    textAlign: 'center',
    lineHeight: 18,
  },
});
