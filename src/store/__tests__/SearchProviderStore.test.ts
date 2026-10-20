import * as Keychain from 'react-native-keychain';
import {makePersistable} from 'mobx-persist-store';

import {SearchProviderStore, SEARCH_PROVIDERS} from '../SearchProviderStore';
import * as budget from '../../services/search/searchBudget';

// `mobx-persist-store` is globally mocked (jest.config.js moduleNameMapper →
// __mocks__/external/mobx-persist-store.js); `makePersistable` is a jest.fn.
const persistMock = makePersistable as jest.Mock;

const setMock = Keychain.setGenericPassword as jest.Mock;
const getMock = Keychain.getGenericPassword as jest.Mock;
const resetMock = Keychain.resetGenericPassword as jest.Mock;

const flush = () => new Promise(resolve => setImmediate(resolve));

describe('SearchProviderStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getMock.mockResolvedValue(false);
  });

  const newStore = async () => {
    const store = new SearchProviderStore();
    await flush();
    return store;
  };

  describe('initial state', () => {
    it('defaults to duckduckgo, result count 5, no consent', async () => {
      const store = await newStore();
      expect(store.activeProviderId).toBe('duckduckgo');
      expect(store.resultCount).toBe(5);
      expect(store.hasConsentedToSearch).toBe(false);
    });

    it('lists Reddit as selectable', () => {
      const reddit = SEARCH_PROVIDERS.find(p => p.id === 'reddit');
      expect(reddit?.selectable).toBe(true);
    });

    it('reads each provider key under its own keychain service on load', async () => {
      await newStore();
      for (const {id} of SEARCH_PROVIDERS) {
        expect(getMock).toHaveBeenCalledWith({
          service: `search_provider_service_${id}`,
        });
      }
    });
  });

  describe('secure-store boundary (keys never in plain storage)', () => {
    it('persists only non-secret prefs via AsyncStorage, never a key field', async () => {
      await newStore();
      const config = persistMock.mock.calls[0][1];
      expect(config.properties).toEqual([
        'activeProviderId',
        'resultCount',
        'hasConsentedToSearch',
      ]);
      expect(config.properties).not.toContain('keys');
      expect(JSON.stringify(config.properties)).not.toMatch(/key/i);
    });

    it('writes BYOK keys only through Keychain, not via the persisted store', async () => {
      const store = await newStore();
      persistMock.mockClear();
      await store.setKey('duckduckgo', 'duck-secret');
      expect(setMock).toHaveBeenCalledWith('duckduckgo', 'duck-secret', {
        service: 'search_provider_service_duckduckgo',
      });
      const persistedKeys = persistMock.mock.calls.flatMap(
        c => c[1]?.properties ?? [],
      );
      expect(persistedKeys).not.toContain('keys');
    });
  });

  describe('per-provider key isolation', () => {
    it('writes a key under the provider-specific service', async () => {
      const store = await newStore();
      await store.setKey('duckduckgo', 'duck-key');

      expect(setMock).toHaveBeenCalledWith('duckduckgo', 'duck-key', {
        service: 'search_provider_service_duckduckgo',
      });
      expect(store.hasKey('duckduckgo')).toBe(true);
      expect(store.hasKey('reddit')).toBe(false);
      expect(store.getKey('reddit')).toBe('');
    });

    it('clears a key under the provider-specific service', async () => {
      const store = await newStore();
      await store.setKey('youtube', 'yt-key');
      expect(store.hasKey('youtube')).toBe(true);

      await store.clearKey('youtube');
      expect(resetMock).toHaveBeenCalledWith({
        service: 'search_provider_service_youtube',
      });
      expect(store.hasKey('youtube')).toBe(false);
    });

    it('loads a stored key only for the provider that has one', async () => {
      getMock.mockImplementation((opts: {service: string}) =>
        opts.service === 'search_provider_service_duckduckgo'
          ? Promise.resolve({password: 'stored-duck', username: 'duckduckgo'})
          : Promise.resolve(false),
      );
      const store = await newStore();
      expect(store.getKey('duckduckgo')).toBe('stored-duck');
      expect(store.hasKey('reddit')).toBe(false);
    });
  });

  describe('preferences', () => {
    it('sets the active provider only for selectable providers', async () => {
      const store = await newStore();
      // Switch away from the duckduckgo default so the write is observable.
      store.setActiveProvider('reddit');
      expect(store.activeProviderId).toBe('reddit');

      // (If we had a gated provider, we would test that here. But all local ones are selectable now.)
      // store.setActiveProvider('some-gated-provider');
      // expect(store.activeProviderId).toBe('reddit');
    });

    it('clamps result count into range', async () => {
      const store = await newStore();
      store.setResultCount(0);
      expect(store.resultCount).toBe(1);
      store.setResultCount(99);
      expect(store.resultCount).toBe(8);
      store.setResultCount(4);
      expect(store.resultCount).toBe(4);
    });

    it('records consent', async () => {
      const store = await newStore();
      store.setConsent(true);
      expect(store.hasConsentedToSearch).toBe(true);
    });
  });

  describe('post-hydration normalization (persisted prefs bypass setters)', () => {
    it('resets a persisted unknown provider to the default', async () => {
      const store = await newStore();
      store.activeProviderId = 'parallel' as any; // removed provider; only reachable via stale storage
      store.normalizeHydratedPrefs();
      expect(store.activeProviderId).toBe('duckduckgo');
    });

    it('clamps a persisted out-of-range result count', async () => {
      const store = await newStore();
      store.resultCount = 99;
      store.normalizeHydratedPrefs();
      expect(store.resultCount).toBe(8);

      store.resultCount = 0;
      store.normalizeHydratedPrefs();
      expect(store.resultCount).toBe(1);
    });

    it('leaves valid persisted prefs unchanged', async () => {
      const store = await newStore();
      store.activeProviderId = 'reddit';
      store.resultCount = 4;
      store.hasConsentedToSearch = true;
      store.normalizeHydratedPrefs();
      expect(store.activeProviderId).toBe('reddit');
      expect(store.resultCount).toBe(4);
      expect(store.hasConsentedToSearch).toBe(true);
    });

    it('treats a non-boolean persisted consent as no consent', async () => {
      const store = await newStore();
      (store as any).hasConsentedToSearch = 'false'; // truthy string from tampered storage
      store.normalizeHydratedPrefs();
      expect(store.hasConsentedToSearch).toBe(false);
      expect(store.canSearch).toBe(false);
    });

    it('restores the default on a non-numeric or non-finite persisted count', async () => {
      const store = await newStore();
      for (const bad of ['bad', NaN, null, {}, Infinity]) {
        (store as any).resultCount = bad;
        store.normalizeHydratedPrefs();
        expect(store.resultCount).toBe(5);
      }
    });
  });

  describe('isProviderConfigured', () => {
    it('is true by default for keyless local providers, unless one needs a key later', async () => {
      const store = await newStore();
      // Since local providers are keyless, this returns true immediately. 
      // The original test assumed a key was needed.
      expect(store.isProviderConfigured).toBe(true); 
    });
  });

  describe('canSearch (consent + key, load-bearing at execution)', () => {
    it('requires consent and a key (for keyless, just consent)', async () => {
      const store = await newStore();
      expect(store.canSearch).toBe(false);

      store.setConsent(true);
      expect(store.canSearch).toBe(true);

      store.setConsent(false);
      expect(store.canSearch).toBe(false);
    });
  });

  describe('cache invalidation on auth-boundary changes', () => {
    it('resets the search cache on key/consent/provider changes', async () => {
      const reset = jest.spyOn(budget, 'resetSearchCache');
      const store = await newStore();
      reset.mockClear();

      await store.setKey('duckduckgo', 'k');
      await store.clearKey('duckduckgo');
      store.setConsent(true);
      store.setActiveProvider('reddit');

      // setKey + clearKey + setConsent + setActiveProvider each invalidate.
      expect(reset.mock.calls.length).toBeGreaterThanOrEqual(4);
      reset.mockRestore();
    });
  });
});
