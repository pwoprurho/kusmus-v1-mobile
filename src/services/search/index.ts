import type {SearchProvider, SearchProviderId, PageContent} from './types';
import {fetchText} from './providers/http';
import {DuckDuckGoProvider} from './providers/duckduckgo';
import {RedditProvider} from './providers/reddit';
import {TwitterProvider} from './providers/twitter';
import {YouTubeProvider} from './providers/youtube';

export type {
  SearchProvider,
  SearchProviderId,
  SearchHit,
  PageContent,
  SearchBudget,
  SearchOptions,
} from './types';
export {
  budgetHits,
  budgetPage,
  getCachedHits,
  setCachedHits,
  resetSearchCache,
} from './searchBudget';

/** All providers are keyless scrapers — no cloud API keys needed. */
export const createSearchProvider = (
  id: SearchProviderId,
  getKey: () => string,
): SearchProvider => {
  switch (id) {
    case 'duckduckgo':
      return new DuckDuckGoProvider(getKey);
    case 'reddit':
      return new RedditProvider(getKey);
    case 'twitter':
      return new TwitterProvider(getKey);
    case 'youtube':
      return new YouTubeProvider(getKey);
  }
};

/** Fallback reader for providers without native read(): r.jina.ai returns clean plain text, no key. */
export const readWithDefaultReader = async (
  url: string,
): Promise<PageContent> => {
  const text = await fetchText(`https://r.jina.ai/${encodeURI(url)}`, {
    method: 'GET',
  });
  return {url, text};
};
