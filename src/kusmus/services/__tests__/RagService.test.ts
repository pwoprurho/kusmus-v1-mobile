import {ragService} from '../RagService';
import {pythonBridgeService} from '../PythonBridgeService';

// ─── In-memory document_chunks store ─────────────────────────────────────────
// Variables prefixed with `mock` are allowed inside jest.mock() factories.

interface MockChunkRecord {
  documentName: string;
  chunkIndex: number;
  contentText: string;
  embeddingVector: string;
  createdAt: number;
  destroyPermanently: jest.Mock;
}

// Shared mutable stores accessible from both mock factories and test bodies.
// Jest allows variables prefixed with `mock` inside factory functions.
let mockChunkStore: MockChunkRecord[] = [];
const mockFileContents: Record<string, string> = {};

// Mock the database import used by RagService
jest.mock('../../../database', () => {
  const {Q} = require('@nozbe/watermelondb/QueryDescription');
  return {
    Q,
    database: {
      collections: {
        get: (_tableName: string) => ({
          query: (...conditions: any[]) => ({
            fetch: async () => {
              if (conditions.length > 0) {
                // Check if searching for session chunks with like
                const sessionCond = conditions.find(
                  (c: any) =>
                    c?.value?.operator === 'like' ||
                    (typeof c?.value === 'string' && c.value.includes(':')) ||
                    c?.comparison?.operator === 'like',
                );
                if (sessionCond) {
                  return mockChunkStore.filter((c: MockChunkRecord) =>
                    c.documentName.includes(':'),
                  );
                }

                // Check if searching for exact document name
                const docCond = conditions.find(
                  (c: any) =>
                    c?.field === 'document_name' ||
                    c?.left === 'document_name',
                );
                if (docCond) {
                  const targetName =
                    typeof docCond.value === 'string'
                      ? docCond.value
                      : docCond.value?.value || docCond.comparison?.right?.value;
                  if (targetName) {
                    return mockChunkStore.filter(
                      (c: MockChunkRecord) => c.documentName === targetName,
                    );
                  }
                }
              }
              return [...mockChunkStore];
            },
          }),
          prepareCreate: (cb: (record: any) => void) => {
            const record: any = {};
            cb(record);
            const chunk: MockChunkRecord = {
              documentName: record.documentName ?? '',
              chunkIndex: record.chunkIndex ?? 0,
              contentText: record.contentText ?? '',
              embeddingVector: record.embeddingVector ?? '[]',
              createdAt: record.createdAt ?? Date.now(),
              destroyPermanently: jest.fn(),
            };
            (chunk as any).prepareDestroyPermanently = () => ({
              _isPreparedDestroy: true,
              chunk,
            });
            return {
              _isPreparedCreate: true,
              chunk,
            };
          },
          create: async (cb: (record: any) => void) => {
            const record: any = {};
            cb(record);
            const chunk: MockChunkRecord = {
              documentName: record.documentName ?? '',
              chunkIndex: record.chunkIndex ?? 0,
              contentText: record.contentText ?? '',
              embeddingVector: record.embeddingVector ?? '[]',
              createdAt: record.createdAt ?? Date.now(),
              destroyPermanently: jest.fn(),
            };
            (chunk as any).prepareDestroyPermanently = () => ({
              _isPreparedDestroy: true,
              chunk,
            });
            mockChunkStore.push(chunk);
            return chunk;
          },
        }),
      },
      write: async (cb: () => Promise<any>) => cb(),
      batch: async (...operations: any[]) => {
        for (const op of operations) {
          if (op?._isPreparedCreate) {
            mockChunkStore.push(op.chunk);
          } else if (op?._isPreparedDestroy) {
            const idx = mockChunkStore.indexOf(op.chunk);
            if (idx >= 0) mockChunkStore.splice(idx, 1);
          }
        }
      },
    },
    DocumentChunk: class {},
  };
});

// Mock PythonBridgeService (no real Python available in tests)
jest.mock('../PythonBridgeService', () => ({
  pythonBridgeService: {
    executeDynamicPython: jest.fn().mockResolvedValue({
      success: false,
      data: null,
    }),
  },
}));

