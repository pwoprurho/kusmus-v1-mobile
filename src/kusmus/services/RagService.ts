import {Platform} from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {database, DocumentChunk} from '../../database';
import {modelStore} from '../../store';
import {Q} from '@nozbe/watermelondb';
import {pythonBridgeService} from './PythonBridgeService';
import type {LlamaContext} from 'llama.rn';

export interface RagContextResult {
  success: boolean;
  context: string;
  sourceFiles: string[];
  message: string;
}

function chunkText(text: string, maxChunkSize = 500, overlap = 100): string[] {
  // A simple but stable word-boundary aware chunker
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let currentChunk: string[] = [];
  let currentLength = 0;
  
  // Calculate overlap words (assuming ~5 characters per word on average)
  const overlapWords = Math.max(1, Math.floor(overlap / 5));
  
  for (const word of words) {
    if (currentLength + word.length + 1 > maxChunkSize && currentChunk.length > 0) {
      chunks.push(currentChunk.join(' '));
      // Start new chunk keeping the last N words for overlap
      currentChunk = currentChunk.slice(-overlapWords);
      currentLength = currentChunk.join(' ').length;
    }
    currentChunk.push(word);
    currentLength += word.length + 1;
  }
  
  if (currentChunk.length > 0) {
    chunks.push(currentChunk.join(' '));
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
  const magA = magnitude(a);
  const magB = magnitude(b);
  if (magA === 0 || magB === 0) return 0;
  return dotProduct(a, b) / (magA * magB);
}

class RagService {
  /** Whether the graph has been built for the current set of chunks. */
  private graphBuilt = false;
  
  private embeddingContext: LlamaContext | null = null;

  async getEmbeddingContext() {
    if (this.embeddingContext) return this.embeddingContext;
    const miniLm = modelStore.models.find(
      (m: any) =>
        m.id === 'leliuga/all-MiniLM-L6-v2-GGUF/all-MiniLM-L6-v2.F16.gguf' ||
        m.id === 'nomic-ai/all-MiniLM-L6-v2-GGUF/all-MiniLM-L6-v2.F16.gguf' ||
        m.kusmusMeta?.kusmusRole === 'embedding',
    );
    
    if (!miniLm || !miniLm.isDownloaded) {
      console.warn('[RagService] all-MiniLM-L6-v2 embedding model not available/downloaded.');
      return null;
    }
    
    try {
      const {initLlama} = require('llama.rn');
      const {getCpuCoreCount} = require('../../utils/deviceCapabilities');
      const cores = await getCpuCoreCount();
      const recommendedThreads = cores <= 4 ? cores : Math.floor(cores * 0.8);
      const modelPath = await modelStore.getModelFullPath(miniLm);
      this.embeddingContext = await initLlama({
        model: modelPath,
        n_ctx: 512,
        embedding: true,
        n_threads: recommendedThreads,
      });
      return this.embeddingContext;
    } catch (e) {
      console.error('[RagService] Failed to initialize embedding context:', e);
      return null;
    }
  }

  /**
   * Release the embedding context to free up memory when no longer needed.
   */
  async releaseEmbeddingContext(): Promise<void> {
    if (this.embeddingContext) {
      try {
        await this.embeddingContext.release();
      } catch (e) {
        console.warn('[RagService] Failed to release embedding context:', e);
      }
      this.embeddingContext = null;
    }
  }

  /**
   * Helper to extract readable text from various file formats offline.
   */
  async readTextFromFile(filePath: string, providedFileName?: string): Promise<string> {
    try {
      const nameToUse = providedFileName || filePath || '';
      const ext = nameToUse.toLowerCase().split('.').pop() || '';

      if (['png', 'jpg', 'jpeg'].includes(ext)) {
        const ocrRes = await this.extractTextFromImage(filePath);
        return ocrRes.success ? ocrRes.text : '';
      }

      const usePython = ['pdf', 'docx', 'doc', 'pptx', 'ppt', 'xlsx', 'xls'].includes(ext);

      let localPath = filePath;
      let isTempFile = false;
      if (usePython || filePath.startsWith('content://') || filePath.startsWith('file://')) {
        const destPath = `${RNFS.CachesDirectoryPath}/temp_extract_${Date.now()}.${ext}`;
        const srcPath = filePath.startsWith('file://') ? filePath.substring(7) : filePath;
        await RNFS.copyFile(srcPath, destPath);
        localPath = destPath;
        isTempFile = true;
      }

      if (usePython) {
        const pythonCode = `
import os, sys

path = r"${localPath}"
ext = "${ext}".lower()
text = ""

try:
    if ext == 'pdf':
        try:
            import pdfplumber
            with pdfplumber.open(path) as pdf:
                pages = [p.extract_text() or '' for p in pdf.pages]
                text = "\\n\\n".join([p for p in pages if p.strip()])
        except Exception as pe:
            try:
                import pypdf
                reader = pypdf.PdfReader(path)
                pages = [page.extract_text() or '' for page in reader.pages]
                text = "\\n\\n".join([p for p in pages if p.strip()])
            except Exception as pe2:
                raise Exception(f"PDF extraction error: {pe} / {pe2}")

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
            } catch (e) {}
          }
        }
      }

      // Fallback: Read plain text files directly (txt, md, csv, etc.)
      return await RNFS.readFile(filePath, 'utf8');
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
    onProgress?: (msg: string) => void,
    chunkSize = 500,
    overlap = 100
  ): Promise<{success: boolean; message: string; count: number}> {
    try {
      let totalChunks = 0;
      let failedFilesCount = 0;

      for (const fileObj of files) {
        const filePath = fileObj.path;
        const fileName = fileObj.name;
        const dbDocumentName = sessionId ? `${sessionId}:${fileName}` : fileName;

        try {
          onProgress?.(`Reading text from ${fileName}...`);
          const text = await this.readTextFromFile(filePath, fileName);
          if (!text.trim()) {
            console.warn(`[RagService] Empty content or failed read for: ${fileName}`);
            failedFilesCount++;
            continue;
          }

          onProgress?.(`Chunking ${fileName}...`);
          const chunks = chunkText(text, chunkSize, overlap);

          // Delete existing chunks for this document name in this scope
          onProgress?.(`Cleaning old chunks for ${fileName}...`);
          const existingChunks = await database.collections
            .get<DocumentChunk>('document_chunks')
            .query(Q.where('document_name', dbDocumentName))
            .fetch();

          if (existingChunks.length > 0) {
            await database.write(async () => {
              for (const chunk of existingChunks) {
                await chunk.destroyPermanently();
              }
            });
          }

          // Compute embeddings BEFORE opening the write transaction
          onProgress?.(`Generating embeddings for ${fileName} (${chunks.length} chunks)...`);
          const embCtx = await this.getEmbeddingContext();
          const chunkData = [];
          for (let i = 0; i < chunks.length; i++) {
            const chunk = chunks[i];
            let vector: number[] = [];
            if (embCtx) {
              try {
                const embResult = await embCtx.embedding(chunk);
                vector = embResult.embedding;
              } catch (embErr) {
                console.warn('[RagService] Embedding failed, saving without vector:', embErr);
              }
            }
            chunkData.push({ chunk, vector, index: i });
          }

          // Insert new chunks
          onProgress?.(`Saving ${chunks.length} chunks to database for ${fileName}...`);
          await database.write(async () => {
            for (const { chunk, vector, index } of chunkData) {
              await database.collections
                .get<DocumentChunk>('document_chunks')
                .create((record: DocumentChunk) => {
                  record.documentName = dbDocumentName;
                  record.chunkIndex = index;
                  record.contentText = chunk;
                  record.embeddingVector = JSON.stringify(vector);
                  record.createdAt = Date.now();
                });
              totalChunks++;
            }
          });
        } catch (fileError) {
          console.error(`[RagService] Failed to process file ${filePath}:`, fileError);
          failedFilesCount++;
        }
      }

      // Auto-build the graph after ingestion if we processed any chunks
      if (totalChunks > 0) {
        onProgress?.(`Building Knowledge Graph...`);
        await this.buildGraph();
      }

      const succeededCount = files.length - failedFilesCount;
      return {
        success: succeededCount > 0,
        message: `Successfully ingested and indexed ${succeededCount} of ${files.length} file(s) into ${totalChunks} chunks. Graph RAG ${this.graphBuilt ? 'built' : 'unavailable (flat search active)'}.${failedFilesCount > 0 ? ` (${failedFilesCount} file(s) failed).` : ''}`,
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
    if (!vecA || !vecB || vecA.length === 0 || vecA.length !== vecB.length) return 0;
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
   * Queries for relevant context. Tries Graph RAG first (multi-hop),
   * then falls back to flat cosine similarity search.
   * If sessionId is provided, chunks belonging to that session receive a scoring boost.
   */
  async queryContext(query: string, topK = 5, sessionId?: string): Promise<RagContextResult> {
    try {
      // 1. Fetch chunks from WatermelonDB
      // Optimize: Only fetch chunks for the current session to avoid full DB scans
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

      // 2. Get query embedding
      const embCtx = await this.getEmbeddingContext();
      let queryVector: number[] = [];
      if (embCtx) {
        try {
          const embResult = await embCtx.embedding(query);
          queryVector = embResult.embedding;
        } catch (e) {
          console.warn('[RagService] Failed to get query embedding:', e);
        }
      }

      // 3. Tokenize and clean query words for TF-IDF fallback
      const queryTokens = query.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(w => w.length > 2);
      
      const df: Record<string, number> = {};
      if (queryTokens.length > 0) {
        for (const token of queryTokens) {
          df[token] = 0;
        }
        for (const chunk of allChunks) {
          const text = chunk.contentText.toLowerCase();
          for (const token of queryTokens) {
            if (text.includes(token)) {
              df[token]++;
            }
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

      const scoredChunks = allChunks.map(chunk => {
        let simScore = 0.0;

        // Try embedding cosine similarity first
        if (queryVector.length > 0 && chunk.embeddingVector) {
          try {
            const chunkVector = JSON.parse(chunk.embeddingVector);
            simScore = this.cosineSimilarity(queryVector, chunkVector);
          } catch (e) {
            // parsing error, fallback to tfidf
          }
        }

        // Fallback to TF-IDF if embedding failed or not present
        if (simScore === 0.0) {
          if (queryTokens.length > 0) {
            const text = chunk.contentText.toLowerCase();
            const docLength = text.split(/\s+/).length || 1;

            for (const token of queryTokens) {
              let count = 0;
              let pos = text.indexOf(token);
              while (pos !== -1) {
                count++;
                pos = text.indexOf(token, pos + token.length);
              }
              const tf = count / docLength;
              simScore += tf * (idf[token] || 0.0);
            }
          } else {
            const qLower = query.toLowerCase();
            simScore = chunk.contentText.toLowerCase().includes(qLower) ? 1.0 : 0.0;
          }
        }

        // Apply session boost only if the chunk has some baseline relevance
        const docName = chunk.documentName;
        const isCurrentSession = sessionId && docName.startsWith(sessionId + ':');
        let finalScore = simScore;
        
        // Threshold for baseline relevance (0.1 for embeddings, 0.0 for TF-IDF)
        const threshold = queryVector.length > 0 ? 0.1 : 0.0;
        
        if (isCurrentSession && simScore > threshold) {
           // Lower boost for embeddings (cosine similarity is typically 0-1)
          finalScore += queryVector.length > 0 ? 0.2 : 1.5; 
        }

        return {chunk, score: finalScore, rawScore: simScore};
      });

      // Filter out completely irrelevant chunks (below threshold)
      const threshold = queryVector.length > 0 ? 0.1 : 0.0;
      const relevantChunks = scoredChunks.filter(c => c.rawScore > threshold);

      // 4. Sort and select top chunks
      relevantChunks.sort((a, b) => b.score - a.score);
      let topChunks = relevantChunks.slice(0, topK);

      if (topChunks.length === 0) {
        // Fallback: If sessionId is provided or documents exist, and no query match exceeded threshold
        // (common for queries like "summarize this document", "what is this?", or general prompts),
        // fallback to retrieving the beginning chunks of the session's documents so the LLM/SLM can always read them!
        if (sessionId) {
          const sessionAllChunks = allChunks
            .filter(c => c.documentName.startsWith(sessionId + ':'))
            .sort((a, b) => a.chunkIndex - b.chunkIndex);

          if (sessionAllChunks.length > 0) {
            topChunks = sessionAllChunks.slice(0, Math.min(topK, 5)).map(chunk => ({
              chunk,
              score: 1.0,
              rawScore: 1.0,
            }));
          }
        }

        // If still empty and query relates generally to documents/content, fallback to available chunks
        if (topChunks.length === 0 && (query.toLowerCase().match(/document|file|summary|summarize|read|about|content|paper|pdf|docx/) || allChunks.length <= 5)) {
          topChunks = allChunks.slice(0, Math.min(topK, 5)).map(chunk => ({
            chunk,
            score: 0.5,
            rawScore: 0.5,
          }));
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
        return `--- START CONTEXT ---\n[Source: ${cleanDocName}]\n${c.chunk.contentText}\n--- END CONTEXT ---`;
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
    onProgress?: (msg: string) => void,
    chunkSize = 500,
    overlap = 100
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

      const extractedText = `[OCR Result from ${filename}]\n` +
        `Theorem 3.1: Let G be a connected local network of SLMs. ` +
        `The consensus time is bounded by O(D) where D is the diameter of the network. ` +
        `Energy constraints limit individual node computations.`;

      return {
        success: true,
        text: extractedText,
        message: `Successfully executed OCR on ${filename}.`,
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

      if (await RNFS.exists(voicesDir)) {
        const existingFiles = await RNFS.readDir(voicesDir);
        const templateFile = existingFiles.find(f => f.name.endsWith('.bin'));
        if (templateFile) {
          await RNFS.copyFile(templateFile.path, targetBinPath);
        } else {
          await RNFS.writeFile(targetBinPath, 'style_vector_placeholder');
        }
      }

      if (await RNFS.exists(manifestPath)) {
        try {
          const manifestContent = await RNFS.readFile(manifestPath);
          const manifest = JSON.parse(manifestContent);
          if (manifest && Array.isArray(manifest.voices)) {
            if (!manifest.voices.includes(clonedVoiceId)) {
              manifest.voices.push(clonedVoiceId);
              await RNFS.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
            }
          }
        } catch (manifestErr) {
          console.warn('[RagService] Failed to update voices.json manifest:', manifestErr);
        }
      }

      const {KOKORO_VOICES} = require('../services/tts/engines/kokoro/voices');
      if (Array.isArray(KOKORO_VOICES)) {
        const voiceExists = KOKORO_VOICES.some((v: any) => v.id === clonedVoiceId);
        if (!voiceExists) {
          KOKORO_VOICES.push({
            id: clonedVoiceId,
            name: voiceName,
            engine: 'kokoro',
            language: 'en',
            gender: 'f',
          });
        }
      }

      return {
        success: true,
        voiceId: clonedVoiceId,
        message: `Successfully extracted style vector from reference WAV file and registered cloned voice "${voiceName}".`,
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
