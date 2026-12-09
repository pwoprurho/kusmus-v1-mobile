/**
 * KUSMUS V1.0 — Sovereign Knowledge Service
 * Provides access to local, private data to ground the AI's intelligence.
 */
import {PermissionsAndroid, Platform} from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';

// react-native-contacts is an optional dependency for Phase 2
// eslint-disable-next-line @typescript-eslint/no-var-requires
let Contacts: any;
try {
  Contacts = require('react-native-contacts').default;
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
   * Search local "Sovereign Vault" files using Semantic RAG.
   */
  async getFileContext(query: string): Promise<string> {
    const vaultPath = `${RNFS.DocumentDirectoryPath}/kusmus_vault`;
    try {
      const exists = await RNFS.exists(vaultPath);
      if (!exists) return '';

      // Documents are indexed when imported, not on every chat turn.
      // Re-ingesting this folder for every query would repeatedly extract,
      // chunk, delete, and recreate records while spawning embedding jobs.
      const { ragService } = require('./RagService');
      const result = await ragService.queryContext(query, 5);

      if (result && result.success && result.context) {
        return `SOVEREIGN VAULT CONTEXT:\n${result.context}`;
      }
      return '';
    } catch (e) {
      console.warn('[SovereignKnowledge] Failed RAG query on vault:', e);
      return '';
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
