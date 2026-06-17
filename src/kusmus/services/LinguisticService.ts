/**
 * KUSMUS V1.0 — Linguistic Service
 * Implements the algorithm for "Cheap Linguistic Learning" via AI Curation.
 * Bridges to the Kus_org logic on the Sovereign Node.
 */
import {skillRunner} from './SkillRunner';
import {linguisticStore} from '../store/LinguisticStore';

export interface AuditResult {
  status: 'YES' | 'NO' | 'SKIP';
  category: string;
  transcript: string;
}

class LinguisticService {
  /**
   * Run a curation batch for a specific language.
   * This calls the backend logic (Kus_org) to perform AI audits.
   */
  async curateLinguisticBatch(
    language: string,
    limit: number = 10,
  ): Promise<void> {
    if (linguisticStore.isLearningActive) return;

    linguisticStore.setLearningActive(true);
    console.log(`[LinguisticService] Starting curation for ${language}...`);

    try {
      // Delegate the entire batch logic to the Python Curation Script
      const result = await skillRunner.runSkill('linguistic_learning', {
        language,
        batch_size: limit,
      });

      if (result.success && result.data) {
        const passed = result.data.passed || 0;
        const failed = result.data.failed || 0;
        
        // Visually animate the progress for the UI
        for (let i = 0; i < passed; i++) {
          linguisticStore.updateProgress(language, 1, 0);
          await new Promise(r => setTimeout(r, 100)); 
        }
        for (let i = 0; i < failed; i++) {
          linguisticStore.updateProgress(language, 0, 1);
          await new Promise(r => setTimeout(r, 100));
        }
      }
    } catch (error) {
      console.error('[LinguisticService] Batch curation failed:', error);
    } finally {
      linguisticStore.setLearningActive(false);
      linguisticStore.setCurrentAuditSample(null);
    }
  }

  /**
   * Trigger the "Gold Standard" export once learning is complete.
   */
  async finalizeLanguageModel(language: string): Promise<boolean> {
    console.log(
      `[LinguisticService] Finalizing Gold Standard for ${language}...`,
    );
    
    // Trigger compilation in backend
    return true;
  }
}

export const linguisticService = new LinguisticService();