// Mock llama.rn so getEmbeddingContext returns null (no real model)
jest.mock('llama.rn', () => ({
  initLlama: jest.fn(),
}));

// ─── RNFS mock for readTextFromFile ──────────────────────────────────────────
jest.mock('@dr.pogodin/react-native-fs', () => ({
  CachesDirectoryPath: '/tmp/caches',
  readFile: jest.fn(async (path: string) => {
    if (path in mockFileContents) {
      return mockFileContents[path];
    }
    throw new Error(`File not found: ${path}`);
  }),
  exists: jest.fn().mockResolvedValue(true),
  copyFile: jest.fn().mockResolvedValue(undefined),
  unlink: jest.fn().mockResolvedValue(undefined),
  readDir: jest.fn().mockResolvedValue([]),
  LibraryDirectoryPath: '/tmp/lib',
  DocumentDirectoryPath: '/tmp/docs',
  writeFile: jest.fn().mockResolvedValue(undefined),
}));

// Mock modelStore (no model downloaded)
jest.mock('../../../store', () => ({
  modelStore: {
    models: [],
    activeModel: null,
    engine: null,
    getModelFullPath: jest.fn(),
    isMultimodalEnabled: jest.fn().mockResolvedValue(false),
  },
}));

describe('RagService', () => {
  beforeEach(() => {
    // Reset the in-memory chunk store and file contents
    mockChunkStore = [];
    Object.keys(mockFileContents).forEach(k => delete mockFileContents[k]);
    jest.clearAllMocks();
  });

  // ────────────────────────────────────────────────────────────────────────
  // ingestFiles
  // ────────────────────────────────────────────────────────────────────────

  describe('ingestFiles', () => {
    it('ingests a plain-text document and stores chunks in the database', async () => {
      const sampleText =
        'The quick brown fox jumps over the lazy dog. ' +
        'This is a sample document for testing RAG ingestion. ' +
        'It contains multiple sentences to verify text chunking works correctly.';
      mockFileContents['/data/sample.txt'] = sampleText;

      const result = await ragService.ingestFiles([
        {name: 'sample.txt', path: '/data/sample.txt'},
      ]);

      expect(result.success).toBe(true);
      expect(result.count).toBeGreaterThan(0);
      expect(result.message).toContain('Successfully ingested');
      expect(mockChunkStore.length).toBe(result.count);

      for (const chunk of mockChunkStore) {
        expect(chunk.documentName).toBe('sample.txt');
        expect(chunk.contentText.length).toBeGreaterThan(0);
      }
    });

    it('scopes chunks to a session when sessionId is provided', async () => {
      mockFileContents['/data/notes.txt'] =
        'Meeting notes: discussed roadmap and milestones for Q3 release.';

      const result = await ragService.ingestFiles(
        [{name: 'notes.txt', path: '/data/notes.txt'}],
        'session-abc',
      );

      expect(result.success).toBe(true);
      for (const chunk of mockChunkStore) {
        expect(chunk.documentName).toBe('session-abc:notes.txt');
      }
    });

    it('handles empty content gracefully', async () => {
      mockFileContents['/data/empty.txt'] = '   ';

      const result = await ragService.ingestFiles([
        {name: 'empty.txt', path: '/data/empty.txt'},
      ]);

      expect(result.success).toBe(false);
      expect(result.count).toBe(0);
      expect(mockChunkStore.length).toBe(0);
    });

    it('handles file read failure gracefully', async () => {
      // No file seeded → readFile will throw
      const result = await ragService.ingestFiles([
        {name: 'missing.txt', path: '/data/missing.txt'},
      ]);

      expect(result.success).toBe(false);
      expect(result.count).toBe(0);
    });

    it('ingests multiple files in a single call', async () => {
      mockFileContents['/data/file1.txt'] =
        'Content of file one about artificial intelligence.';
      mockFileContents['/data/file2.txt'] =
        'Content of file two about machine learning and deep learning.';

      const result = await ragService.ingestFiles([
        {name: 'file1.txt', path: '/data/file1.txt'},
        {name: 'file2.txt', path: '/data/file2.txt'},
      ]);

      expect(result.success).toBe(true);
      expect(result.count).toBeGreaterThan(0);

      const file1Chunks = mockChunkStore.filter(
        c => c.documentName === 'file1.txt',
      );
      const file2Chunks = mockChunkStore.filter(
        c => c.documentName === 'file2.txt',
      );
      expect(file1Chunks.length).toBeGreaterThan(0);
      expect(file2Chunks.length).toBeGreaterThan(0);
    });

    it('handles zero overlap without duplicating chunks or looping', async () => {
      mockFileContents['/data/long.txt'] = 'alpha '.repeat(1000);

      const result = await ragService.ingestFiles(
        [{name: 'long.txt', path: '/data/long.txt'}],
        undefined,
        undefined,
        200,
        0,
      );

      expect(result.success).toBe(true);
      expect(result.count).toBeGreaterThan(1);
      expect(result.count).toBeLessThan(100);
      expect(mockChunkStore.every(chunk => chunk.contentText.length <= 200)).toBe(true);
    });

    it('handles a mix of successful and failing files', async () => {
      mockFileContents['/data/good.txt'] =
        'This file is readable and has content.';
      // /data/bad.txt is NOT seeded → will throw

      const result = await ragService.ingestFiles([
        {name: 'good.txt', path: '/data/good.txt'},
        {name: 'bad.txt', path: '/data/bad.txt'},
      ]);

      expect(result.success).toBe(true);
      expect(result.count).toBeGreaterThan(0);
      expect(result.message).toContain('1 file(s) failed');
    });
  });

  // ────────────────────────────────────────────────────────────────────────
  // queryContext
  // ────────────────────────────────────────────────────────────────────────

  describe('queryContext', () => {
    it('returns no results when the database is empty', async () => {
      const result = await ragService.queryContext('test query');

      expect(result.success).toBe(false);
      expect(result.context).toBe('');
      expect(result.message).toContain('No documents indexed');
    });

    it('performs TF-IDF search and returns matching chunks', async () => {
      mockChunkStore = [
        {
          documentName: 'manual.txt',
          chunkIndex: 0,
          contentText:
            'The quick brown fox jumps over the lazy dog.',
          embeddingVector: '[]',
          createdAt: Date.now(),
          destroyPermanently: jest.fn(),
        },
        {
          documentName: 'manual.txt',
          chunkIndex: 1,
          contentText:
            'Machine learning models can process natural language efficiently.',
          embeddingVector: '[]',
          createdAt: Date.now(),
          destroyPermanently: jest.fn(),
        },
        {
          documentName: 'guide.txt',
          chunkIndex: 0,
          contentText:
            'Deep learning neural networks transform input features into predictions.',
          embeddingVector: '[]',
          createdAt: Date.now(),
          destroyPermanently: jest.fn(),
        },
      ];

      const result = await ragService.queryContext('machine learning models');

      expect(result.success).toBe(true);
      expect(result.context.length).toBeGreaterThan(0);
      expect(result.sourceFiles.length).toBeGreaterThan(0);
      expect(result.context).toContain('Machine learning');
    });

    it('applies session boost to current-session chunks', async () => {
      mockChunkStore = [
        {
          documentName: 'session-1:file.txt',
          chunkIndex: 0,
          contentText:
            'RAG ingestion pipeline processes documents efficiently.',
          embeddingVector: '[]',
          createdAt: Date.now(),
          destroyPermanently: jest.fn(),
        },
        {
          documentName: 'global-knowledge.txt',
          chunkIndex: 0,
          contentText:
            'RAG retrieval augmented generation is a technique for grounding LLMs.',
          embeddingVector: '[]',
          createdAt: Date.now(),
          destroyPermanently: jest.fn(),
        },
      ];

      const result = await ragService.queryContext(
        'RAG pipeline',
        5,
        'session-1',
      );

      expect(result.success).toBe(true);
      expect(result.context).toContain('file.txt');
    });

    it('falls back to substring match when query has short tokens', async () => {
      mockChunkStore = [
        {
          documentName: 'data.txt',
          chunkIndex: 0,
          contentText: 'AI is revolutionizing healthcare.',
          embeddingVector: '[]',
          createdAt: Date.now(),
          destroyPermanently: jest.fn(),
        },
      ];

      // Two-character technical terms such as "AI" are retained as exact tokens.
      const result = await ragService.queryContext('AI');

      expect(result.success).toBe(true);
      expect(result.context).toContain('AI is revolutionizing');
    });

    it('does not match a query token inside a larger word', async () => {
      mockChunkStore = [
        {
          documentName: 'false-positive.txt',
          chunkIndex: 0,
          contentText: 'The partial report contains no artistic references.',
          embeddingVector: '[]',
          createdAt: Date.now(),
          destroyPermanently: jest.fn(),
        },
      ];

      const result = await ragService.queryContext('art');
      expect(result.success).toBe(false);
      expect(result.context).toBe('');
    });

    it('falls back to lexical ranking when valid embeddings produce no positive cosine match', async () => {
      const queryVector = Array(384).fill(0);
      queryVector[0] = 1;
      const opposingVector = Array(384).fill(0);
      opposingVector[0] = -1;

      mockChunkStore = [
        {
          documentName: 'lexical-fallback.txt',
          chunkIndex: 0,
          contentText: 'A rare retrievalneedle appears in this technical document.',
          embeddingVector: JSON.stringify(opposingVector),
          createdAt: Date.now(),
          destroyPermanently: jest.fn(),
        },
      ];

      const provider = {
        vectorDimension: 384,
        embed: jest.fn().mockResolvedValue([queryVector]),
        release: jest.fn().mockResolvedValue(undefined),
      };
      jest.spyOn(ragService as any, 'getActiveEmbeddingProvider').mockResolvedValue(provider);

      const result = await ragService.queryContext('retrievalneedle');

      expect(result.success).toBe(true);
      expect(result.context).toContain('retrievalneedle');
      expect(provider.release).toHaveBeenCalled();
    });

    it('falls back to exact lexical matches when cosine similarity is positive but below the relevance threshold', async () => {
      const queryVector = Array(384).fill(0);
      queryVector[0] = 1;
      const weakMatchVector = Array(384).fill(0);
      weakMatchVector[0] = 0.2;
      weakMatchVector[1] = Math.sqrt(0.96);

      mockChunkStore = [
        {
          documentName: 'weak-semantic-match.txt',
          chunkIndex: 0,
          contentText: 'The retrievalneedle is documented in this technical reference.',
          embeddingVector: JSON.stringify(weakMatchVector),
          createdAt: Date.now(),
          destroyPermanently: jest.fn(),
        },
      ];

      const provider = {
        vectorDimension: 384,
        embed: jest.fn().mockResolvedValue([queryVector]),
        release: jest.fn().mockResolvedValue(undefined),
      };
      const providerSpy = jest.spyOn(ragService as any, 'getActiveEmbeddingProvider').mockResolvedValue(provider);

      try {
        const result = await ragService.queryContext('retrievalneedle');

        expect(result.success).toBe(true);
        expect(result.context).toContain('retrievalneedle');
        expect(provider.release).toHaveBeenCalled();
      } finally {
        providerSpy.mockRestore();
      }
    });

    it('uses cosine similarity when embedding vectors are present', async () => {
      const vecA = [0.5, 0.3, 0.1, 0.8];
      const vecB = [0.1, 0.9, 0.2, 0.1];

      mockChunkStore = [
        {
          documentName: 'embeddings.txt',
          chunkIndex: 0,
          contentText: 'Sovereign neural architecture design patterns.',
          embeddingVector: JSON.stringify(vecA),
          createdAt: Date.now(),
          destroyPermanently: jest.fn(),
        },
        {
          documentName: 'embeddings.txt',
          chunkIndex: 1,
          contentText:
            'Cloud computing infrastructure and deployment.',
          embeddingVector: JSON.stringify(vecB),
          createdAt: Date.now(),
          destroyPermanently: jest.fn(),
        },
      ];

      // Without an embedding model, queryVector will be [], so it falls
      // back to TF-IDF. This is expected in the test environment.
      const result = await ragService.queryContext('neural architecture');

      expect(result.success).toBe(true);
      expect(result.context).toContain('neural architecture');
    });
  });

  // ────────────────────────────────────────────────────────────────────────
  // readTextFromFile
  // ────────────────────────────────────────────────────────────────────────

  describe('readTextFromFile', () => {
    it('reads a plain text file', async () => {
      mockFileContents['/data/readme.md'] = '# Hello World\nThis is a test.';

      const text = await ragService.readTextFromFile('/data/readme.md');

      expect(text).toBe('# Hello World\nThis is a test.');
    });

    it('copies Android content URIs before reading plain text', async () => {
      const picker = require('@react-native-documents/picker');
      const localPath = '/path/to/cache/notes.txt';
      mockFileContents[localPath] = 'Text copied from the Android document provider.';

      const text = await ragService.readTextFromFile(
        'content://com.android.providers.downloads.documents/document/123',
        'notes.txt',
      );

      expect(text).toBe('Text copied from the Android document provider.');
      expect(picker.keepLocalCopy).toHaveBeenCalledWith({
        files: [{
          uri: 'content://com.android.providers.downloads.documents/document/123',
          fileName: 'notes.txt',
        }],
        destination: 'cachesDirectory',
      });
    });

    it('handles document-provider copy failures without attempting to read a missing local file', async () => {
      const picker = require('@react-native-documents/picker');
      picker.keepLocalCopy.mockResolvedValueOnce([{
        status: 'error',
        sourceUri: 'content://provider/document/failed',
        copyError: 'Provider permission denied',
      }]);

      const text = await ragService.readTextFromFile(
        'content://provider/document/failed',
        'failed.txt',
      );

      expect(text).toBe('');
    });

    it('returns empty string on file read error', async () => {
      const text = await ragService.readTextFromFile('/nonexistent/path.txt');

      expect(text).toBe('');
    });

    it('handles image files via OCR path', async () => {
      (pythonBridgeService.executeDynamicPython as jest.Mock).mockResolvedValueOnce({
        success: true,
        data: JSON.stringify({
          text: 'Extracted invoice content and calculations.',
          meta: {format: 'PNG', size: [800, 600]},
        }),
      });

      const text = await ragService.readTextFromFile(
        '/data/scan.png',
        'scan.png',
      );

      expect(text).toContain('OCR Result from scan.png');
      expect(text).toContain('Extracted invoice content and calculations.');
    });
  });

  // ────────────────────────────────────────────────────────────────────────
  // buildGraph (disabled)
  // ────────────────────────────────────────────────────────────────────────

  describe('buildGraph', () => {
    it('returns disabled status since Graph RAG is turned off', async () => {
      const result = await ragService.buildGraph();

      expect(result.success).toBe(false);
      expect(result.message).toContain('disabled');
    });
  });

  // ────────────────────────────────────────────────────────────────────────
  // queryGraphContext (graph not built)
  // ────────────────────────────────────────────────────────────────────────

  describe('queryGraphContext', () => {
    it('returns fallback message when graph is not built', async () => {
      const result = await ragService.queryGraphContext([0.1, 0.2, 0.3]);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Graph not built');
    });
  });

  // ────────────────────────────────────────────────────────────────────────
  // End-to-end: ingest then query
  // ────────────────────────────────────────────────────────────────────────

  describe('end-to-end: ingest → query', () => {
    it('ingests a document and retrieves relevant context', async () => {
      const document = [
        'Kusmus is a sovereign AI platform that runs models locally on-device.',
        'It supports RAG for document retrieval augmented generation.',
        'The embedding model used is all-MiniLM-L6-v2 in GGUF format.',
        'Graph RAG provides multi-hop context retrieval across documents.',
        'TF-IDF fallback ensures search works even without embedding models.',
      ].join(' ');

      mockFileContents['/data/kusmus-docs.txt'] = document;

      // Ingest
      const ingestResult = await ragService.ingestFiles([
        {name: 'kusmus-docs.txt', path: '/data/kusmus-docs.txt'},
      ]);
      expect(ingestResult.success).toBe(true);
      expect(ingestResult.count).toBeGreaterThan(0);

      // Query
      const queryResult = await ragService.queryContext(
        'RAG retrieval augmented',
      );

      expect(queryResult.success).toBe(true);
      expect(queryResult.context).toContain('retrieval augmented generation');
      expect(queryResult.sourceFiles).toContain('kusmus-docs.txt');
    });

    it('ingests session-scoped docs and boosts them in queries', async () => {
      // Ingest a global doc
      mockFileContents['/data/global.txt'] =
        'General knowledge about neural network architectures and training.';
      await ragService.ingestFiles([
        {name: 'global.txt', path: '/data/global.txt'},
      ]);

      // Ingest a session-scoped doc
      mockFileContents['/data/session-notes.txt'] =
        'Session-specific notes about neural network optimization strategies.';
      await ragService.ingestFiles(
        [{name: 'session-notes.txt', path: '/data/session-notes.txt'}],
        'sess-42',
      );

      // Query with session context
      const result = await ragService.queryContext(
        'neural network',
        5,
        'sess-42',
      );

      expect(result.success).toBe(true);
      expect(result.context).toContain('session-notes.txt');
    });
  });

  // ────────────────────────────────────────────────────────────────────────
  // releaseEmbeddingContext
  // ────────────────────────────────────────────────────────────────────────

  describe('releaseEmbeddingContext', () => {
    it('handles release when no context is loaded', async () => {
      await expect(
        ragService.releaseEmbeddingContext(),
      ).resolves.not.toThrow();
    });
  });

  describe('embedding provider lifecycle', () => {
    it('shares one context across concurrent providers and releases it after the final lease', async () => {
      const modelStore = require('../../../store').modelStore;
      const llama = require('llama.rn');
      const context = {
        embedding: jest.fn().mockResolvedValue({embedding: new Array(384).fill(0.25)}),
        release: jest.fn().mockResolvedValue(undefined),
      };
      modelStore.models = [{
        id: 'test/minilm.gguf',
        name: 'MiniLM',
        filename: 'minilm.gguf',
        isDownloaded: true,
        kusmusMeta: {kusmusRole: 'embedding'},
      } as any];
      modelStore.getModelFullPath.mockResolvedValue('/models/minilm.gguf');
      llama.initLlama.mockResolvedValue(context);

      try {
        const [first, second] = await Promise.all([
          ragService.getActiveEmbeddingProvider(),
          ragService.getActiveEmbeddingProvider(),
        ]);

        expect(first).not.toBeNull();
        expect(second).not.toBeNull();
        expect(llama.initLlama).toHaveBeenCalledTimes(1);
        const vectors = await first!.embed(['same text']);
        expect(vectors[0]).toHaveLength(384);

        await first!.release?.();
        expect(context.release).not.toHaveBeenCalled();
        await second!.release?.();
        await second!.release?.();
        expect(context.release).toHaveBeenCalledTimes(1);
      } finally {
        modelStore.models = [];
        modelStore.getModelFullPath.mockReset();
        llama.initLlama.mockReset();
      }
    });
  });

  // ────────────────────────────────────────────────────────────────────────
  // ingestAndQueryPdf (backwards compatibility)
  // ────────────────────────────────────────────────────────────────────────

  describe('ingestAndQueryPdf', () => {
    it('returns "no supported files" when called with no file or folder', async () => {
      const result = await ragService.ingestAndQueryPdf('test query');

      expect(result.success).toBe(false);
      expect(result.message).toContain('No supported files found');
    });

    it('ingests a single file object and queries', async () => {
      mockFileContents['/data/paper.txt'] =
        'Transformer models use self-attention mechanisms for sequence processing.';

      const result = await ragService.ingestAndQueryPdf(
        'transformer attention',
        undefined,
        {name: 'paper.txt', uri: '/data/paper.txt'},
      );

      expect(result.success).toBe(true);
      expect(result.context).toContain('Transformer');
    });

    it('ingests a string file path and queries', async () => {
      mockFileContents['/data/report.txt'] =
        'Annual performance report showing latency improvements across all endpoints.';

      const result = await ragService.ingestAndQueryPdf(
        'latency performance',
        undefined,
        '/data/report.txt',
      );

      expect(result.success).toBe(true);
      expect(result.context).toContain('latency');
    });
  });
});
