import {knowledgeStore} from '../KnowledgeStore';
import {nativeVectorDB} from '../../services/NativeVectorDB';
import {ragService} from '../../services/RagService';

jest.mock('../../services/NativeVectorDB', () => ({
  nativeVectorDB: {
    getMetrics: jest.fn(),
    getIndexedDocuments: jest.fn(),
  },
}));

jest.mock('../../services/RagService', () => ({
  ragService: {
    ingestText: jest.fn(),
  },
}));

describe('KnowledgeStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    knowledgeStore.vectorCount = 0;
    knowledgeStore.dbSizeBytes = 0;
    knowledgeStore.indexedDocuments = [];
    knowledgeStore.isIndexing = false;
    knowledgeStore.lastQueryTime = 0;
  });

  it('initializes with default zeroed values', () => {
    expect(knowledgeStore.vectorCount).toBe(0);
    expect(knowledgeStore.dbSizeBytes).toBe(0);
    expect(knowledgeStore.indexedDocuments).toEqual([]);
    expect(knowledgeStore.isIndexing).toBe(false);
  });

  it('fetches real metrics from NativeVectorDB', async () => {
    (nativeVectorDB.getMetrics as jest.Mock).mockResolvedValueOnce({
      vectorCount: 42,
      dbSizeBytes: 65536,
    });
    (nativeVectorDB.getIndexedDocuments as jest.Mock).mockResolvedValueOnce([
      { name: 'sovereign_constitution.pdf', chunkCount: 42 },
    ]);

    await knowledgeStore.fetchMetrics();

    expect(nativeVectorDB.getMetrics).toHaveBeenCalledTimes(1);
    expect(nativeVectorDB.getIndexedDocuments).toHaveBeenCalledTimes(1);
    expect(knowledgeStore.vectorCount).toBe(42);
    expect(knowledgeStore.dbSizeBytes).toBe(65536);
    expect(knowledgeStore.indexedDocuments).toEqual([
      { name: 'sovereign_constitution.pdf', chunkCount: 42 },
    ]);
    expect(knowledgeStore.lastQueryTime).toBeGreaterThan(0);
  });

  it('ingests text document and refreshes metrics', async () => {
    (ragService.ingestText as jest.Mock).mockResolvedValueOnce({
      success: true,
      count: 5,
      message: 'Done',
    });
    (nativeVectorDB.getMetrics as jest.Mock).mockResolvedValueOnce({
      vectorCount: 5,
      dbSizeBytes: 1024,
    });
    (nativeVectorDB.getIndexedDocuments as jest.Mock).mockResolvedValueOnce([
      { name: 'test_doc.txt', chunkCount: 5 },
    ]);

    await knowledgeStore.ingestDocument('Sample text for sovereign indexing', 'test_doc.txt');

    expect(ragService.ingestText).toHaveBeenCalledWith('test_doc.txt', 'Sample text for sovereign indexing');
    expect(knowledgeStore.vectorCount).toBe(5);
    expect(knowledgeStore.dbSizeBytes).toBe(1024);
    expect(knowledgeStore.isIndexing).toBe(false);
  });
});
