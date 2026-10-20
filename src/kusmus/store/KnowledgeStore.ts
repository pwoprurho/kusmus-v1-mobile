import {makeAutoObservable, runInAction} from 'mobx';
import {nativeVectorDB} from '../services/NativeVectorDB';
import {ragService} from '../services/RagService';

export interface IndexedDocItem {
  name: string;
  chunkCount: number;
}

export class KnowledgeStore {
  vectorCount: number = 0;
  dbSizeBytes: number = 0;
  indexedDocuments: IndexedDocItem[] = [];
  isIndexing: boolean = false;
  lastQueryTime: number = 0;

  constructor() {
    makeAutoObservable(this);
  }

  /**
   * Fetches real metrics from on-disk NativeVectorDB.
   */
  async fetchMetrics() {
    try {
      const [metrics, docs] = await Promise.all([
        nativeVectorDB.getMetrics(),
        nativeVectorDB.getIndexedDocuments(),
      ]);

      runInAction(() => {
        this.vectorCount = metrics.vectorCount;
        this.dbSizeBytes = metrics.dbSizeBytes;
        this.indexedDocuments = docs;
        this.lastQueryTime = Date.now();
      });
    } catch (e) {
      console.warn('[KnowledgeStore] Failed to fetch real metrics from NativeVectorDB:', e);
    }
  }

  /**
   * Ingest text directly into active RAG and update live metrics.
   */
  async ingestDocument(text: string, docName: string = 'snippet_doc.txt') {
    runInAction(() => {
      this.isIndexing = true;
    });

    try {
      // Ingest through ragService into chunks + native vector DB
      await ragService.ingestText(docName, text);
      await this.fetchMetrics();
    } catch (e) {
      console.error('[KnowledgeStore] Ingest failed:', e);
    } finally {
      runInAction(() => {
        this.isIndexing = false;
      });
    }
  }
}

export const knowledgeStore = new KnowledgeStore();

