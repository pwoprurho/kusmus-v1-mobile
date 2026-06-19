import React from 'react';
import {StyleSheet, View, Text, TouchableOpacity, ScrollView} from 'react-native';
import {useTheme} from '../../hooks';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

interface CommandBarProps {
  onSelectSuggestion: (suggestion: string) => void;
  textColor?: string;
}

const SUGGESTIONS = [
  { text: 'Analyze my system health', icon: 'heart-pulse' },
  { text: 'How do offline RAG databases work?', icon: 'book-open-page-variant' },
  { text: 'Explain sovereign local models', icon: 'shield-key' },
  { text: 'Run Python compatibility test', icon: 'language-python' },
  { text: 'What is the federated hive swarm?', icon: 'bee' },
];

export const CommandBar: React.FC<CommandBarProps> = ({
  onSelectSuggestion,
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
        {SUGGESTIONS.map((suggestion, index) => (
          <TouchableOpacity
            key={index}
            style={[styles.button, { backgroundColor: theme.colors.elevation.level2 }]}
            onPress={() => onSelectSuggestion(suggestion.text)}
            activeOpacity={0.7}
          >
            <Icon name={suggestion.icon} size={14} color={theme.colors.primary} />
            <Text style={[styles.buttonText, { color: activeTextColor }]}>{suggestion.text}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 8,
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
