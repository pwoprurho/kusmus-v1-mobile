import {makeAutoObservable, runInAction} from 'mobx';
import * as rssParser from 'react-native-rss-parser';
import {modelStore} from '../../store';

export interface NewsItem {
  id: string;
  title: string;
  description: string;
  url: string;
  timestamp: number;
  sourceFeedTitle: string;
}

const DASHBOARD_NEWS_FEEDS = [
  'http://feeds.bbci.co.uk/news/world/rss.xml',
  'https://rss.nytimes.com/services/xml/rss/nyt/World.xml',
  'http://rss.cnn.com/rss/edition_world.rss',
  'https://moxie.foxnews.com/google-publisher/world.xml',
  'https://techcrunch.com/feed/',
];

export class NewsStore {
  rawFeed: NewsItem[] = [];
  curatedFeed: NewsItem[] = [];
  isLoading = false;
  isCurating = false;
  showCurated = false;

  constructor() {
    makeAutoObservable(this);
  }

  toggleCurated() {
    this.showCurated = !this.showCurated;
    if (this.showCurated && this.curatedFeed.length === 0) {
      this.curateNews();
    }
  }

  async fetchNews() {
    runInAction(() => {
      this.isLoading = true;
    });

    try {
      let allItems: NewsItem[] = [];
      const fetchPromises = DASHBOARD_NEWS_FEEDS.map(async (url) => {
        try {
          const response = await fetch(url);
          const responseData = await response.text();
          const parsed = await rssParser.parse(responseData);
          return parsed.items.map(item => ({
            id: item.id,
            title: item.title,
            description: item.description,
            url: item.links[0]?.url || '',
            sourceFeedTitle: parsed.title,
            timestamp: new Date(item.published).getTime()
          }));
        } catch (e) {
          return [];
        }
      });

      const results = await Promise.all(fetchPromises);
      for (const result of results) {
        allItems = [...allItems, ...result];
      }

      allItems.sort((a, b) => b.timestamp - a.timestamp);
      
      runInAction(() => {
        this.rawFeed = allItems.slice(0, 50); // Keep top 50
        this.isLoading = false;
      });

      if (this.showCurated) {
        this.curateNews();
      }

    } catch (e) {
      console.warn('[NewsStore] Failed to fetch news:', e);
      runInAction(() => {
        this.isLoading = false;
      });
    }
  }

  async curateNews() {
    if (!modelStore.engine || this.rawFeed.length === 0 || this.isCurating) {
      return;
    }

    runInAction(() => {
      this.isCurating = true;
    });

    try {
      // Just send titles to save tokens
      const headlines = this.rawFeed.map((item, index) => `[${index}] ${item.title}`).join('\n');
      
      const prompt = `System: You are an AI news curator. Below are 50 news headlines. Return a JSON array containing EXACTLY the integer indices of the 3 most important global or tech events. Output ONLY valid JSON like [2, 15, 34]. No markdown, no explanation.
Headlines:
${headlines}
JSON Array:`;

      let responseText = '';
      await modelStore.engine.completion({
        prompt,
        temperature: 0.1,
        n_predict: 20,
      }, (chunk) => {
        responseText += chunk;
      });

      // Simple extraction of array
      const match = responseText.match(/\[(.*?)\]/);
      if (match) {
        const indices = JSON.parse(`[${match[1]}]`) as number[];
        const curated = indices
          .filter(idx => typeof idx === 'number' && idx >= 0 && idx < this.rawFeed.length)
          .map(idx => this.rawFeed[idx]);

        runInAction(() => {
          this.curatedFeed = curated.length > 0 ? curated : this.rawFeed.slice(0, 3);
          this.isCurating = false;
        });
      } else {
        throw new Error('LLM did not return a valid array');
      }

    } catch (e) {
      console.warn('[NewsStore] Failed to curate news:', e);
      runInAction(() => {
        // Fallback to top 3
        this.curatedFeed = this.rawFeed.slice(0, 3);
        this.isCurating = false;
      });
    }
  }
}

export const newsStore = new NewsStore();
