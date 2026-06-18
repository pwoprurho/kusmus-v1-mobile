import React from 'react';
import {StyleSheet, View, Text, TouchableOpacity, ScrollView} from 'react-native';
import {useTheme} from '../../hooks';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

interface CommandBarProps {
  onCameraOCR: () => void;
  onShareScreen: () => void;
  onExecTool: () => void;
  onManageVault?: () => void;
  onVoicePrompt?: () => void;
  textColor?: string;
}

export const CommandBar: React.FC<CommandBarProps> = ({
  onCameraOCR,
  onShareScreen,
  onExecTool,
  onManageVault,
  onVoicePrompt,
  textColor,
}) => {
  const theme = useTheme();
  const activeTextColor = textColor || theme.colors.text;

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.colors.elevation.level2 }]}
          onPress={onCameraOCR}
          activeOpacity={0.7}
        >
          <Icon name="camera-filter" size={16} color={theme.colors.primary} />
          <Text style={[styles.buttonText, { color: activeTextColor }]}>Camera OCR</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.colors.elevation.level2 }]}
          onPress={onShareScreen}
          activeOpacity={0.7}
        >
          <Icon name="monitor-screenshot" size={16} color={theme.colors.primary} />
          <Text style={[styles.buttonText, { color: activeTextColor }]}>Share Screen</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.colors.elevation.level2 }]}
          onPress={onExecTool}
          activeOpacity={0.7}
        >
          <Icon name="play-circle" size={16} color={theme.colors.primary} />
          <Text style={[styles.buttonText, { color: activeTextColor }]}>Exec Tool</Text>
        </TouchableOpacity>

        {onManageVault && (
          <TouchableOpacity
            style={[styles.button, { backgroundColor: theme.colors.elevation.level2 }]}
            onPress={onManageVault}
            activeOpacity={0.7}
          >
            <Icon name="safe-square-outline" size={16} color={theme.colors.primary} />
            <Text style={[styles.buttonText, { color: activeTextColor }]}>Vault</Text>
          </TouchableOpacity>
        )}

        {onVoicePrompt && (
          <TouchableOpacity
            style={[styles.button, { backgroundColor: theme.colors.elevation.level2 }]}
            onPress={onVoicePrompt}
            activeOpacity={0.7}
          >
            <Icon name="microphone" size={16} color={theme.colors.primary} />
            <Text style={[styles.buttonText, { color: activeTextColor }]}>Voice</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  buttonText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
