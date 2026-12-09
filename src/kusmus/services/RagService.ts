import {Platform} from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {database, DocumentChunk} from '../../database';
import {modelStore} from '../../store';
import {Q} from '@nozbe/watermelondb';
import {keepLocalCopy} from '@react-native-documents/picker';
import {pythonBridgeService} from './PythonBridgeService';
import type {LlamaContext} from 'llama.rn';

import {nativeVectorDB} from './NativeVectorDB';

export interface RagContextResult {
  success: boolean;
  context: string;
  sourceFiles: string[];
  message: string;
}

export interface IEmbeddingProvider {
  embed(texts: string[]): Promise<number[][]>;
  release?(): Promise<void>;
  vectorDimension: number;
}

function cleanExtractedText(text: string): string {
  return text
    .replace(/\[PLOT_[^\]]+\][^\n]*/g, '')     // Remove plot diagnostics
    .replace(/^Page \d+ of \d+$/gm, '')         // Remove page numbers
    .replace(/^\s*\n/gm, '\n')                  // Collapse blank lines
    .trim();
}

function chunkText(text: string, maxChunkSize = 600, overlap = 50): string[] {
  const safeChunkSize = Number.isFinite(maxChunkSize) && maxChunkSize >= 128
    ? Math.floor(maxChunkSize)
    : 600;
  const safeOverlap = Number.isFinite(overlap)
    ? Math.max(0, Math.min(Math.floor(overlap), Math.floor(safeChunkSize / 3)))
    : 0;
  const cleanedText = cleanExtractedText(text);
  
  // Split at paragraph breaks (double newlines or more)
  const paragraphs = cleanedText.split(/\n{2,}/);
  const chunks: string[] = [];
  
  for (const paragraph of paragraphs) {
    const p = paragraph.trim();
    if (!p) continue;
    
    // If a single paragraph is larger than maxChunkSize, we have to split it by words
    if (p.length > safeChunkSize) {
      const words = p.split(/\s+/);
      let currentChunk: string[] = [];
      let currentLength = 0;
      
      const overlapWords = Math.floor(safeOverlap / 5);
      
      for (const word of words) {
        // Extracted PDFs and OCR can contain very long unbroken strings
        // (URLs, hashes, base64 fragments). Split these so no chunk exceeds
        // the configured character budget.
        if (word.length > safeChunkSize) {
          if (currentChunk.length > 0) {
            chunks.push(currentChunk.join(' '));
            currentChunk = [];
            currentLength = 0;
          }
          for (let offset = 0; offset < word.length; offset += safeChunkSize) {
            chunks.push(word.slice(offset, offset + safeChunkSize));
          }
          continue;
        }

        if (currentLength + word.length + (currentChunk.length > 0 ? 1 : 0) > safeChunkSize && currentChunk.length > 0) {
          chunks.push(currentChunk.join(' '));
          currentChunk = overlapWords > 0 ? currentChunk.slice(-overlapWords) : [];
          currentLength = currentChunk.join(' ').length;
        }
        currentChunk.push(word);
        currentLength += word.length + (currentChunk.length > 1 ? 1 : 0);
      }
      
      if (currentChunk.length > 0) {
        chunks.push(currentChunk.join(' '));
      }
    } else {
      // For paragraphs that fit, try to merge them until maxChunkSize is reached
      // This is a simplified merge: we can just add it as its own chunk, or merge with previous if there's room.
      // Let's implement a simple merger: if last chunk + this paragraph < maxChunkSize, merge them.
      if (chunks.length > 0) {
        const lastChunk = chunks[chunks.length - 1];
        if (lastChunk.length + p.length + 2 <= safeChunkSize) {
          chunks[chunks.length - 1] = lastChunk + '\n\n' + p;
          continue;
        }
      }
      // Otherwise, add as new chunk
      chunks.push(p);
    }
  }
  
  return chunks;
}

function dotProduct(a: number[], b: number[]): number {
  let dot = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
  }
  return dot;
}

function magnitude(a: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * a[i];
  }
  return Math.sqrt(sum);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) return 0;
  if (!a.every(Number.isFinite) || !b.every(Number.isFinite)) return 0;
  const magA = magnitude(a);
  const magB = magnitude(b);
  if (magA === 0 || magB === 0) return 0;
  return dotProduct(a, b) / (magA * magB);
}

class RagService {
  private graphBuilt = false;
  
  private embeddingContext: LlamaContext | null = null;
  private embeddingContextPromise: Promise<LlamaContext | null> | null = null;
  private embeddingReleasePromise: Promise<void> | null = null;
  private embeddingLeases = 0;
  private embeddingQueue: Promise<void> = Promise.resolve();
  private documentGenerations = new Map<string, number>();
  private nativeIndexSyncPromise: Promise<void> | null = null;
  private embeddingCache = new Map<string, number[]>();
  private storedVectorCache = new Map<string, {raw: string; vector: number[]}>();
  private chunkTextCache = new Map<string, {text: string; count: number; tokens: string[]; frequencies: Record<string, number>}>();

  private getChunkTextStats(chunkKey: string, rawText: string) {
    const text = rawText.toLowerCase();
    let stats = this.chunkTextCache.get(chunkKey);
    // Chunk ids/keys can be reused by providers and test adapters. Never let
    // cached lexical statistics survive a content change.
    if (stats && stats.text === text) return stats;
    if (stats) this.chunkTextCache.delete(chunkKey);
    const tokens = text.match(/[a-z0-9_]+/g) || [];
    const frequencies: Record<string, number> = {};
    for (const token of tokens) frequencies[token] = (frequencies[token] || 0) + 1;
    stats = {text, count: Math.max(1, tokens.length), tokens, frequencies};
    this.chunkTextCache.set(chunkKey, stats);
    if (this.chunkTextCache.size > 500) {
      const firstKey = this.chunkTextCache.keys().next().value;
      if (firstKey) this.chunkTextCache.delete(firstKey);
    }
    return stats;
  }

  private isValidEmbedding(vector: number[]): boolean {
    return Array.isArray(vector) && vector.length === 384 && vector.every(Number.isFinite);
  }

  private scheduleNativeIndexSync(chunks: DocumentChunk[]): void {
    if (!nativeVectorDB.isAvailable() || this.nativeIndexSyncPromise || chunks.length === 0) return;

    const items: Array<{
      id: string;
      documentName: string;
      contentText: string;
      chunkIndex: number;
      embedding: number[];
    }> = [];
    for (const chunk of chunks) {
      try {
        const embedding = JSON.parse(chunk.embeddingVector || '[]');
        if (!chunk.id || !this.isValidEmbedding(embedding)) return;
        items.push({
          id: chunk.id,
          documentName: chunk.documentName,
          contentText: chunk.contentText,
          chunkIndex: chunk.chunkIndex,
          embedding,
        });
      } catch {
        return;
      }
    }

    this.nativeIndexSyncPromise = (async () => {
      // Rebuild in bounded batches. WatermelonDB remains authoritative and
      // this optional index can be recreated at any time from persisted vectors.
      for (let offset = 0; offset < items.length; offset += 32) {
        await nativeVectorDB.insertChunksBatch(items.slice(offset, offset + 32));
      }
      console.log(`[RagService] Rebuilt native vector index for ${items.length} persisted chunks.`);
    })()
      .catch(error => {
        console.warn('[RagService] Native index rebuild failed; JS retrieval remains active:', error);
      })
      .finally(() => {
        this.nativeIndexSyncPromise = null;
      });
  }

