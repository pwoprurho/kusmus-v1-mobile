import type {SearchProvider, SearchHit, SearchOptions} from '../types';
import {fetchText} from './http';

/**
 * YouTube search provider — scrapes YouTube search results page.
 * No API key required. Extracts video titles, URLs, and descriptions
 * from the initial HTML payload's embedded JSON data.
 */
export class YouTubeProvider implements SearchProvider {
  readonly id = 'youtube' as const;

  constructor(private getKey?: () => string) {}

  async search(query: string, opts: SearchOptions): Promise<SearchHit[]> {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=CAI%253D`;

    const html = await fetchText(url, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'identity',
      },
    });

    // YouTube embeds search results as JSON inside a <script> tag
    // containing `var ytInitialData = {...};`
    const hits = this.extractFromInitialData(html, opts);

    if (hits.length > 0) return hits;

    // Fallback: use DuckDuckGo site-restricted search
    return this.searchFallback(query, opts);
  }

  private extractFromInitialData(
    html: string,
    opts: SearchOptions,
  ): SearchHit[] {
    const hits: SearchHit[] = [];

    // Extract the ytInitialData JSON blob
    const dataMatch = /var ytInitialData\s*=\s*({[\s\S]*?});\s*<\/script>/i.exec(
      html,
    );

    if (!dataMatch) return hits;

    try {
      const data = JSON.parse(dataMatch[1]);

      // Navigate the YouTube data structure to find video renderers
      const contents =
        data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
          ?.sectionListRenderer?.contents ?? [];

      for (const section of contents) {
        const items = section?.itemSectionRenderer?.contents ?? [];

        for (const item of items) {
          if (hits.length >= opts.maxResults) break;

          const video = item?.videoRenderer;
          if (!video) continue;

          const videoId = video.videoId ?? '';
          const title =
            video.title?.runs?.map((r: {text: string}) => r.text).join('') ??
            '';
          const snippet =
            video.detailedMetadataSnippets?.[0]?.snippetText?.runs
              ?.map((r: {text: string}) => r.text)
              .join('') ??
            video.descriptionSnippet?.runs
              ?.map((r: {text: string}) => r.text)
              .join('') ??
            '';

          const publishedAt =
            video.publishedTimeText?.simpleText ?? undefined;

          if (videoId && title) {
            hits.push({
              title: title.trim(),
              url: `https://www.youtube.com/watch?v=${videoId}`,
              snippet: snippet.trim().slice(0, 300),
              publishedAt,
            });
          }
        }
      }
    } catch {
      // JSON parse failed — return empty
    }

    return hits;
  }

  /**
   * Fallback: use DuckDuckGo site-restricted search
   * to find YouTube videos when direct scraping fails.
   */
  private async searchFallback(
    query: string,
    opts: SearchOptions,
  ): Promise<SearchHit[]> {
    const siteQuery = `site:youtube.com ${query}`;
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

        if (resultUrl.includes('youtube.com') || resultUrl.includes('youtu.be')) {
          hits.push({title, url: resultUrl, snippet});
        }
      }
    }

    return hits;
  }
}
