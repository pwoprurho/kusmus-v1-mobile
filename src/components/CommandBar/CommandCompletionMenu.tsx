import React from 'react';
import {StyleSheet, View, Text, TouchableOpacity, FlatList} from 'react-native';
import {useTheme} from '../../hooks';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

interface CommandOption {
  command: string;
  description: string;
  icon: string;
}

interface CommandCompletionMenuProps {
  inputText: string;
  onSelectCommand: (command: string) => void;
}

const COMMANDS: CommandOption[] = [
  {
    command: '/rag',
    description: 'Query local RAG documents',
    icon: 'file-document-multiple',
  },
  {
    command: '/python',
    description: 'Execute offline Python scripts',
    icon: 'language-python',
  },
  {
    command: '/ocr',
    description: 'Start native camera OCR capture',
    icon: 'camera-filter',
  },
  {
    command: '/help',
    description: 'List active agent capabilities',
    icon: 'help-circle',
  },
];

export const CommandCompletionMenu: React.FC<CommandCompletionMenuProps> = ({
  inputText,
  onSelectCommand,
}) => {
  const theme = useTheme();

  // Show only if inputText starts with /
  if (!inputText.startsWith('/')) {
    return null;
  }

  // Filter commands by the query part
  const query = inputText.split(' ')[0].toLowerCase();
  const filtered = COMMANDS.filter(cmd => cmd.command.startsWith(query));

  if (filtered.length === 0) {
    return null;
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.elevation.level3,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      <FlatList
        data={filtered}
        keyExtractor={item => item.command}
        keyboardShouldPersistTaps="always"
        renderItem={({item}) => (
          <TouchableOpacity
            style={styles.item}
            onPress={() => onSelectCommand(item.command)}
            activeOpacity={0.7}
          >
            <Icon name={item.icon} size={18} color={theme.colors.primary} />
            <View style={styles.textContainer}>
              <Text style={[styles.commandText, {color: theme.colors.text}]}>
                {item.command}
              </Text>
              <Text
                style={[styles.descriptionText, {color: theme.colors.onSurfaceVariant}]}
              >
                {item.description}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    maxHeight: 200,
    borderWidth: 1,
    borderRadius: 12,
    marginHorizontal: 12,
    marginBottom: 8,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    gap: 12,
  },
  textContainer: {
    flex: 1,
  },
  commandText: {
    fontSize: 14,
    fontWeight: '600',
  },
  descriptionText: {
    fontSize: 11,
    marginTop: 2,
  },
});
