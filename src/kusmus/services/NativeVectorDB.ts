import {open, DB} from '@op-engineering/op-sqlite';

export interface VectorChunk {
  id: string;
  document_name: string;
  content_text: string;
  chunk_index: number;
}

export interface SearchResult {
  chunk: VectorChunk;
  /** Cosine distance from sqlite-vec. Valid range is 0 (identical) to 2 (opposite). */
  distance: number;
}

type VectorBatchItem = {
  id: string;
  documentName: string;
  contentText: string;
  chunkIndex: number;
  embedding: number[];
};

const VECTOR_DIMENSION = 384;
const VECTOR_TABLE = 'vss_chunks_cosine_v2';

class NativeVectorDB {
  private db: DB | null = null;
  private ready = false;

  constructor() {
    try {
      this.db = open({name: 'rag_index.sqlite'});
      this.initDB();
    } catch (error) {
      // RAG must remain usable through WatermelonDB + JS retrieval if the
      // optional native SQLite vector extension cannot be opened.
      console.warn('[NativeVectorDB] Native index unavailable; JS fallback remains active:', error);
    }
  }

  private initDB(): void {
    if (!this.db) return;
    try {
      this.db.executeSync(`
        CREATE TABLE IF NOT EXISTS chunks (
          id TEXT PRIMARY KEY,
          document_name TEXT NOT NULL,
          content_text TEXT NOT NULL,
          chunk_index INTEGER NOT NULL
        );
      `);

      // v2 is deliberately separate from the old default-L2 table. RAG
      // thresholds and ranking use cosine similarity, so L2 distances must
      // never be interpreted as cosine distances.
      this.db.executeSync(`
        CREATE VIRTUAL TABLE IF NOT EXISTS ${VECTOR_TABLE} USING vec0(
          embedding float[${VECTOR_DIMENSION}] distance_metric=cosine
        );
      `);

      // Migrate vectors already stored in the old L2 table. The vector values
      // themselves are metric-independent; only the index's distance metric
      // changes. Missing legacy table is expected on a fresh install.
      try {
        this.db.executeSync(`
          INSERT INTO ${VECTOR_TABLE}(rowid, embedding)
          SELECT old.rowid, old.embedding
          FROM vss_chunks old
          WHERE NOT EXISTS (
            SELECT 1 FROM ${VECTOR_TABLE} current WHERE current.rowid = old.rowid
          );
        `);
      } catch (migrationError) {
        console.info('[NativeVectorDB] No legacy vector index to migrate:', migrationError);
      }

      this.ready = true;
      console.log('[NativeVectorDB] Cosine vector index initialized.');
    } catch (error) {
      this.ready = false;
      console.warn('[NativeVectorDB] Native vector index initialization failed; JS fallback remains active:', error);
    }
  }

  public isAvailable(): boolean {
    return this.ready && this.db !== null;
  }

  private isValidVector(vector: number[]): boolean {
    return Array.isArray(vector) &&
      vector.length === VECTOR_DIMENSION &&
      vector.every(value => Number.isFinite(value));
  }

  public clearAll(): void {
    const db = this.db;
    if (!db) return;
    try {
      db.executeSync('DELETE FROM chunks;');
      if (this.ready) {
        db.executeSync(`DELETE FROM ${VECTOR_TABLE};`);
      }
      try {
        db.executeSync('DELETE FROM vss_chunks;');
      } catch {
        // Legacy index may not exist on a fresh installation.
      }
    } catch (error) {
      console.warn('[NativeVectorDB] Failed to clear native index:', error);
    }
  }

  /** Remove both metadata and vector rows for a document before it is re-indexed. */
  public async deleteDocument(documentName: string): Promise<void> {
    const db = this.db;
    if (!db) return;
    try {
      const existing = await db.execute(
        'SELECT rowid FROM chunks WHERE document_name = ?',
        [documentName],
      );
      for (const row of existing.rows || []) {
        const rowId = row.rowid;
        if (this.ready && rowId !== undefined && rowId !== null) {
          await db.execute(`DELETE FROM ${VECTOR_TABLE} WHERE rowid = ?`, [rowId]);
        }
        // Clean up the deprecated L2 table as well when it exists.
        try {
          if (rowId !== undefined && rowId !== null) {
            await db.execute('DELETE FROM vss_chunks WHERE rowid = ?', [rowId]);
          }
        } catch {
          // Legacy index may not exist.
        }
      }
      await db.execute('DELETE FROM chunks WHERE document_name = ?', [documentName]);
    } catch (error) {
      console.warn('[NativeVectorDB] Failed to delete document from native index:', error);
      // Do not throw: WatermelonDB remains the source of truth.
    }
  }

  public async insertChunk(
    id: string,
    documentName: string,
    contentText: string,
    chunkIndex: number,
    embedding: number[],
  ): Promise<void> {
    await this.insertChunksBatch([{
      id,
      documentName,
      contentText,
      chunkIndex,
      embedding,
    }]);
  }

