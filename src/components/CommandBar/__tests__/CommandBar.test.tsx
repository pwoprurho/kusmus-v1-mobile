import React from 'react';
import {render, fireEvent} from '@testing-library/react-native';
import {CommandBar} from '../CommandBar';

jest.mock('../../../hooks', () => ({
  useTheme: () => ({
    colors: {
      text: '#fff',
      primary: '#0072ff',
      elevation: {
        level2: '#222',
      },
    },
  }),
}));

describe('CommandBar', () => {
  it('renders all prompt suggestions', () => {
    const {getByText} = render(<CommandBar onSelectSuggestion={jest.fn()} />);
    expect(getByText('Analyze my system health')).toBeTruthy();
    expect(getByText('How do offline RAG databases work?')).toBeTruthy();
    expect(getByText('Explain sovereign local models')).toBeTruthy();
    expect(getByText('Run Python compatibility test')).toBeTruthy();
    expect(getByText('What is the federated hive swarm?')).toBeTruthy();
  });

  it('triggers onSelectSuggestion callback with the correct text', () => {
    const onSelectSuggestion = jest.fn();
    const {getByText} = render(<CommandBar onSelectSuggestion={onSelectSuggestion} />);
    
    fireEvent.press(getByText('Analyze my system health'));
    expect(onSelectSuggestion).toHaveBeenCalledWith('Analyze my system health');

    fireEvent.press(getByText('Explain sovereign local models'));
    expect(onSelectSuggestion).toHaveBeenCalledWith('Explain sovereign local models');
  });
});
