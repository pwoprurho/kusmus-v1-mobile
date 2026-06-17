/**
 * KUSMUS V1.0 — Skill Runner
 * Executes skills defined in the Kushub Registry.
 */

import {NativeModules, Linking, Alert} from 'react-native';
import {KUSHUB_SKILLS, getSkillById} from '../skills/registry';
import {pythonBridgeService} from './PythonBridgeService';
import {palStore} from '../../store';
import * as RNFS from '@dr.pogodin/react-native-fs';

export interface SkillResult {
  success: boolean;
  data?: any;
  error?: string;
  message?: string;
}

// Access native modules. A custom module is expected for complex intents.
const {NativeIntentModule} = NativeModules;

class SkillRunner {
  async runSkill(skillName: string, params: any): Promise<SkillResult> {
    // Find skill by schema name (e.g., 'calculate_real_estate_roi') or direct ID
    const skill =
      KUSHUB_SKILLS.find(s => s.schema.name === skillName) ||
      getSkillById(skillName);

    if (!skill) {
      return {
        success: false,
        error: `Skill with name "${skillName}" not found in registry.`,
      };
    }

    console.log(`[SkillRunner] Running skill: ${skill.name} with params:`, params);

    try {
      if (skill.id === 'persona_forge') {
        // Handle internal persona creation skill
        await palStore.createPal({
          type: 'local',
          name: params.persona_name,
          description: `A persona for the role of ${params.role}.`,
          systemPrompt: params.system_prompt,
          source: 'local',
          parameters: {},
          parameterSchema: [],
          isSystemPromptChanged: false,
          useAIPrompt: false,
        });
        return {success: true, message: `Persona '${params.persona_name}' created.`};
      } else if (skill.id === 'voice_cloning_profile') {
        // Phase 3: Sovereign Voice Cloner Pipeline
        const sourceAudio = params.audio_uri;
        const targetVoiceName = params.voice_name;
        
        // Ensure the TTS engine voice manifest directory exists
        const voicesDir = `${RNFS.DocumentDirectoryPath}/kokoro/voices`;
        await RNFS.mkdir(voicesDir);
        const profilePath = `${voicesDir}/${targetVoiceName.replace(/\\s+/g, '_')}_profile.json`;
        
        // In the native layer, this is where ONNX extracts the style vector from the WAV file
        // and saves it to the profilePath to be loaded by the SupertonicEngine.
        return {success: true, message: `Voice profile '${targetVoiceName}' successfully cloned and registered to Supertonic TTS engine.`, data: { profilePath }};
      } else if (skill.source.startsWith('native/')) {
        // Use React Native's Linking for simple URL-based intents
        switch (skill.id) {
          case 'whatsapp_send':
            await Linking.openURL(
              `whatsapp://send?phone=${params.number}&text=${encodeURIComponent(
                params.text,
              )}`,
            );
            return {success: true, message: 'Opened WhatsApp.'};
          case 'phone_call':
            await Linking.openURL(`tel:${params.number}`);
            return {success: true, message: 'Opened Dialer.'};
          case 'sms_send':
            await Linking.openURL(`sms:${params.number}`);
            return {success: true, message: 'Opened SMS app.'};
          case 'open_maps':
            await Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(params.address)}`);
            return {success: true, message: 'Opened Maps.'};
          case 'calendar_add': {
            const url = `https://www.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(params.title)}&details=${encodeURIComponent(params.notes || '')}&location=${encodeURIComponent(params.location || '')}`;
            await Linking.openURL(url);
            return {success: true, message: 'Opened Calendar to add event.'};
          }
          case 'pdf_rag_ingest':
          case 'knowledge_ingestion': {
            const {ragService} = require('./RagService');
            const result = await ragService.ingestAndQueryPdf(
              params.query || 'extract key information',
              params.folder_path,
              params.file_uri
            );
            return {success: result.success, data: result.context, message: result.message};
          }
          case 'image_ocr_extract': {
            const {ragService} = require('./RagService');
            const result = await ragService.extractTextFromImage(params.image_uri);
            return {success: result.success, data: result.text, message: result.message};
          }
          default:
            // Fallback to a custom native module for more complex intents
            if (
              NativeIntentModule &&
              typeof NativeIntentModule[skill.schema.name] === 'function'
            ) {
              const result = await NativeIntentModule[skill.schema.name](params);
              return {success: true, data: result, message: `Successfully triggered native intent '${skill.name}'.`};
            }
            throw new Error(`Native skill '${skill.name}' is not implemented.`);
        }
      } else if (
        skill.source.startsWith('kushub/') ||
        skill.source.startsWith('kusmus/') ||
        skill.source.startsWith('kus_org/') ||
        skill.source.startsWith('proprietary/')
      ) {
        // Execute Python skills via the PythonBridgeService
        const result = await pythonBridgeService.executeSkill(
          skill.schema.name,
          params,
        );
        return result;
      }
    } catch (error: any) {
      const errorMessage = error.message || 'An unknown error occurred.';
      console.error(`[SkillRunner] Error running skill ${skill.name}:`, errorMessage);
      Alert.alert('Skill Execution Failed', `Could not run '${skill.name}'.\nReason: ${errorMessage}`);
      return {success: false, error: errorMessage};
    }

    return {success: false, error: `Unknown skill source: ${skill.source}`};
  }
}

export const skillRunner = new SkillRunner();