  /**
   * Upsert vector rows transactionally. Invalid vectors are rejected as a
   * batch rather than silently creating an incomplete or misleading index.
   */
  public async insertChunksBatch(items: VectorBatchItem[]): Promise<void> {
    const db = this.db;
    if (!items || items.length === 0 || !db || !this.ready) return;

    const invalid = items.find(item => !this.isValidVector(item.embedding));
    if (invalid) {
      throw new Error(
        `[VectorDB] Every embedding must contain ${VECTOR_DIMENSION} finite numbers.`,
      );
    }

    try {
      await db.execute('BEGIN TRANSACTION;');
      for (const item of items) {
        await this.db.execute(
          `INSERT INTO chunks (id, document_name, content_text, chunk_index)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             document_name = excluded.document_name,
             content_text = excluded.content_text,
             chunk_index = excluded.chunk_index`,
          [item.id, item.documentName, item.contentText, item.chunkIndex],
        );

        const result = await this.db.execute(
          'SELECT rowid FROM chunks WHERE id = ?',
          [item.id],
        );
        const rowId = result.rows?.[0]?.rowid;
        if (rowId === undefined || rowId === null) {
          throw new Error(`[VectorDB] Could not resolve row ID for chunk ${item.id}.`);
        }

        // Replace the vector row explicitly; vec0 virtual tables do not
        // provide the same conflict semantics as ordinary SQLite tables.
        await this.db.execute(`DELETE FROM ${VECTOR_TABLE} WHERE rowid = ?`, [rowId]);
        await this.db.execute(
          `INSERT INTO ${VECTOR_TABLE}(rowid, embedding) VALUES (?, ?)`,
          [rowId, JSON.stringify(item.embedding)],
        );
      }
      await this.db.execute('COMMIT;');
    } catch (error) {
      try {
        await this.db.execute('ROLLBACK;');
      } catch {
        // Preserve the original transaction error.
      }
      console.warn('[NativeVectorDB] Vector batch failed and was rolled back:', error);
      throw error;
    }
  }

  public async searchSimilar(
    queryVector: number[],
    topK = 5,
    sessionId?: string,
  ): Promise<SearchResult[]> {
    const db = this.db;
    if (!db || !this.ready || !this.isValidVector(queryVector)) return [];

    const safeTopK = Math.max(1, Math.min(50, Math.floor(topK) || 5));
    const sql = sessionId
      ? `
        SELECT c.id, c.document_name, c.content_text, c.chunk_index, v.distance
        FROM ${VECTOR_TABLE} v
        JOIN chunks c ON c.rowid = v.rowid
        WHERE v.embedding MATCH ? AND k = ? AND c.document_name LIKE ? ESCAPE '!'
        ORDER BY v.distance
      `
      : `
        SELECT c.id, c.document_name, c.content_text, c.chunk_index, v.distance
        FROM ${VECTOR_TABLE} v
        JOIN chunks c ON c.rowid = v.rowid
        WHERE v.embedding MATCH ? AND k = ?
        ORDER BY v.distance
      `;

    // Escape SQL LIKE metacharacters in session IDs to avoid accidental
    // cross-session matches when an ID contains '%' or '_'.
    const escapedSessionId = sessionId
      ? sessionId.replace(/[!%_]/g, '!$&')
      : undefined;
    const params = sessionId
      ? [JSON.stringify(queryVector), safeTopK, `${escapedSessionId}:%`]
      : [JSON.stringify(queryVector), safeTopK];

    try {
      const result = await db.execute(sql, params);
      const matches: SearchResult[] = [];
      for (const row of result.rows || []) {
        const distance = Number(row.distance);
        if (!Number.isFinite(distance) || distance < 0 || distance > 2) continue;
        matches.push({
          chunk: {
            id: String(row.id),
            document_name: String(row.document_name),
            content_text: String(row.content_text),
            chunk_index: Number(row.chunk_index),
          },
          distance,
        });
      }
      return matches;
    } catch (error) {
      console.warn('[NativeVectorDB] Cosine search failed; caller should use JS fallback:', error);
      return [];
    }
  }

  public async getMetrics(): Promise<{vectorCount: number; dbSizeBytes: number}> {
    const db = this.db;
    if (!db) return {vectorCount: 0, dbSizeBytes: 0};
    try {
      const countResult = await db.execute(`SELECT COUNT(*) as count FROM ${VECTOR_TABLE};`);
      const vectorCount = Number(countResult.rows?.[0]?.count) || 0;
      const sizeResult = await db.execute(
        'SELECT SUM(LENGTH(content_text)) as total_text FROM chunks;',
      );
      const totalTextBytes = Number(sizeResult.rows?.[0]?.total_text) || 0;
      return {
        vectorCount,
        dbSizeBytes: totalTextBytes + vectorCount * VECTOR_DIMENSION * 4,
      };
    } catch (error) {
      console.warn('[NativeVectorDB] Metrics unavailable:', error);
      return {vectorCount: 0, dbSizeBytes: 0};
    }
  }

  public async getIndexedDocuments(): Promise<Array<{name: string; chunkCount: number}>> {
    const db = this.db;
    if (!db) return [];
    try {
      const result = await db.execute(
        `SELECT c.document_name, COUNT(v.rowid) as chunk_count
         FROM chunks c
         JOIN ${VECTOR_TABLE} v ON v.rowid = c.rowid
         GROUP BY c.document_name;`,
      );
      return (result.rows || []).map(row => ({
        name: String(row.document_name),
        chunkCount: Number(row.chunk_count) || 0,
      }));
    } catch (error) {
      console.warn('[NativeVectorDB] Indexed document metrics unavailable:', error);
      return [];
    }
  }
}

export const nativeVectorDB = new NativeVectorDB();
