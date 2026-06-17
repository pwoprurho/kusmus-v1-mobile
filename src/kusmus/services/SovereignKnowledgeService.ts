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
  // Use a dynamic string to hide the import from the TypeScript compiler
  const lib = 'react-native-contacts';
  Contacts = require(lib).default;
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
      if (!exists) return '';

      const files = await RNFS.readDir(vaultPath);
      // Simple keyword match for V1.0
      const matches = files.filter(
        f => f.name.toLowerCase().includes(query.toLowerCase()) && f.isFile(),
      );

      if (matches.length === 0) return '';

      const topFile = matches[0];
      const content = await RNFS.readFile(topFile.path, 'utf8');
      return `LOCAL FILE (${topFile.name}):\n${content.substring(0, 500)}...`;
    } catch (e) {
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