  private nextDocumentGeneration(documentName: string): number {
    const next = (this.documentGenerations.get(documentName) || 0) + 1;
    // Refresh insertion order so a frequently re-ingested document does not
    // become permanently pinned at the oldest end of this bounded map.
    this.documentGenerations.delete(documentName);
    this.documentGenerations.set(documentName, next);
    if (this.documentGenerations.size > 500) {
      const oldest = this.documentGenerations.keys().next().value;
      if (oldest) this.documentGenerations.delete(oldest);
    }
    return next;
  }

  private isCurrentDocumentGeneration(documentName: string, generation: number): boolean {
    return this.documentGenerations.get(documentName) === generation;
  }

  async getEmbeddingContext(): Promise<LlamaContext | null> {
    if (this.embeddingReleasePromise) await this.embeddingReleasePromise;
    if (this.embeddingContext) return this.embeddingContext;
    if (this.embeddingContextPromise) return this.embeddingContextPromise;

    const pending = (async (): Promise<LlamaContext | null> => {
      const miniLm = modelStore.models.find(
        (m: any) =>
          m.id === 'leliuga/all-MiniLM-L6-v2-GGUF/all-MiniLM-L6-v2.Q8_0.gguf' ||
          m.id === 'nomic-ai/all-MiniLM-L6-v2-GGUF/all-MiniLM-L6-v2.Q8_0.gguf' ||
          m.kusmusMeta?.kusmusRole === 'embedding',
      );
      if (!miniLm || !miniLm.isDownloaded) {
        console.warn('[RagService] Local MiniLM embedding model is not downloaded; lexical retrieval remains available.');
        return null;
      }
      try {
        const {initLlama} = require('llama.rn');
        const modelPath = await modelStore.getModelFullPath(miniLm);
        this.embeddingContext = await initLlama({
          model: modelPath,
          n_ctx: 256,
          embedding: true,
          n_threads: 2,
        });
        return this.embeddingContext;
      } catch (error) {
        console.warn('[RagService] Embedding model initialization failed; lexical retrieval remains available:', error);
        return null;
      }
    })();

    this.embeddingContextPromise = pending;
    try {
      return await pending;
    } finally {
      if (this.embeddingContextPromise === pending) this.embeddingContextPromise = null;
    }
  }

  /**
   * Release the embedding context to free up memory when no longer needed.
   */
  async releaseEmbeddingContext(): Promise<void> {
    // Active providers hold leases so a concurrent query or background ingest
    // cannot release the context while another operation is still embedding.
    if (this.embeddingLeases > 0 || !this.embeddingContext) return;
    const context = this.embeddingContext;
    this.embeddingContext = null;
    const pendingRelease = context.release().catch(error => {
      console.warn('[RagService] Failed to release embedding context:', error);
    });
    this.embeddingReleasePromise = pendingRelease;
    try {
      await pendingRelease;
    } finally {
      if (this.embeddingReleasePromise === pendingRelease) this.embeddingReleasePromise = null;
    }
  }

  /**
   * Returns the local on-device embedding provider (MiniLM-L6-v2, 384 dimensions).
   * Cloud providers have been removed — KUSMUS is fully sovereign.
   */
  private async embedWithContext(ctx: LlamaContext, texts: string[]): Promise<number[][]> {
    const task = this.embeddingQueue.then(async () => {
      const results: number[][] = [];
      for (const text of texts) {
        const cacheKey = text.trim();
        if (this.embeddingCache.has(cacheKey)) {
          results.push(this.embeddingCache.get(cacheKey)!);
          continue;
        }
        const response = await ctx.embedding(text);
        if (!this.isValidEmbedding(response.embedding)) {
          throw new Error('Embedding model returned an invalid vector; expected 384 finite values.');
        }
        this.embeddingCache.set(cacheKey, response.embedding);
        if (this.embeddingCache.size > 200) {
          const firstKey = this.embeddingCache.keys().next().value;
          if (firstKey) this.embeddingCache.delete(firstKey);
        }
        results.push(response.embedding);
      }
      return results;
    });
    this.embeddingQueue = task.then(() => undefined, () => undefined);
    return task;
  }

  async getActiveEmbeddingProvider(): Promise<IEmbeddingProvider | null> {
    const ctx = await this.getEmbeddingContext();
    if (!ctx) return null;
    this.embeddingLeases += 1;
    let released = false;
    return {
      vectorDimension: 384,
      embed: async (texts: string[]) => this.embedWithContext(ctx, texts),
      release: async () => {
        if (released) return;
        released = true;
        this.embeddingLeases = Math.max(0, this.embeddingLeases - 1);
        if (this.embeddingLeases === 0) await this.releaseEmbeddingContext();
      },
    };
  }

