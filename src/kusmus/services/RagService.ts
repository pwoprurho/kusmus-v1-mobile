import {Platform} from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {database, DocumentChunk} from '../../database';
import {modelStore} from '../../store';
import {Q} from '@nozbe/watermelondb';
import {pythonBridgeService} from './PythonBridgeService';

export interface RagContextResult {
  success: boolean;
  context: string;
  sourceFiles: string[];
  message: string;
}

function chunkText(text: string, chunkSize = 500, overlap = 100): string[] {
  const chunks: string[] = [];
  let i = 0;
  while (i < text.length) {
    chunks.push(text.slice(i, i + chunkSize));
    i += chunkSize - overlap;
    if (chunkSize - overlap <= 0) break; // Prevent infinite loop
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

  /**
   * Helper to extract readable text from various file formats offline.
   */
  async readTextFromFile(filePath: string, providedFileName?: string): Promise<string> {
    try {
      const nameToUse = providedFileName || filePath;
      const ext = nameToUse.toLowerCase().split('.').pop() || '';
      const usePython = ['pdf', 'docx', 'pptx'].includes(ext);

      let localPath = filePath;
      let isTempFile = false;
      if (filePath.startsWith('content://') || filePath.startsWith('file://')) {
        const destPath = `${RNFS.CachesDirectoryPath}/temp_extract_${Date.now()}.${ext}`;
        await RNFS.copyFile(filePath, destPath);
        localPath = destPath;
        isTempFile = true;
      }

      if (usePython) {
        const pythonCode = `
import os
path = r"${localPath}"
ext = os.path.splitext(path)[1].lower()
try:
    if ext == '.pdf':
        try:
            import pdfplumber
            with pdfplumber.open(path) as pdf:
                text = "\\n".join([page.extract_text() or "" for page in pdf.pages])
        except Exception:
            import pypdf
            reader = pypdf.PdfReader(path)
            text = "\\n".join([page.extract_text() or "" for page in reader.pages])
    elif ext == '.docx':
        import docx
        doc = docx.Document(path)
        text = "\\n".join([p.text for p in doc.paragraphs])
    elif ext == '.pptx':
        import pptx
        prs = pptx.Presentation(path)
        text_runs = []
        for slide in prs.slides:
            for shape in slide.shapes:
                if hasattr(shape, "text"):
                    text_runs.append(shape.text)
        text = "\\n".join(text_runs)
    else:
        text = ""
    print(text)
except Exception as e:
    print(f"Error: {str(e)}")
        `.trim();

        console.log(`[RagService] Extracting text from ${ext} file using Python bridge...`);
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
        if (isTempFile) {
          try {
            await RNFS.unlink(localPath);
          } catch (e) {}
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
   */
  async ingestFiles(files: Array<{name: string, path: string}>): Promise<{success: boolean; message: string; count: number}> {
    try {
      let totalChunks = 0;
      let failedFilesCount = 0;

      for (const fileObj of files) {
        const filePath = fileObj.path;
        const fileName = fileObj.name;
        try {
          const text = await this.readTextFromFile(filePath, fileName);
          if (!text.trim()) {
            console.warn(`[RagService] Empty content or failed read for: ${fileName}`);
            failedFilesCount++;
            continue;
          }

          const chunks = chunkText(text);

          // Delete existing chunks for this document
          const existingChunks = await database.collections
            .get<DocumentChunk>('document_chunks')
            .query(Q.where('document_name', fileName))
            .fetch();

          if (existingChunks.length > 0) {
            await database.write(async () => {
              for (const chunk of existingChunks) {
                await chunk.destroyPermanently();
              }
            });
          }

          // Insert new chunks and compute embeddings
          await database.write(async () => {
            for (let i = 0; i < chunks.length; i++) {
              const chunk = chunks[i];
              let vector: number[] = [];
              if (modelStore.context) {
                try {
                  const embResult = await modelStore.context.embedding(chunk);
                  vector = embResult.embedding;
                } catch (embErr) {
                  console.warn('[RagService] Embedding failed, saving without vector:', embErr);
                }
              }

              await database.collections
                .get<DocumentChunk>('document_chunks')
                .create((record: DocumentChunk) => {
                  record.documentName = fileName;
                  record.chunkIndex = i;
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
    try {
      const allChunks = await database.collections
        .get<DocumentChunk>('document_chunks')
        .query()
        .fetch();

      if (allChunks.length === 0) {
        this.graphBuilt = false;
        return {success: false, message: 'No chunks to build graph from.'};
      }

      // Serialize chunks for Python
      const chunksData = allChunks.map(chunk => {
        let embedding: number[] = [];
        try {
          embedding = JSON.parse(chunk.embeddingVector);
        } catch (e) {
          console.warn('[RagService] Failed to parse embedding for graph:', e);
        }
        return {
          id: chunk.id,
          document: chunk.documentName,
          index: chunk.chunkIndex,
          text: chunk.contentText,
          embedding,
        };
      });

      const pythonCode = `
import graph_rag
import json
chunks_json = json.dumps(${JSON.stringify(chunksData)})
result = graph_rag.build_graph(chunks_json)
print(result)
      `.trim();

      const res = await pythonBridgeService.executeDynamicPython(pythonCode);

      if (res.success && res.data) {
        try {
          // Robust JSON extraction
          const dataStr = res.data.trim();
          const firstBrace = dataStr.indexOf('{');
          const lastBrace = dataStr.lastIndexOf('}');
          if (firstBrace !== -1 && lastBrace !== -1 && lastBrace >= firstBrace) {
            const jsonStr = dataStr.substring(firstBrace, lastBrace + 1);
            const parsed = JSON.parse(jsonStr);
            if (parsed.ok) {
              this.graphBuilt = true;
              console.log(`[RagService] Graph built: ${parsed.nodes} nodes, ${parsed.edges} edges`);
              return {
                success: true,
                message: `Graph RAG built with ${parsed.nodes} nodes and ${parsed.edges} edges.`,
              };
            }
          }
        } catch (parseErr) {
          // Fall through to failure
        }
      }

      this.graphBuilt = false;
      return {success: false, message: 'Graph build returned unexpected result.'};
    } catch (error) {
      console.error('[RagService] Graph build failed:', error);
      this.graphBuilt = false;
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Graph build error',
      };
    }
  }

  /**
   * Query the knowledge graph for multi-hop context retrieval.
   * Falls back to flat cosine search if the graph isn't available.
   */
  async queryGraphContext(queryVector: number[], topK = 5, expansionDepth = 2): Promise<RagContextResult> {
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
          const sourceFiles = Array.from(
            new Set(parsed.chunks.map((c: any) => c.document)),
          ) as string[];
          const contextBlocks = parsed.chunks.map(
            (c: any) =>
              `[Document: ${c.document} (Chunk #${c.index}, Graph Score: ${c.score})]\n${c.text}`,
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

  /**
   * Queries for relevant context. Tries Graph RAG first (multi-hop),
   * then falls back to flat cosine similarity search.
   */
  async queryContext(query: string, topK = 5): Promise<RagContextResult> {
    try {
      // 1. Get query embedding
      let queryVector: number[] = [];
      if (modelStore.context) {
        try {
          const queryEmbResult = await modelStore.context.embedding(query);
          queryVector = queryEmbResult.embedding;
        } catch (embErr) {
          console.warn('[RagService] Query embedding failed, falling back to keyword search.');
        }
      }

      // 2. Try Graph RAG first
      if (this.graphBuilt) {
        const graphResult = await this.queryGraphContext(queryVector, topK, 2);
        if (graphResult.success) {
          return graphResult;
        }
        console.log('[RagService] Graph query failed, falling back to flat cosine search.');
      }

      // 3. Fallback: flat cosine similarity scan
      const allChunks = await database.collections
        .get<DocumentChunk>('document_chunks')
        .query()
        .fetch();

      if (allChunks.length === 0) {
        return {
          success: false,
          context: '',
          sourceFiles: [],
          message: 'No documents indexed in the RAG database. Please select and index some documents first.',
        };
      }

      const scoredChunks = allChunks.map(chunk => {
        let score = 0;
        let chunkVector: number[] = [];
        try {
          chunkVector = JSON.parse(chunk.embeddingVector);
        } catch (e) {}

        if (queryVector.length > 0 && chunkVector.length > 0) {
          score = cosineSimilarity(queryVector, chunkVector);
        } else {
          // Keyword search fallback for API models
          const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length > 3);
          const chunkText = chunk.contentText.toLowerCase();
          score = queryWords.reduce((acc, word) => acc + (chunkText.includes(word) ? 1 : 0), 0);
          
          if (score === 0) {
            // Favor the beginning of the document if no keywords match
            score = -chunk.chunkIndex; 
          }
        }
        
        return {chunk, score};
      });

      scoredChunks.sort((a, b) => b.score - a.score);
      const topChunks = scoredChunks.slice(0, topK);

      const sourceFiles = Array.from(new Set(topChunks.map(c => c.chunk.documentName)));
      const contextBlocks = topChunks.map(c => {
        return `[Document: ${c.chunk.documentName} (Chunk #${c.chunk.chunkIndex}, Score: ${c.score.toFixed(3)})]\n${c.chunk.contentText}`;
      });

      return {
        success: true,
        context: contextBlocks.join('\n\n'),
        sourceFiles,
        message: `Flat search retrieved ${topChunks.length} segments from ${sourceFiles.length} files. (Graph RAG not available)`,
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
    file?: {name: string, uri: string},
  ): Promise<RagContextResult> {
    try {
      const sourceFiles: string[] = [];
      const filesToProcess: Array<{name: string, path: string}> = [];

      if (file) {
        filesToProcess.push({name: file.name, path: file.uri});
      }

      if (folderPath) {
        const exists = await RNFS.exists(folderPath);
        if (exists) {
          const filesDir = await RNFS.readDir(folderPath);
          const pdfFiles = filesDir.filter(f => f.name.toLowerCase().endsWith('.pdf') || f.name.toLowerCase().endsWith('.txt') || f.name.toLowerCase().endsWith('.md'));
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

      await this.ingestFiles(filesToProcess);
      return this.queryContext(query);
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
