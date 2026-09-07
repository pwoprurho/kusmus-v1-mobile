import type {SearchProvider, SearchHit, SearchOptions} from '../types';
import {fetchText} from './http';

export class DuckDuckGoProvider implements SearchProvider {
  readonly id = 'duckduckgo' as const;

  constructor(private getKey?: () => string) {}

  async search(query: string, opts: SearchOptions): Promise<SearchHit[]> {
    const url = 'https://lite.duckduckgo.com/lite/';
    const body = `q=${encodeURIComponent(query)}&kl=wt-wt`;
    
    const html = await fetchText(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      },
      body,
    });

    const hits: SearchHit[] = [];
    
    // DuckDuckGo Lite uses a table structure where results span multiple rows.
    // 1st row: <a> with class 'result-link' containing URL and title
    // 2nd row: <td> with class 'result-snippet' containing the snippet text
    
    const linkRegex = /<a rel="nofollow" href="([^"]+)" class='result-link'>([\s\S]*?)<\/a>/gi;
    const snippetRegex = /<td class='result-snippet'>([\s\S]*?)<\/td>/gi;

    let linkMatch;
    let snippetMatch;
    
    let count = 0;
    while (count < opts.maxResults && (linkMatch = linkRegex.exec(html)) !== null) {
      // Find the next snippet after this link
      snippetRegex.lastIndex = linkMatch.index;
      snippetMatch = snippetRegex.exec(html);
      
      if (snippetMatch) {
        // Strip HTML tags from title and snippet
        const title = linkMatch[2].replace(/<[^>]*>?/gm, '').trim();
        const snippet = snippetMatch[1].replace(/<[^>]*>?/gm, '').trim();
        let resultUrl = linkMatch[1];

        if (resultUrl.startsWith('//')) {
          resultUrl = 'https:' + resultUrl;
        } else if (resultUrl.startsWith('/')) {
          resultUrl = 'https://lite.duckduckgo.com' + resultUrl;
        }
        
        hits.push({
          title,
          url: resultUrl,
          snippet,
        });
        count++;
      }
    }

    // Check if we hit rate limits (DDG Lite sometimes returns no results on abuse)
    if (hits.length === 0 && html.includes('captcha')) {
      throw new Error('DuckDuckGo requires a CAPTCHA. Please try again later.');
    }

    return hits;
  }
}
