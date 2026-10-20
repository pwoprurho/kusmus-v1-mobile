import { open, DB } from '@op-engineering/op-sqlite';

export interface VectorChunk {
  id: string;
  document_name: string;
  content_text: string;
  chunk_index: number;
}

export interface SearchResult {
  chunk: VectorChunk;
  distance: number;
}

class NativeVectorDB {
  private db: DB;

  constructor() {
    this.db = open({ name: 'rag_index.sqlite' });
    this.initDB();
  }

  private initDB() {
    try {
      // Create standard table for storing text metadata
      this.db.executeSync(`
        CREATE TABLE IF NOT EXISTS chunks (
          id TEXT PRIMARY KEY,
          document_name TEXT,
          content_text TEXT,
          chunk_index INTEGER
        );
      `);

      // Create the sqlite-vec virtual table, strictly locked to 384 dimensions for Local models
      this.db.executeSync(`
        CREATE VIRTUAL TABLE IF NOT EXISTS vss_chunks USING vec0(
          embedding float[384]
        );
      `);
      
      console.log('[NativeVectorDB] Initialized successfully.');
    } catch (e) {
      console.warn('[NativeVectorDB] Initialization failed (is sqlite-vss linked?):', e);
    }
  }

  /**
   * Clears all stored chunks. Useful if switching embedding models.
   */
  public clearAll() {
    this.db.executeSync('DELETE FROM chunks;');
    this.db.executeSync('DELETE FROM vss_chunks;');
  }

  /**
   * Inserts a single text chunk and its vector into the database.
   */
  public async insertChunk(
    id: string,
    documentName: string,
    contentText: string,
    chunkIndex: number,
    embedding: number[]
  ) {
    if (embedding.length !== 384) {
      throw new Error(`[VectorDB] Expected 384 dimensions, got ${embedding.length}. Local model required.`);
    }

    // Insert metadata
    await this.db.execute(
      `INSERT OR REPLACE INTO chunks (id, document_name, content_text, chunk_index) VALUES (?, ?, ?, ?)`,
      [id, documentName, contentText, chunkIndex]
    );

    // Retrieve the sqlite autoincrement rowid to link with the vss table
    const result = await this.db.execute(`SELECT rowid FROM chunks WHERE id = ?`, [id]);
    if (result.rows && result.rows.length > 0) {
      const rowid = result.rows[0].rowid;

      // Insert vector into sqlite-vss virtual table
      await this.db.execute(
        `INSERT OR REPLACE INTO vss_chunks (rowid, embedding) VALUES (?, ?)`,
        [rowid, JSON.stringify(embedding)]
      );
    }
  }

  /**
   * Inserts a batch of text chunks and vectors inside a single transaction.
   * Greatly reduces disk I/O overhead on large documents.
   */
  public async insertChunksBatch(
    items: Array<{
      id: string;
      documentName: string;
      contentText: string;
      chunkIndex: number;
      embedding: number[];
    }>
  ): Promise<void> {
    if (!items || items.length === 0) return;

    try {
      await this.db.execute('BEGIN TRANSACTION;');

      for (const item of items) {
        if (item.embedding.length !== 384) continue;

        await this.db.execute(
          `INSERT OR REPLACE INTO chunks (id, document_name, content_text, chunk_index) VALUES (?, ?, ?, ?)`,
          [item.id, item.documentName, item.contentText, item.chunkIndex]
        );

        const result = await this.db.execute(`SELECT rowid FROM chunks WHERE id = ?`, [item.id]);
        if (result.rows && result.rows.length > 0) {
          const rowid = result.rows[0].rowid;
          await this.db.execute(
            `INSERT OR REPLACE INTO vss_chunks (rowid, embedding) VALUES (?, ?)`,
            [rowid, JSON.stringify(item.embedding)]
          );
        }
      }

      await this.db.execute('COMMIT;');
    } catch (e) {
      try {
        await this.db.execute('ROLLBACK;');
      } catch {}
      console.warn('[NativeVectorDB] insertChunksBatch failed, rolled back:', e);
      throw e;
    }
  }

