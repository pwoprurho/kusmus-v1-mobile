import type {SearchProvider, SearchHit, SearchOptions} from '../types';
import {fetchText} from './http';

/**
 * Reddit search provider — scrapes old.reddit.com search results.
 * No API key required. Uses old Reddit for clean, lightweight HTML.
 */
export class RedditProvider implements SearchProvider {
  readonly id = 'reddit' as const;

  constructor(private getKey?: () => string) {}

  async search(query: string, opts: SearchOptions): Promise<SearchHit[]> {
    const url = `https://old.reddit.com/search?q=${encodeURIComponent(query)}&sort=relevance&t=all&limit=${opts.maxResults}`;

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

    // old.reddit.com search results structure:
    // Each result lives inside a <div class="search-result ..."> block
    // Title: <a class="search-title ..."> with href and text
    // Snippet: <span class="search-result-body"> or the self-text preview
    // Metadata: <time> tag with datetime attribute

    const resultRegex =
      /<div[^>]*class="[^"]*search-result[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi;
    const titleRegex =
      /<a[^>]*class="[^"]*search-title[^"]*"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i;
    const snippetRegex =
      /<span[^>]*class="[^"]*search-result-body[^"]*"[^>]*>([\s\S]*?)<\/span>/i;
    const timeRegex = /<time[^>]*datetime="([^"]*)"[^>]*>/i;

    let resultMatch;
    while (
      hits.length < opts.maxResults &&
      (resultMatch = resultRegex.exec(html)) !== null
    ) {
      const block = resultMatch[1];
      const titleMatch = titleRegex.exec(block);

      if (titleMatch) {
        const title = titleMatch[2].replace(/<[^>]*>?/gm, '').trim();
        let resultUrl = titleMatch[1];

        if (resultUrl.startsWith('/')) {
          resultUrl = 'https://old.reddit.com' + resultUrl;
        }

        const snippetMatch = snippetRegex.exec(block);
        const snippet = snippetMatch
          ? snippetMatch[1].replace(/<[^>]*>?/gm, '').trim()
          : '';

        const timeMatch = timeRegex.exec(block);
        const publishedAt = timeMatch ? timeMatch[1] : undefined;

        hits.push({title, url: resultUrl, snippet, publishedAt});
      }
    }

    // Fallback: try JSON API if HTML scraping returned nothing
    if (hits.length === 0) {
      return this.searchJson(query, opts);
    }

    return hits;
  }

  /** Fallback using Reddit's public JSON endpoints (no auth needed). */
  private async searchJson(
    query: string,
    opts: SearchOptions,
  ): Promise<SearchHit[]> {
    const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&sort=relevance&t=all&limit=${opts.maxResults}`;

    const raw = await fetchText(url, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; KusmusBot/1.0)',
        Accept: 'application/json',
      },
    });

    const hits: SearchHit[] = [];

    try {
      const data = JSON.parse(raw);
      const children = data?.data?.children ?? [];

      for (const child of children) {
        if (hits.length >= opts.maxResults) break;
        const post = child?.data;
        if (!post) continue;

        hits.push({
          title: (post.title ?? '').trim(),
          url: `https://www.reddit.com${post.permalink ?? ''}`,
          snippet: (post.selftext ?? post.title ?? '')
            .slice(0, 300)
            .trim(),
          publishedAt: post.created_utc
            ? new Date(post.created_utc * 1000).toISOString()
            : undefined,
        });
      }
    } catch {
      // JSON parse failed — return empty rather than throw
    }

    return hits;
  }
}
