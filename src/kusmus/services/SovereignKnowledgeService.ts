/**
 * KUSMUS V1.0 — Sovereign Knowledge Service
 * Provides access to local, private data to ground the AI's intelligence.
 */
import {PermissionsAndroid, Platform} from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';
 
// react-native-contacts is an optional dependency for Phase 2.
// We disable it for now to prevent Metro bundler crashes due to dynamic require.
// eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/ban-ts-comment
let Contacts: any;
try {
  Contacts = null;
} catch {
  Contacts = null;
}

export interface KnowledgeSnippet {
  source: 'contacts' | 'files' | 'messages';
  content: string;
  metadata: any;
}

class SovereignKnowledgeService {
  /**
   * Scan local contacts for context.
   */
  async getContactContext(query: string): Promise<string> {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) return '';
    }

    try {
      const contacts = await Contacts.getContactsMatchingString(query);
      if (contacts.length === 0) return '';

      const snippets = contacts
        .slice(0, 3)
        .map(
          c =>
            `Contact: ${c.displayName} (${c.phoneNumbers[0]?.number || 'No number'})`,
        );
      return `RELEVANT CONTACTS:\n${snippets.join('\n')}`;
    } catch (e) {
      return '';
    }
  }

  /**
   * Search local "Sovereign Vault" files.
   */
  async getFileContext(query: string): Promise<string> {
    const vaultPath = `${RNFS.DocumentDirectoryPath}/kusmus_vault`;
    try {
      const exists = await RNFS.exists(vaultPath);
      if (!exists) {
        // Initialize the vault directory if missing
        await RNFS.mkdir(vaultPath);
        return '';
      }

      const files = await RNFS.readDir(vaultPath);
      const snippets: string[] = [];
      const lowerQuery = query.toLowerCase();

      // Filter for searchable text files and limit to prevent performance degradation
      const searchableFiles = files
        .filter(f => f.isFile() && (f.name.endsWith('.txt') || f.name.endsWith('.md')))
        .slice(0, 10);

      for (const file of searchableFiles) {
        try {
          const content = await RNFS.readFile(file.path, 'utf8');
          const lowerContent = content.toLowerCase();

          // Simple full-text scan for V1.0 grounding
          if (file.name.toLowerCase().includes(lowerQuery) || lowerContent.includes(lowerQuery)) {
            const index = lowerContent.indexOf(lowerQuery);
            
            // Extract roughly 400 chars of context around the hit
            const start = Math.max(0, index - 100);
            const end = Math.min(content.length, index + 300);
            
            let snippet = content.substring(start, end).trim();
            if (start > 0) snippet = '...' + snippet;
            if (end < content.length) snippet = snippet + '...';

            snippets.push(`[${file.name}]\n${snippet}`);
          }
        } catch (readErr) {
          console.warn(`[SovereignKnowledge] Skip ${file.name}:`, readErr);
        }

        // Return at most 3 relevant snippets to avoid context overflow
        if (snippets.length >= 3) break;
      }

      if (snippets.length === 0) return '';

      return `─── VAULT CONTEXT ───\n${snippets.join('\n\n')}\n`;
    } catch (err) {
      console.error('[SovereignKnowledge] Vault search error:', err);
      return '';
    }
  }

  /**
   * List all files in the Sovereign Vault.
   */
  async listVaultFiles(): Promise<string[]> {
    const vaultPath = `${RNFS.DocumentDirectoryPath}/kusmus_vault`;
    try {
      if (!(await RNFS.exists(vaultPath))) return [];
      const files = await RNFS.readDir(vaultPath);
      return files.filter(f => f.isFile()).map(f => f.name);
    } catch (err) {
      console.error('[SovereignKnowledge] List vault failed:', err);
      return [];
    }
  }

  /**
   * Delete a file from the Sovereign Vault.
   */
  async deleteFileFromVault(fileName: string): Promise<boolean> {
    const filePath = `${RNFS.DocumentDirectoryPath}/kusmus_vault/${fileName}`;
    try {
      if (await RNFS.exists(filePath)) {
        await RNFS.unlink(filePath);
        return true;
      }
      return false;
    } catch (err) {
      console.error('[SovereignKnowledge] Delete from vault failed:', err);
      return false;
    }
  }

  /**
   * Add a file to the Sovereign Vault.
   */
  async addToVault(fileUri: string, fileName: string): Promise<boolean> {
    const vaultPath = `${RNFS.DocumentDirectoryPath}/kusmus_vault`;
    try {
      const exists = await RNFS.exists(vaultPath);
      if (!exists) {
        await RNFS.mkdir(vaultPath);
      }

      const destPath = `${vaultPath}/${fileName}`;
      
      // If file already exists in vault, remove it first to allow overwrite
      if (await RNFS.exists(destPath)) {
        await RNFS.unlink(destPath);
      }

      // Handle file:// prefix for native copy operations
      let sourcePath = fileUri;
      if (sourcePath.startsWith('file://')) {
        sourcePath = Platform.OS === 'ios' ? sourcePath.substring(7) : sourcePath;
      }

      await RNFS.copyFile(sourcePath, destPath);
      return true;
    } catch (err) {
      console.error('[SovereignKnowledge] Add to vault failed:', err);
      return false;
    }
  }

  /**
   * Build a unified "Sovereign Context" block.
   */
  async buildSovereignContext(query: string): Promise<string> {
    const [contactCtx, fileCtx] = await Promise.all([
      this.getContactContext(query),
      this.getFileContext(query),
    ]);

    let fullCtx = '\n\n─── SOVEREIGN CONTEXT ───\n';
    if (!contactCtx && !fileCtx) return '';

    if (contactCtx) fullCtx += contactCtx + '\n';
    if (fileCtx) fullCtx += fileCtx + '\n';

    fullCtx += '──────────────────────────\n';
    return fullCtx;
  }
}

export const sovereignKnowledgeService = new SovereignKnowledgeService();