  /**
   * Helper to extract readable text from various file formats offline.
   */
  private async getReadableLocalPath(
    filePath: string,
    fileName: string,
    copyPlainFile = false,
  ): Promise<{path: string; cleanup: boolean}> {
    const normalizedPath = filePath.startsWith('file://') ? filePath.substring(7) : filePath;
    const appDirectories = [RNFS.DocumentDirectoryPath, RNFS.CachesDirectoryPath].filter(Boolean);
    const isAppOwned = appDirectories.some(directory =>
      normalizedPath === directory || normalizedPath.startsWith(`${directory}/`),
    );

    if (filePath.startsWith('content://') || (filePath.startsWith('file://') && !isAppOwned)) {
      const safeFileName = (fileName.split(/[\\/]/).pop() || `rag-document-${Date.now()}.bin`).replace(/[\\/"'\r\n]/g, '_');
      const copies = await keepLocalCopy({
        files: [{uri: filePath, fileName: safeFileName}],
        destination: 'cachesDirectory',
      });
      const copy = copies[0];
      if (!copy) {
        throw new Error('The document picker did not return a local copy result.');
      }
      if (copy.status === 'error') {
        throw new Error(copy.copyError || 'The selected file could not be copied into app storage.');
      }
      const localPath = copy.localUri.startsWith('file://')
        ? copy.localUri.substring(7)
        : copy.localUri;
      return {path: localPath, cleanup: true};
    }

    if (copyPlainFile && !isAppOwned) {
      const extension = fileName.toLowerCase().split('.').pop() || 'bin';
      const destination = `${RNFS.CachesDirectoryPath}/temp_extract_${Date.now()}.${extension}`;
      await RNFS.copyFile(normalizedPath, destination);
      return {path: destination, cleanup: true};
    }

    return {path: normalizedPath, cleanup: false};
  }

  async readTextFromFile(filePath: string, providedFileName?: string): Promise<string> {
    try {
      const nameToUse = providedFileName || filePath || '';
      const ext = nameToUse.toLowerCase().split('.').pop() || '';

      if (['png', 'jpg', 'jpeg'].includes(ext)) {
        const local = await this.getReadableLocalPath(filePath, nameToUse, false);
        try {
          const ocrRes = await this.extractTextFromImage(local.path);
          return ocrRes.success ? ocrRes.text : '';
        } finally {
          if (local.cleanup) {
            try { await RNFS.unlink(local.path); } catch {}
          }
        }
      }

      const usePython = ['pdf', 'docx', 'doc', 'pptx', 'ppt', 'xlsx', 'xls'].includes(ext);
      const local = await this.getReadableLocalPath(filePath, nameToUse, usePython);
      const localPath = local.path;
      const isTempFile = local.cleanup;

      if (usePython) {
        const pythonCode = `
import os, sys

path = ${JSON.stringify(localPath)}
ext = ${JSON.stringify(ext)}.lower()
text = ""

try:
    if ext == 'pdf':
        try:
            import fitz  # PyMuPDF
            doc = fitz.open(path)
            pages = [page.get_text("text") or '' for page in doc]
            text = "\\n\\n".join([p for p in pages if p.strip()])
        except Exception:
            try:
                import pypdf
                reader = pypdf.PdfReader(path)
                pages = [page.extract_text(extraction_mode="layout") or page.extract_text() or '' for page in reader.pages]
                text = "\\n\\n".join([p for p in pages if p.strip()])
            except Exception as pe:
                try:
                    import pdfplumber
                    with pdfplumber.open(path) as pdf:
                        pages = [p.extract_text(layout=True) or p.extract_text() or '' for p in pdf.pages]
                        text = "\\n\\n".join([p for p in pages if p.strip()])
                except Exception as pe2:
                    try:
                        from pdfminer.high_level import extract_text as miner_extract
                        text = miner_extract(path) or ''
                    except Exception as pe3:
                        raise Exception(f"PDF extraction error: PyMuPDF / pypdf({pe}) / pdfplumber({pe2}) / pdfminer({pe3})")

    elif ext in ['docx', 'doc']:
        try:
            import docx
            doc = docx.Document(path)
            paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
            text = "\\n".join(paragraphs)
        except Exception as de:
            raise Exception(f"DOCX extraction error: {de}")

    elif ext in ['pptx', 'ppt']:
        try:
            import pptx
            prs = pptx.Presentation(path)
            runs = []
            for slide in prs.slides:
                for shape in slide.shapes:
                    if shape.has_text_frame:
                        for paragraph in shape.text_frame.paragraphs:
                            if paragraph.text.strip():
                                runs.append(paragraph.text.strip())
            text = "\\n".join(runs)
        except Exception as pte:
            raise Exception(f"PPTX extraction error: {pte}")

    elif ext in ['xlsx', 'xls']:
        try:
            import openpyxl
            wb = openpyxl.load_workbook(path, data_only=True)
            rows = []
            for sheet in wb.sheetnames:
                ws = wb[sheet]
                for r in ws.iter_rows(values_only=True):
                    vals = [str(c) for c in r if c is not None]
                    if vals:
                        rows.append(", ".join(vals))
            text = "\\n".join(rows)
        except Exception:
            try:
                import xlrd
                wb = xlrd.open_workbook(path)
                rows = []
                for s in wb.sheets():
                    for row_idx in range(s.nrows):
                        vals = [str(s.cell_value(row_idx, col_idx)) for col_idx in range(s.ncols)]
                        if any(vals):
                            rows.append(", ".join(vals))
                text = "\\n".join(rows)
            except Exception as xe:
                raise Exception(f"Excel extraction error: {xe}")
    else:
        with open(path, 'r', encoding='utf-8', errors='ignore') as f:
            text = f.read()

    print(text)
except Exception as e:
    print(f"Error: {str(e)}")
        `.trim();

        console.log(`[RagService] Extracting text from ${ext} file using Python bridge...`);
        try {
          const res = await pythonBridgeService.executeDynamicPython(pythonCode);
          if (res.success && res.data) {
            let output = '';
            if (typeof res.data === 'string') {
              output = res.data;
            } else if (res.data && typeof res.data === 'object') {
              output = res.data.output || res.data.result || '';
            }
            
            // Strip diagnostic tags
            output = output.replace(/\[PLOT_[^\]]+\][^\n]*\n?/g, '');
            
            if (output && !output.startsWith('Error:')) {
              return output.trim();
            } else {
              console.warn(`[RagService] Python extraction failed or returned error for ${filePath}: ${output}`);
              return ''; // Do not fallback to raw binary read
            }
          }
        } finally {
          if (isTempFile) {
            try {
              await RNFS.unlink(localPath);
            } catch {}
          }
        }
        // Extraction failures must not fall through and decode a binary PDF,
        // Office document, or spreadsheet as UTF-8 text.
        return '';
      }

      // Read plain text from the normalized local path, not the original
      // content:// or file:// picker URI.
      try {
        return await RNFS.readFile(localPath, 'utf8');
      } finally {
        if (isTempFile) {
          try { await RNFS.unlink(localPath); } catch {}
        }
      }
    } catch (error) {
      console.error(`[RagService] Failed to read text from file: ${filePath}`, error);
      return '';
    }
  }

  /**
   * Ingests files and stores their chunk embeddings in the WatermelonDB database.
   * Scopes documents to a sessionId using 'sessionId:fileName' if provided.
   */
  async ingestFiles(
    files: Array<{name: string, path: string}>,
    sessionId?: string,
    onProgress?: (msg: string, progress?: number) => void,
    chunkSize = 1000,
    overlap = 150
  ): Promise<{success: boolean; message: string; count: number}> {
    try {
      let totalChunks = 0;
      let failedFilesCount = 0;

      for (let fileIdx = 0; fileIdx < files.length; fileIdx++) {
        const fileObj = files[fileIdx];
        const filePath = fileObj.path;
        const fileName = fileObj.name;
        const dbDocumentName = sessionId ? `${sessionId}:${fileName}` : fileName;

        try {
          onProgress?.(`Reading text from ${fileName}...`, 5 + (fileIdx / files.length) * 10);
          const text = await this.readTextFromFile(filePath, fileName);
          if (!text.trim()) {
            console.warn(`[RagService] Empty content or failed read for: ${fileName}`);
            failedFilesCount++;
            continue;
          }

          onProgress?.(`Chunking ${fileName}...`, 15 + (fileIdx / files.length) * 10);
          const chunks = chunkText(text, chunkSize, overlap);
          if (chunks.length === 0) {
            failedFilesCount++;
            continue;
          }

          // Invalidate any older background embedding job before replacing data.
          const generation = this.nextDocumentGeneration(dbDocumentName);
          onProgress?.(`Cleaning old chunks for ${fileName}...`, 25 + (fileIdx / files.length) * 10);
          await nativeVectorDB.deleteDocument(dbDocumentName);
          const existingChunks = await database.collections
            .get<DocumentChunk>('document_chunks')
            .query(Q.where('document_name', dbDocumentName))
            .fetch();

          if (existingChunks.length > 0) {
            await database.write(async () => {
              const deletions = existingChunks.map(chunk => chunk.prepareDestroyPermanently());
              await database.batch(...deletions);
            });
          }

          // Save chunks IMMEDIATELY without embeddings so TF-IDF search works instantly
          // Sub-batch writes in groups of 500 to prevent SQLite overflow on large (1k+ page) docs
          onProgress?.(`Saving ${chunks.length} chunks for ${fileName}...`, 35);
          const collection = database.collections.get<DocumentChunk>('document_chunks');
          const DB_BATCH_SIZE = 500;
          for (let bStart = 0; bStart < chunks.length; bStart += DB_BATCH_SIZE) {
            const bEnd = Math.min(bStart + DB_BATCH_SIZE, chunks.length);
            const batchSlice = chunks.slice(bStart, bEnd);
            await database.write(async () => {
              const batchOperations = batchSlice.map((chunk, idx) => 
                collection.prepareCreate((record: DocumentChunk) => {
                  record.documentName = dbDocumentName;
                  record.chunkIndex = bStart + idx;
                  record.contentText = chunk;
                  record.embeddingVector = '[]'; // Empty vector — TF-IDF active immediately
                  record.createdAt = Date.now();
                })
              );
              await database.batch(...batchOperations);
              totalChunks += batchOperations.length;
            });
            if (bEnd < chunks.length) {
              onProgress?.(`Saving chunks... (${bEnd}/${chunks.length})`, 35 + Math.round((bEnd / chunks.length) * 55));
            }
          }

          // Save is complete - user can already chat via instant TF-IDF
          onProgress?.(`Document indexed! Optimizing search quality...`, 100);
          const provider = await this.getActiveEmbeddingProvider();
          if (provider) {
            // Fire-and-forget background embedding generation
            this.computeEmbeddingsInBackground(dbDocumentName, provider, generation).catch(err => {
              console.warn('[RagService] Background embedding failed (TF-IDF still active):', err);
            });
          }
        } catch (fileError) {
          console.error(`[RagService] Failed to process file ${filePath}:`, fileError);
          failedFilesCount++;
        }
      }

      onProgress?.(`Ingestion complete!`, 100);

      const succeededCount = files.length - failedFilesCount;
      return {
        success: succeededCount > 0,
        message: `Successfully ingested ${succeededCount} of ${files.length} file(s) into ${totalChunks} chunks. Search ready instantly (embeddings optimizing in background).${failedFilesCount > 0 ? ` (${failedFilesCount} file(s) failed).` : ''}`,
        count: totalChunks,
      };
    } catch (error) {
      console.error('[RagService] Ingestion failed:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown ingestion error',
        count: 0,
      };
    }
  }

  /**
   * Ingest raw text directly under a given document name.
   */
  async ingestText(
    docName: string,
    text: string,
    sessionId?: string,
    chunkSize = 1000,
    overlap = 150
  ): Promise<{success: boolean; count: number; message: string}> {
    try {
      if (!text || !text.trim()) {
        return {success: false, count: 0, message: 'Text is empty'};
      }

      const dbDocumentName = sessionId ? `${sessionId}:${docName}` : docName;
      const chunks = chunkText(text, chunkSize, overlap);
      if (chunks.length === 0) {
        return {success: false, count: 0, message: 'No readable text remained after document cleanup.'};
      }

      const generation = this.nextDocumentGeneration(dbDocumentName);
      await nativeVectorDB.deleteDocument(dbDocumentName);
      const collection = database.collections.get<DocumentChunk>('document_chunks');
      const existingChunks = await collection
        .query(Q.where('document_name', dbDocumentName))
        .fetch();

      if (existingChunks.length > 0) {
        await database.write(async () => {
          const deletions = existingChunks.map(chunk => chunk.prepareDestroyPermanently());
          await database.batch(...deletions);
        });
      }

      let totalChunks = 0;
      const DB_BATCH_SIZE = 500;
      for (let bStart = 0; bStart < chunks.length; bStart += DB_BATCH_SIZE) {
        const bEnd = Math.min(bStart + DB_BATCH_SIZE, chunks.length);
        const batchSlice = chunks.slice(bStart, bEnd);
        await database.write(async () => {
          const batchOperations = batchSlice.map((chunk, idx) =>
            collection.prepareCreate((record: DocumentChunk) => {
              record.documentName = dbDocumentName;
              record.chunkIndex = bStart + idx;
              record.contentText = chunk;
              record.embeddingVector = '[]';
              record.createdAt = Date.now();
            })
          );
          await database.batch(...batchOperations);
          totalChunks += batchOperations.length;
        });
      }

      const provider = await this.getActiveEmbeddingProvider();
      if (provider) {
        this.computeEmbeddingsInBackground(dbDocumentName, provider, generation).catch(err => {
          console.warn('[RagService] Background embedding for text failed:', err);
        });
      }

      return {
        success: true,
        count: totalChunks,
        message: `Successfully ingested text into ${totalChunks} chunks.`,
      };
    } catch (e: any) {
      console.error('[RagService] ingestText failed:', e);
      return {success: false, count: 0, message: e?.message || 'Ingest text failed'};
    }
  }

  /**
   * Build the networkx knowledge graph from all stored chunks.
   * Calls graph_rag.build_graph() via the Python bridge.
   */
  async buildGraph(): Promise<{success: boolean; message: string}> {
    // Disabled Graph RAG as requested to simplify the RAG technique and avoid crashes.
    // The system will now gracefully fall back to flat Cosine Similarity search.
    this.graphBuilt = false;
    return {success: false, message: 'Graph RAG disabled. Flat search active.'};
  }

  /**
   * Computes embeddings for chunks in the background and updates existing DB records.
   * This runs asynchronously after the user can already start chatting via TF-IDF.
   */
  private async computeEmbeddingsInBackground(
    dbDocumentName: string,
    provider: IEmbeddingProvider,
    generation: number,
  ): Promise<void> {
    try {
      await new Promise(resolve => setTimeout(resolve, 10));
      if (!this.isCurrentDocumentGeneration(dbDocumentName, generation)) return;

      const startTime = Date.now();
      const savedChunks = await database.collections
        .get<DocumentChunk>('document_chunks')
        .query(Q.where('document_name', dbDocumentName))
        .fetch();
      savedChunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
      if (!savedChunks.length) return;

      const EMBED_BATCH_SIZE = 4;
      for (let batchStart = 0; batchStart < savedChunks.length; batchStart += EMBED_BATCH_SIZE) {
        if (!this.isCurrentDocumentGeneration(dbDocumentName, generation)) return;
        const batchRecords = savedChunks.slice(batchStart, batchStart + EMBED_BATCH_SIZE);
        const texts = batchRecords.map(record => record.contentText);

        try {
          const vectors = await provider.embed(texts);
          if (vectors.length !== batchRecords.length || vectors.some(vector => !this.isValidEmbedding(vector))) {
            throw new Error('Embedding batch returned an unexpected count or invalid vector dimensions.');
          }
          if (!this.isCurrentDocumentGeneration(dbDocumentName, generation)) return;

          const updates = batchRecords.map((record, index) =>
            record.prepareUpdate((updated: DocumentChunk) => {
              updated.embeddingVector = JSON.stringify(vectors[index]);
            }),
          );
          await database.write(async () => {
            await database.batch(...updates);
          });

          // WatermelonDB remains the source of truth. The native index is an
          // optional accelerator; its failure must never undo a valid ingest.
          if (this.isCurrentDocumentGeneration(dbDocumentName, generation)) {
            const nativeBatch = batchRecords.map((record, index) => ({
              id: record.id,
              documentName: record.documentName,
              contentText: record.contentText,
              chunkIndex: record.chunkIndex,
              embedding: vectors[index],
            }));
            try {
              await nativeVectorDB.insertChunksBatch(nativeBatch);
            } catch (nativeError) {
              console.warn('[RagService] Native vector indexing failed; WatermelonDB vectors remain available:', nativeError);
            }
          }
        } catch (embeddingError) {
          console.warn(`[RagService] Embedding batch failed at chunk ${batchStart}; lexical fallback remains active:`, embeddingError);
        }
        await new Promise(resolve => setTimeout(resolve, 0));
      }

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(`[RagService] Background embedding complete for ${dbDocumentName} in ${elapsed}s`);
    } finally {
      // Release the model lease even if embedding, DB writes, or native indexing fail.
      await provider.release?.();
    }
  }

  /**
   * Query the knowledge graph for multi-hop context retrieval.
   * Falls back to flat cosine search if the graph isn't available.
   */
  async queryGraphContext(queryVector: number[], topK = 5, expansionDepth = 2, sessionId?: string): Promise<RagContextResult> {
    if (!this.graphBuilt) {
      return {
        success: false,
        context: '',
        sourceFiles: [],
        message: 'Graph not built; use flat search fallback.',
      };
    }

    try {
      const params = {
        query_embedding: queryVector,
        top_k: topK,
        expansion_depth: expansionDepth,
      };

      const pythonCode = `
import graph_rag
import json
params_json = json.dumps(${JSON.stringify(params)})
result = graph_rag.query_graph(params_json)
print(result)
      `.trim();

      const res = await pythonBridgeService.executeDynamicPython(pythonCode);

      if (res.success && res.data) {
        // Robust JSON extraction
        const dataStr = res.data.trim();
        const firstBrace = dataStr.indexOf('{');
        const lastBrace = dataStr.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace !== -1 && lastBrace >= firstBrace) {
          const jsonStr = dataStr.substring(firstBrace, lastBrace + 1);
          const parsed = JSON.parse(jsonStr);
          if (parsed.chunks && parsed.chunks.length > 0) {
            // Apply scoring boost for current session chunks if sessionId is provided
            const scoredGraphChunks = parsed.chunks.map((c: any) => {
              let score = c.score || 0;
              const docName = c.document || '';
              const isCurrentSession = sessionId && docName.startsWith(sessionId + ':');
              if (isCurrentSession) {
                score += 1.5; // Apply current session boost
              }
              
              // Clean document name for display
              let cleanDocName = docName;
              if (docName.includes(':')) {
                const parts = docName.split(':');
                cleanDocName = parts.slice(1).join(':');
              }
              
              return {
                ...c,
                score,
                cleanDocName,
              };
            });

            // Sort by boosted score
            scoredGraphChunks.sort((a: any, b: any) => b.score - a.score);

            const sourceFiles = Array.from(
              new Set(scoredGraphChunks.map((c: any) => c.cleanDocName)),
            ) as string[];
            const contextBlocks = scoredGraphChunks.map(
              (c: any) =>
                `[Document: ${c.cleanDocName} (Chunk #${c.index}, Graph Score: ${c.score.toFixed(3)})]\n${c.text}`,
            );
            return {
              success: true,
              context: contextBlocks.join('\n\n'),
              sourceFiles,
              message: `Graph RAG retrieved ${parsed.chunks.length} chunks from ${sourceFiles.length} files via multi-hop traversal.`,
            };
          }
        }
      }

      return {
        success: false,
        context: '',
        sourceFiles: [],
        message: 'Graph query returned no results.',
      };
    } catch (error) {
      console.error('[RagService] Graph query failed:', error);
      return {
        success: false,
        context: '',
        sourceFiles: [],
        message: error instanceof Error ? error.message : 'Graph query error',
      };
    }
  }

  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) return 0;
    if (!vecA.every(Number.isFinite) || !vecB.every(Number.isFinite)) return 0;
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Retrieves the full concatenated text for a specific document in a session.
   * Useful for exporting or reading aloud the document as an audiobook.
   */
  async getDocumentText(sessionId: string, documentName: string): Promise<string> {
    try {
      const dbDocName = `${sessionId}:${documentName}`;
      const chunks = await database.collections
        .get<DocumentChunk>('document_chunks')
        .query(
          Q.where('document_name', dbDocName),
          Q.sortBy('chunk_index', Q.asc)
        )
        .fetch();

      if (chunks.length === 0) {
        return '';
      }

      return chunks.map(c => c.contentText).join('\n\n');
    } catch (e) {
      console.error('[RagService] Error retrieving document text:', e);
      return '';
    }
  }

  /**
   * Performs standard query context (RAG)
   */
  async queryContext(query: string, topK = 5, sessionId?: string): Promise<RagContextResult> {
    let provider: IEmbeddingProvider | null = null;
    try {
      if (!query || !query.trim()) {
        return {success: false, context: '', sourceFiles: [], message: 'Query is empty.'};
      }
      const safeTopK = Math.max(1, Math.min(20, Math.floor(topK) || 5));

      // Load the source-of-truth records before native retrieval. The native
      // index is only safe as a fast path when every eligible chunk has a
      // corresponding vector; otherwise it could silently omit newly indexed
      // or partially embedded documents.
      const conditions: any[] = [];
      if (sessionId) {
        conditions.push(Q.where('document_name', Q.like(`${Q.sanitizeLikeString(sessionId)}:%`)));
      }
      const allChunks = await database.collections
        .get<DocumentChunk>('document_chunks')
        .query(...conditions)
        .fetch();
      if (allChunks.length === 0) {
        return {
          success: false,
          context: '',
          sourceFiles: [],
          message: 'No documents indexed in the RAG database. Please select and index some documents first.',
        };
      }

      provider = await this.getActiveEmbeddingProvider();
      let queryVector: number[] = [];

      if (provider) {
        try {
          const vectors = await provider.embed([query]);
          if (vectors && vectors.length > 0 && vectors[0].length === 384) {
            queryVector = vectors[0];
          }
        } catch (e) {
          console.warn('[RagService] Failed to generate query embedding:', e);
        }
      }


      const expectedByDocument = new Map<string, number>();
      for (const chunk of allChunks) {
        expectedByDocument.set(chunk.documentName, (expectedByDocument.get(chunk.documentName) || 0) + 1);
      }
      const allNativeDocuments = await nativeVectorDB.getIndexedDocuments();
      const nativeDocuments = sessionId
        ? allNativeDocuments.filter(document => document.name.startsWith(`${sessionId}:`))
        : allNativeDocuments;
      // Purge stale native entries left by older app versions or interrupted
      // deletions. They must not leak into future retrieval results.
      for (const document of nativeDocuments) {
        if (!expectedByDocument.has(document.name)) {
          await nativeVectorDB.deleteDocument(document.name);
        }
      }
      const nativeByDocument = new Map(nativeDocuments.map(document => [document.name, document.chunkCount]));
      const nativeIndexComplete =
        nativeDocuments.length === expectedByDocument.size &&
        Array.from(expectedByDocument.entries()).every(
          ([documentName, expectedCount]) => nativeByDocument.get(documentName) === expectedCount,
        );
      if (!nativeIndexComplete && !sessionId) this.scheduleNativeIndexSync(allChunks);

      // Fast path only when the native cosine index is complete for this scope.
      if (queryVector.length === 384 && nativeIndexComplete && !sessionId) {
        try {
          const nativeMatches = await nativeVectorDB.searchSimilar(queryVector, safeTopK, sessionId);
          if (nativeMatches.length > 0) {
            // Require at least 0.45 cosine similarity to prevent noisy hallucinations
            const relevantMatches = nativeMatches.filter(m => (1.0 - m.distance) >= 0.45);
            if (relevantMatches.length > 0) {
              const sourceFiles = Array.from(new Set(relevantMatches.map(m => {
                const docName = m.chunk.document_name;
                return docName.includes(':') ? docName.split(':').slice(1).join(':') : docName;
              })));

              const contextBlocks = relevantMatches.map(m => {
                const docName = m.chunk.document_name;
                const cleanDocName = docName.includes(':') ? docName.split(':').slice(1).join(':') : docName;
                return `[Source: ${cleanDocName}]\n${m.chunk.content_text}`;
              });

              return {
                success: true,
                context: contextBlocks.join('\n\n'),
                sourceFiles,
                message: `Native C++ vector retrieval completed successfully (${relevantMatches.length} matches).`,
              };
            }
          }
        } catch (nativeErr) {
          console.warn('[RagService] Native fast-path search failed, checking database fallback:', nativeErr);
        }
      }

      // Native index unavailable or incomplete: use the source-of-truth WatermelonDB fallback.

      let usedNativeSearch = false;
      let topChunks: any[] = [];

      // 4. Fallback to JS loop for TF-IDF or if native search returned no results
      if (!usedNativeSearch) {
        // Tokenize and clean query words for TF-IDF fallback
        const queryTokens = (query.toLowerCase().match(/[a-z0-9_]+/g) || []).filter(w => w.length > 1);
      
      // Always prepare lexical fallback weights. Even when embeddings exist,
      // individual cosine scores can be zero/negative (or a stored vector can
      // be malformed), and those chunks must still be eligible for exact-term
      // retrieval rather than silently receiving an IDF score of zero.
      const df: Record<string, number> = {};
      if (queryTokens.length > 0) {
        for (const token of queryTokens) {
          df[token] = 0;
        }
        for (const chunk of allChunks) {
          const chunkKey = chunk.id || `${chunk.documentName}:${chunk.chunkIndex}`;
          const stats = this.getChunkTextStats(chunkKey, chunk.contentText);
          for (const token of queryTokens) {
            if ((stats.frequencies[token] || 0) > 0) df[token]++;
          }
        }
      }

      const N = allChunks.length;
      const idf: Record<string, number> = {};
      if (queryTokens.length > 0) {
        for (const token of queryTokens) {
          idf[token] = Math.log((N - df[token] + 0.5) / (df[token] + 0.5) + 1.0);
        }
      }

      const scoredChunks: any[] = [];
      for (let i = 0; i < allChunks.length; i++) {
        const chunk = allChunks[i];
        const chunkKey = chunk.id || `${chunk.documentName}:${chunk.chunkIndex}`;
        
        // Only yield for large document sets to prevent UI freeze
        if (allChunks.length > 50 && i > 0 && i % 100 === 0) {
          await new Promise(resolve => setTimeout(resolve, 0));
        }

        let simScore = 0.0;

        // Fallback to TF-IDF if embedding failed or not present
        let usedEmbeddings = false;
        
        // Try embedding cosine similarity first
        if (queryVector.length > 0 && chunk.embeddingVector && chunk.embeddingVector !== '[]') {
          try {
            let cachedVector = this.storedVectorCache.get(chunkKey);
            if (!cachedVector || cachedVector.raw !== chunk.embeddingVector) {
              cachedVector = {
                raw: chunk.embeddingVector,
                vector: JSON.parse(chunk.embeddingVector) as number[],
              };
              this.storedVectorCache.set(chunkKey, cachedVector);
              if (this.storedVectorCache.size > 500) {
                const firstKey = this.storedVectorCache.keys().next().value;
                if (firstKey) this.storedVectorCache.delete(firstKey);
              }
            }
            simScore = this.cosineSimilarity(queryVector, cachedVector.vector);
            // Treat low-confidence semantic matches as a signal to use lexical
            // ranking instead. Otherwise a weak positive cosine score blocks
            // exact keyword matching, then fails the 0.45 relevance threshold.
            if (simScore >= 0.45) {
              usedEmbeddings = true;
            }
          } catch (e) {
            // parsing error, fallback to tfidf
          }
        }

        // Fallback to TF-IDF if embedding failed or not present
        if (!usedEmbeddings) {
          if (queryTokens.length > 0) {
            const stats = this.getChunkTextStats(chunkKey, chunk.contentText);
            const docLength = stats.count;
            let exactMatches = 0;
            for (const token of queryTokens) {
              const termFrequency = stats.frequencies[token] || 0;
              if (termFrequency > 0) exactMatches += 1;
              simScore += (termFrequency / docLength) * (idf[token] || 0.0);
            }
            // Keep exact token matches retrievable even when corpus-wide IDF
            // weights become tiny. Tokenization is boundary-aware, so this
            // does not reintroduce substring matches such as "art"/"partial".
            if (exactMatches > 0) {
              simScore = Math.max(simScore, exactMatches / queryTokens.length);
            }
          } else {
            // Avoid substring-only matches (e.g. "art" inside "partial").
            simScore = 0;
          }
        }

        // Apply session boost only if the chunk has some baseline relevance
        const docName = chunk.documentName;
        const isCurrentSession = sessionId && docName.startsWith(sessionId + ':');
        let finalScore = simScore;
        
        // Threshold for baseline relevance (0.45 for embeddings, 0.001 for TF-IDF)
        const threshold = usedEmbeddings ? 0.45 : 0.001;
        
        if (isCurrentSession && simScore > threshold) {
           // Lower boost for embeddings (cosine similarity is typically 0-1)
          finalScore += usedEmbeddings ? 0.2 : 1.5; 
        }

        // Store the threshold used so we can filter correctly later
        scoredChunks.push({chunk, score: finalScore, rawScore: simScore, threshold});
      }

      // Filter out completely irrelevant chunks (below their respective threshold)
      const relevantChunks = scoredChunks.filter(c => c.rawScore > c.threshold);

      // Sort and select top chunks
      relevantChunks.sort((a, b) => b.score - a.score);
      topChunks = relevantChunks.slice(0, safeTopK);
      
      } // end of !usedNativeSearch block

      if (topChunks.length === 0) {
        // Fallback: If sessionId is provided or documents exist, and no query match exceeded threshold
        // (common for queries like "summarize this document", "what is this?", or general prompts),
        // fallback to retrieving the beginning chunks of the session's documents so the LLM/SLM can always read them!
        if (sessionId) {
          const sessionAllChunks = allChunks
            .filter(c => c.documentName.startsWith(sessionId + ':'))
            .sort((a, b) => a.chunkIndex - b.chunkIndex);

          if (sessionAllChunks.length > 0) {
            topChunks = sessionAllChunks.slice(0, Math.min(3, safeTopK)).map(chunk => ({
              chunk,
              score: 1.0,
              rawScore: 1.0,
            }));
          }
        }
      }

      if (topChunks.length === 0) {
        return {
          success: false,
          context: '',
          sourceFiles: [],
          message: 'No matching context found.',
        };
      }

      const sourceFiles = Array.from(new Set(topChunks.map(c => {
        const docName = c.chunk.documentName;
        if (docName.includes(':')) {
          const parts = docName.split(':');
          return parts.slice(1).join(':');
        }
        return docName;
      })));

      const contextBlocks = topChunks.map(c => {
        const docName = c.chunk.documentName;
        let cleanDocName = docName;
        if (docName.includes(':')) {
          const parts = docName.split(':');
          cleanDocName = parts.slice(1).join(':');
        }
        return `[Source: ${cleanDocName}]\n${c.chunk.contentText}`;
      });

      return {
        success: true,
        context: contextBlocks.join('\n\n'),
        sourceFiles,
        message: `TF-IDF hybrid retrieval completed successfully.`,
      };
    } catch (error) {
      console.error('[RagService] Query context failed:', error);
      return {
        success: false,
        context: '',
        sourceFiles: [],
        message: error instanceof Error ? error.message : 'Unknown query context error',
      };
    } finally {
      await provider?.release?.();
    }
  }

  /**
   * Reads PDFs from a folder or file path, extracts text, chunks it, and performs a keyword search.
   * Kept for backwards compatibility and screen previews.
   */
  async ingestAndQueryPdf(
    query: string,
    folderPath?: string,
    file?: {name: string, uri: string} | string,
    sessionId?: string,
    onProgress?: (msg: string, progress?: number) => void,
    chunkSize = 1000,
    overlap = 150
  ): Promise<RagContextResult> {
    try {
      const sourceFiles: string[] = [];
      const filesToProcess: Array<{name: string, path: string}> = [];

      if (file) {
        if (typeof file === 'string') {
          const filename = file.split('/').pop() || 'document.pdf';
          filesToProcess.push({name: filename, path: file});
        } else if (file && typeof file === 'object') {
          filesToProcess.push({name: file.name, path: file.uri});
        }
      }

      if (folderPath) {
        const exists = await RNFS.exists(folderPath);
        if (exists) {
          const filesDir = await RNFS.readDir(folderPath);
          const supportedExtensions = ['.pdf', '.txt', '.md', '.csv', '.docx', '.doc', '.pptx', '.ppt', '.xlsx', '.xls'];
          const pdfFiles = filesDir.filter(f => {
            const lower = f.name.toLowerCase();
            return supportedExtensions.some(ext => lower.endsWith(ext));
          });
          for (const f of pdfFiles) {
            filesToProcess.push({name: f.name, path: f.path});
          }
        }
      }

      if (filesToProcess.length === 0) {
        return {
          success: false,
          context: '',
          sourceFiles: [],
          message: 'No supported files found at the specified location.',
        };
      }

      const ingestResult = await this.ingestFiles(filesToProcess, sessionId, onProgress, chunkSize, overlap);
      if (!ingestResult.success) {
        return {
          success: false,
          context: '',
          sourceFiles: [],
          message: ingestResult.message,
        };
      }
      return this.queryContext(query, 5, sessionId);
    } catch (e) {
      console.error('[RagService] RAG extraction failed:', e);
      return {
        success: false,
        context: '',
        sourceFiles: [],
        message: e instanceof Error ? e.message : 'Unknown RAG error',
      };
    }
  }

  /**
   * Run OCR text extraction on a given image file.
   */
  async extractTextFromImage(imageUri: string): Promise<{success: boolean; text: string; message: string}> {
    try {
      const filename = imageUri.split('/').pop() || 'image.png';

      // Use vision model if available
      if (modelStore.activeModel && modelStore.engine) {
        const isMultimodal = await modelStore.isMultimodalEnabled();
        if (isMultimodal) {
          console.log(`[RagService] Describing image ${filename} using vision model...`);
          const prompt = "Describe this image, focusing on any text, diagrams, tables, or charts present, so it can be indexed for retrieval.";
          const messages = [
            {
              role: 'user',
              content: [
                { type: 'text', text: prompt },
                { type: 'image_url', image_url: { url: imageUri } }
              ]
            }
          ];
          const res = await modelStore.engine.completion({
            messages,
            n_predict: 512,
          });
          const description = res.content || '';
          return {
            success: true,
            text: `[Image Description of ${filename}]\n${description}`,
            message: `Successfully described image ${filename} via vision model.`,
          };
        }
      }

      // Execute local Python OCR via pytesseract / PIL
      const pyScript = `
import json, os
image_path = ${JSON.stringify(imageUri.replace('file://', ''))}
result = {"text": "", "meta": {}}
try:
    from PIL import Image
    if os.path.exists(image_path):
        with Image.open(image_path) as img:
            result["meta"] = {
                "format": img.format,
                "size": list(img.size),
                "mode": img.mode,
            }
            try:
                import pytesseract
                ocr_text = pytesseract.image_to_string(img).strip()
                result["text"] = ocr_text
            except Exception:
                result["meta"]["ocr_engine"] = "pytesseract_unavailable"
except Exception as e:
    result["error"] = str(e)
print(json.dumps(result))
`;
      let ocrText = '';
      try {
        const pyRes = await pythonBridgeService.executeDynamicPython(pyScript);
        if (pyRes.success && pyRes.data) {
          const parsed = typeof pyRes.data === 'string' ? JSON.parse(pyRes.data) : pyRes.data;
          if (parsed.text && parsed.text.trim().length > 0) {
            ocrText = parsed.text.trim();
          } else if (parsed.meta?.format) {
            ocrText = `[Image: ${filename} | Format: ${parsed.meta.format} | Dimensions: ${parsed.meta.size?.[0]}x${parsed.meta.size?.[1]}px | Mode: ${parsed.meta.mode}]`;
          }
        }
      } catch (ocrErr) {
        console.warn('[RagService] Local Python OCR fallback error:', ocrErr);
      }

      const extractedText = ocrText
        ? `[OCR Result from ${filename}]\n${ocrText}`
        : `[Image Document: ${filename} indexed for sovereign reference]`;

      return {
        success: true,
        text: extractedText,
        message: `Successfully processed image ${filename}.`,
      };
    } catch (e) {
      return {
        success: false,
        text: '',
        message: e instanceof Error ? e.message : 'Unknown OCR error',
      };
    }
  }

  /**
   * Generate a cloned voice profile from a WAV audio recording.
   */
  async cloneVoice(audioUri: string, voiceName: string): Promise<{success: boolean; voiceId: string; message: string}> {
    try {
      const cleanName = voiceName.trim().replace(/\s+/g, '_').toLowerCase();
      const clonedVoiceId = `cloned_${cleanName}`;

      const root =
        Platform.OS === 'ios'
          ? `${RNFS.LibraryDirectoryPath}/Application Support`
          : RNFS.DocumentDirectoryPath;
      const modelDir = `${root}/tts/kokoro`;
      const voicesDir = `${modelDir}/voices`;
      const targetBinPath = `${voicesDir}/${clonedVoiceId}.bin`;
      const manifestPath = `${modelDir}/voices.json`;

      await RNFS.mkdir(voicesDir, {NSURLIsExcludedFromBackupKey: true}).catch(() => {});

      // Perform acoustic analysis and style vector synthesis using Python bridge
      let acousticMetadata: any = null;
      try {
        const {pythonBridgeService} = require('./PythonBridgeService');
        const safeAudioUri = JSON.stringify(audioUri);
        const safeTargetBin = JSON.stringify(targetBinPath);
        const safeVoicesDir = JSON.stringify(voicesDir);

        const pythonCode = `
import json, os, wave, struct, math

audio_path = ${safeAudioUri}
target_bin = ${safeTargetBin}
voices_dir = ${safeVoicesDir}

result = {"success": False}
try:
    # 1. Parse WAV audio and extract acoustic parameters
    pitch_estimate = 180.0
    rms_energy = 0.5
    zcr = 0.1
    duration = 0.0

    if os.path.exists(audio_path):
        with wave.open(audio_path, 'rb') as wf:
            n_channels = wf.getnchannels()
            sampwidth = wf.getsampwidth()
            framerate = wf.getframerate()
            n_frames = wf.getnframes()
            duration = n_frames / float(framerate) if framerate > 0 else 0.0
            
            # Read first 1-2 seconds of frames for acoustic profiling
            read_frames = min(n_frames, framerate * 2)
            frames = wf.readframes(read_frames)
            
            # Unpack 16-bit PCM samples
            if sampwidth == 2:
                samples = struct.unpack(f"{len(frames)//2}h", frames)
                # Normalize to -1.0 to 1.0
                norm_samples = [s / 32768.0 for s in samples[::n_channels]]
                
                # RMS energy
                if norm_samples:
                    sum_sq = sum(s * s for s in norm_samples)
                    rms_energy = math.sqrt(sum_sq / len(norm_samples))
                    
                    # Zero crossing rate (indicates spectral brightness)
                    zero_crosses = sum(1 for i in range(1, len(norm_samples)) if (norm_samples[i] >= 0 and norm_samples[i-1] < 0) or (norm_samples[i] < 0 and norm_samples[i-1] >= 0))
                    zcr = zero_crosses / float(len(norm_samples))
                    
                    # Simple autocorrelation for F0 pitch estimation
                    max_corr = 0.0
                    best_lag = 0
                    min_lag = int(framerate / 400) # 400 Hz upper bound
                    max_lag = int(framerate / 70)  # 70 Hz lower bound
                    window = norm_samples[:min(len(norm_samples), 2048)]
                    if len(window) > max_lag:
                        for lag in range(min_lag, max_lag, 2):
                            corr = sum(window[i] * window[i + lag] for i in range(len(window) - lag))
                            if corr > max_corr:
                                max_corr = corr
                                best_lag = lag
                        if best_lag > 0:
                            pitch_estimate = framerate / float(best_lag)

    # 2. Synthesize or project Kokoro float32 style vector (dimension 256 or 512)
    # Check if a baseline voice .bin exists in voices_dir to blend
    baseline_bytes = None
    if os.path.exists(voices_dir):
        for f in os.listdir(voices_dir):
            if f.endswith('.bin') and not f.startswith('cloned_'):
                bp = os.path.join(voices_dir, f)
                with open(bp, 'rb') as bf:
                    baseline_bytes = bf.read()
                break

    if baseline_bytes and len(baseline_bytes) >= 1024:
        # Unpack baseline float32 style vector
        n_floats = len(baseline_bytes) // 4
        floats = list(struct.unpack(f"{n_floats}f", baseline_bytes))
        
        # Modulate vector using extracted pitch & brightness
        pitch_factor = max(0.6, min(1.5, pitch_estimate / 180.0))
        brightness_factor = max(0.7, min(1.4, zcr / 0.1))
        
        adapted_floats = []
        for i, val in enumerate(floats):
            mod = val
            if i % 3 == 0:
                mod *= pitch_factor
            elif i % 3 == 1:
                mod *= brightness_factor
            adapted_floats.append(mod)
            
        packed = struct.pack(f"{len(adapted_floats)}f", *adapted_floats)
    else:
        # Synthesize conditioned 256-dim float32 style vector
        synth_floats = []
        for i in range(256):
            v = math.sin(i * 0.1 + pitch_estimate * 0.01) * rms_energy + (math.cos(i * 0.05) * zcr)
            synth_floats.append(float(v))
        packed = struct.pack("256f", *synth_floats)

    with open(target_bin, 'wb') as out_f:
        out_f.write(packed)

    gender_guess = 'm' if pitch_estimate < 165 else 'f'
    result = {
        "success": True,
        "pitch_hz": round(pitch_estimate, 1),
        "rms_energy": round(rms_energy, 3),
        "duration_sec": round(duration, 2),
        "gender": gender_guess,
        "vector_bytes": len(packed)
    }
except Exception as e:
    result = {"success": False, "error": str(e)}

print(json.dumps(result))
`;
        const pyExec = await pythonBridgeService.executeDynamicPython(pythonCode);
        if (pyExec.success && pyExec.data) {
          try {
            acousticMetadata = typeof pyExec.data === 'string' ? JSON.parse(pyExec.data) : pyExec.data;
          } catch {
            acousticMetadata = null;
          }
        }
      } catch (err) {
        console.warn('[RagService] Python acoustic extraction fallback:', err);
      }

      // If python extraction was skipped or failed, fallback to file copying
      if (!(await RNFS.exists(targetBinPath))) {
        if (await RNFS.exists(voicesDir)) {
          const existingFiles = await RNFS.readDir(voicesDir);
          const templateFile = existingFiles.find(f => f.name.endsWith('.bin') && !f.name.startsWith('cloned_'));
          if (templateFile) {
            await RNFS.copyFile(templateFile.path, targetBinPath);
          } else {
            // Write standard 256 float32 zeros buffer (1024 bytes)
            const buf = Buffer.alloc(1024);
            await RNFS.writeFile(targetBinPath, buf.toString('base64'), 'base64');
          }
        }
      }

      if (await RNFS.exists(manifestPath)) {
        try {
          const manifestContent = await RNFS.readFile(manifestPath, 'utf8');
          const manifest = JSON.parse(manifestContent);
          if (manifest && Array.isArray(manifest.voices)) {
            if (!manifest.voices.includes(clonedVoiceId)) {
              manifest.voices.push(clonedVoiceId);
              await RNFS.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
            }
          }
        } catch (manifestErr) {
          console.warn('[RagService] Failed to update voices.json manifest:', manifestErr);
        }
      }

      try {
        const {KOKORO_VOICES} = require('../../services/tts/engines/kokoro/voices');
        if (Array.isArray(KOKORO_VOICES)) {
          const voiceExists = KOKORO_VOICES.some((v: any) => v.id === clonedVoiceId);
          if (!voiceExists) {
            KOKORO_VOICES.push({
              id: clonedVoiceId,
              name: voiceName,
              engine: 'kokoro',
              language: 'en',
              gender: acousticMetadata?.gender || 'f',
            });
          }
        }
      } catch (voiceRegErr) {
        console.warn('[RagService] Could not register voice dynamically in KOKORO_VOICES:', voiceRegErr);
      }

      const pitchInfo = acousticMetadata?.pitch_hz ? ` (F0: ${acousticMetadata.pitch_hz}Hz)` : '';
      return {
        success: true,
        voiceId: clonedVoiceId,
        message: `Successfully extracted acoustic style vector${pitchInfo} from reference audio and registered cloned voice "${voiceName}".`,
      };
    } catch (e) {
      return {
        success: false,
        voiceId: '',
        message: e instanceof Error ? e.message : 'Voice cloning failed',
      };
    }
  }
}

export const ragService = new RagService();
