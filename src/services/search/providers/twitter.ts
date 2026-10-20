import type {SearchProvider, SearchHit, SearchOptions} from '../types';
import {fetchText} from './http';

/**
 * Twitter/X search provider — scrapes Nitter instances for public tweets.
 * No API key required. Falls back across multiple Nitter mirrors.
 */

const NITTER_INSTANCES = [
  'https://nitter.privacydev.net',
  'https://nitter.poast.org',
  'https://nitter.woodland.cafe',
];

export class TwitterProvider implements SearchProvider {
  readonly id = 'twitter' as const;

  constructor(private getKey?: () => string) {}

  async search(query: string, opts: SearchOptions): Promise<SearchHit[]> {
    // Try each Nitter instance until one works
    for (const instance of NITTER_INSTANCES) {
      try {
        const hits = await this.searchInstance(instance, query, opts);
        if (hits.length > 0) return hits;
      } catch {
        // Instance down — try next
        continue;
      }
    }

    // All Nitter instances failed — fall back to direct X scraping
    return this.searchDirectFallback(query, opts);
  }

  private async searchInstance(
    instance: string,
    query: string,
    opts: SearchOptions,
  ): Promise<SearchHit[]> {
    const url = `${instance}/search?f=tweets&q=${encodeURIComponent(query)}`;

    const html = await fetchText(url, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    const hits: SearchHit[] = [];

    // Nitter timeline items are wrapped in <div class="timeline-item">
    // Each contains:
    //   <a class="tweet-link" href="/user/status/id">
    //   <div class="tweet-content ..."> with the tweet text
    //   <span class="tweet-date"><a ...title="timestamp">

    const itemRegex =
      /<div[^>]*class="[^"]*timeline-item[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/gi;
    const linkRegex =
      /<a[^>]*class="[^"]*tweet-link[^"]*"[^>]*href="([^"]*)"[^>]*>/i;
    const contentRegex =
      /<div[^>]*class="[^"]*tweet-content[^"]*"[^>]*>([\s\S]*?)<\/div>/i;
    const usernameRegex =
      /<a[^>]*class="[^"]*username[^"]*"[^>]*>([\s\S]*?)<\/a>/i;
    const dateRegex =
      /<span[^>]*class="[^"]*tweet-date[^"]*"[^>]*>[\s\S]*?title="([^"]*)"[\s\S]*?<\/span>/i;

    let itemMatch;
    while (
      hits.length < opts.maxResults &&
      (itemMatch = itemRegex.exec(html)) !== null
    ) {
      const block = itemMatch[1];
      const linkMatch = linkRegex.exec(block);
      const contentMatch = contentRegex.exec(block);

      if (contentMatch) {
        const tweetText = contentMatch[1].replace(/<[^>]*>?/gm, '').trim();
        const path = linkMatch ? linkMatch[1] : '';
        const tweetUrl = path.startsWith('/')
          ? `https://x.com${path}`
          : path;

        const userMatch = usernameRegex.exec(block);
        const username = userMatch
          ? userMatch[1].replace(/<[^>]*>?/gm, '').trim()
          : '';

        const dateMatch = dateRegex.exec(block);
        const publishedAt = dateMatch ? dateMatch[1] : undefined;

        hits.push({
          title: username ? `${username}: ${tweetText.slice(0, 80)}` : tweetText.slice(0, 100),
          url: tweetUrl,
          snippet: tweetText.slice(0, 300),
          publishedAt,
        });
      }
    }

    return hits;
  }

  /**
   * Direct fallback: use DuckDuckGo site-restricted search
   * to find tweets when all Nitter instances are down.
   */
  private async searchDirectFallback(
    query: string,
    opts: SearchOptions,
  ): Promise<SearchHit[]> {
    const siteQuery = `site:x.com ${query}`;
    const url = 'https://lite.duckduckgo.com/lite/';
    const body = `q=${encodeURIComponent(siteQuery)}&kl=wt-wt`;

    const html = await fetchText(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      body,
    });

    const hits: SearchHit[] = [];

    const linkRegex =
      /<a rel="nofollow" href="([^"]+)" class='result-link'>([\s\S]*?)<\/a>/gi;
    const snippetRegex =
      /<td class='result-snippet'>([\s\S]*?)<\/td>/gi;

    let linkMatch;
    while (
      hits.length < opts.maxResults &&
      (linkMatch = linkRegex.exec(html)) !== null
    ) {
      snippetRegex.lastIndex = linkMatch.index;
      const snippetMatch = snippetRegex.exec(html);

      if (snippetMatch) {
        const title = linkMatch[2].replace(/<[^>]*>?/gm, '').trim();
        const snippet = snippetMatch[1].replace(/<[^>]*>?/gm, '').trim();
        let resultUrl = linkMatch[1];

        if (resultUrl.startsWith('//')) {
          resultUrl = 'https:' + resultUrl;
        }

        // Only include actual X/Twitter URLs
        if (
          resultUrl.includes('x.com') ||
          resultUrl.includes('twitter.com')
        ) {
          hits.push({title, url: resultUrl, snippet});
        }
      }
    }

    return hits;
  }
}
