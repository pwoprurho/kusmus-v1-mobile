import React from 'react';
import {render} from '../../../../jest/test-utils';
import {L10nContext} from '../../../utils';
import {l10n} from '../../../locales';

import {SearchProviderKeySheet} from '../SearchProviderKeySheet';
import {searchProviderStore} from '../../../store';

// Render the Sheet body inline so the key TextInput is reachable.
jest.mock('../../Sheet/Sheet', () => {
  const {View} = require('react-native');
  const MockSheet = ({children, isVisible, title}: any) => {
    if (!isVisible) {
      return null;
    }
    return (
      <View testID="sheet">
        <View testID="sheet-title">{title}</View>
        {children}
      </View>
    );
  };
  MockSheet.ScrollView = ({children}: any) => <View>{children}</View>;
  MockSheet.Actions = ({children}: any) => <View>{children}</View>;
  return {Sheet: MockSheet};
});

jest.mock('../../../store', () => ({
  searchProviderStore: {
    getKey: jest.fn(),
    hasKey: jest.fn().mockReturnValue(false),
    setKey: jest.fn().mockResolvedValue(true),
    clearKey: jest.fn().mockResolvedValue(true),
  },
}));

const renderSheet = (providerId: 'duckduckgo' | 'reddit') =>
  render(
    <L10nContext.Provider value={l10n.en}>
      <SearchProviderKeySheet
        isVisible
        providerId={providerId}
        providerLabel={providerId}
        onDismiss={jest.fn()}
      />
    </L10nContext.Provider>,
  );

describe('SearchProviderKeySheet', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders the sheet for a keyless provider without errors', () => {
    const {getByTestId} = renderSheet('duckduckgo');
    expect(getByTestId('sheet')).toBeTruthy();
  });

  it('switches between keyless providers without errors', () => {
    const {getByTestId, rerender} = renderSheet('duckduckgo');
    expect(getByTestId('sheet')).toBeTruthy();

    rerender(
      <L10nContext.Provider value={l10n.en}>
        <SearchProviderKeySheet
          isVisible
          providerId="reddit"
          providerLabel="Reddit"
          onDismiss={jest.fn()}
        />
      </L10nContext.Provider>,
    );

    expect(getByTestId('sheet')).toBeTruthy();
  });
});