  /**
   * Searches the database for the most similar chunks natively via C++.
   * Optionally filters by document name / sessionId.
   */
  public async searchSimilar(
    queryVector: number[],
    topK: number = 5,
    sessionId?: string
  ): Promise<SearchResult[]> {
    if (queryVector.length !== 384) {
      throw new Error(`[VectorDB] Expected 384 dimensions for search, got ${queryVector.length}.`);
    }

    // Native cosine similarity search via sqlite-vec
    // vec0 calculates distance natively using MATCH
    let sql: string;
    let params: any[];

    if (sessionId) {
      sql = `
        SELECT c.id, c.document_name, c.content_text, c.chunk_index, v.distance
        FROM vss_chunks v
        JOIN chunks c ON c.rowid = v.rowid
        WHERE v.embedding MATCH ? AND c.document_name LIKE ?
        ORDER BY v.distance
        LIMIT ?
      `;
      params = [JSON.stringify(queryVector), `${sessionId}:%`, topK];
    } else {
      sql = `
        SELECT c.id, c.document_name, c.content_text, c.chunk_index, v.distance
        FROM vss_chunks v
        JOIN chunks c ON c.rowid = v.rowid
        WHERE v.embedding MATCH ?
        ORDER BY v.distance
        LIMIT ?
      `;
      params = [JSON.stringify(queryVector), topK];
    }

    try {
      const result = await this.db.execute(sql, params);
      const matches: SearchResult[] = [];
      
      if (result.rows) {
        for (let i = 0; i < result.rows.length; i++) {
          const row = result.rows[i];
          matches.push({
            chunk: {
              id: row.id as string,
              document_name: row.document_name as string,
              content_text: row.content_text as string,
              chunk_index: row.chunk_index as number,
            },
            // SQLite-vss returns 'distance'. Cosine similarity is roughly 1 - distance.
            distance: row.distance as number
          });
        }
      }
      return matches;
    } catch (e) {
      console.error('[NativeVectorDB] Search failed (Native extension missing?):', e);
      return [];
    }
  }

  /**
   * Retrieves real metrics for storage and vector count.
   */
  public async getMetrics(): Promise<{ vectorCount: number; dbSizeBytes: number }> {
    try {
      const countResult = await this.db.execute('SELECT COUNT(*) as count FROM chunks;');
      const count = (countResult.rows && countResult.rows.length > 0)
        ? (countResult.rows[0].count as number) || 0
        : 0;

      // Approximate DB footprint: metadata text + 384 float32 vector (~1.5KB per embedding)
      const sizeResult = await this.db.execute('SELECT SUM(LENGTH(content_text)) as total_text FROM chunks;');
      const totalTextBytes = (sizeResult.rows && sizeResult.rows.length > 0)
        ? (sizeResult.rows[0].total_text as number) || 0
        : 0;

      const vectorSizeBytes = count * 384 * 4; // 384 floats * 4 bytes
      const dbSizeBytes = totalTextBytes + vectorSizeBytes;

      return {
        vectorCount: count,
        dbSizeBytes,
      };
    } catch (e) {
      console.warn('[NativeVectorDB] getMetrics failed:', e);
      return { vectorCount: 0, dbSizeBytes: 0 };
    }
  }

  /**
   * Retrieves list of distinct indexed document names and their chunk counts.
   */
  public async getIndexedDocuments(): Promise<Array<{ name: string; chunkCount: number }>> {
    try {
      const result = await this.db.execute(
        'SELECT document_name, COUNT(*) as chunk_count FROM chunks GROUP BY document_name;'
      );
      const docs: Array<{ name: string; chunkCount: number }> = [];
      if (result.rows) {
        for (let i = 0; i < result.rows.length; i++) {
          const row = result.rows[i];
          docs.push({
            name: row.document_name as string,
            chunkCount: (row.chunk_count as number) || 0,
          });
        }
      }
      return docs;
    } catch (e) {
      console.warn('[NativeVectorDB] getIndexedDocuments failed:', e);
      return [];
    }
  }
}

export const nativeVectorDB = new NativeVectorDB();
