/**
 * KUSMUS V1.0 — Kushub Skill Runner
 * Executes Kushub skills and maps them to results.
 */
import {getSkillById} from '../skills/registry';
import {nativeIntentService} from './NativeIntentService';
import {pythonBridgeService} from './PythonBridgeService';
import {contextModeService} from './ContextModeService';
import {ragService} from './RagService';

export interface SkillResult {
  success: boolean;
  data?: any;
  error?: string;
  actionTaken?: string;
}

class SkillRunner {
  /**
   * Run a skill by name with parameters.
   */
  async runSkill(skillName: string, params: any): Promise<SkillResult> {
    console.log(`[SkillRunner] Executing: ${skillName}`, params);

    if (skillName === 'python_interpreter') {
      const code = params.code || params.script || '';
      const result = await pythonBridgeService.executeDynamicPython(code);
      return {
        success: result.success,
        data: result.data,
        error: result.error,
        actionTaken: 'python',
      };
    }

    // 1. Check for Native Intents first (WhatsApp, Maps, etc.)
    if (skillName === 'whatsapp_send') {
      const ok = await nativeIntentService.execute({
        type: 'whatsapp',
        payload: params,
      });
      return {success: ok, actionTaken: 'whatsapp'};
    }

    if (skillName === 'open_maps') {
      const ok = await nativeIntentService.execute({
        type: 'maps',
        payload: params,
      });
      return {success: ok, actionTaken: 'maps'};
    }

    if (skillName === 'sms_send') {
      const ok = await nativeIntentService.execute({
        type: 'sms',
        payload: params,
      });
      return {success: ok, actionTaken: 'sms'};
    }

    if (skillName === 'phone_call') {
      const ok = await nativeIntentService.execute({
        type: 'phone',
        payload: params,
      });
      return {success: ok, actionTaken: 'phone'};
    }

    if (skillName === 'open_browser') {
      const ok = await nativeIntentService.execute({
        type: 'browser',
        payload: params,
      });
      return {success: ok, actionTaken: 'browser'};
    }

    if (skillName === 'email_send') {
      const ok = await nativeIntentService.execute({
        type: 'email',
        payload: params,
      });
      return {success: ok, actionTaken: 'email'};
    }

    if (skillName === 'calendar_add') {
      const ok = await nativeIntentService.execute({
        type: 'calendar',
        payload: params,
      });
      return {success: ok, actionTaken: 'calendar'};
    }

    // 1b. Dynamic Python Interpreter (AI writing its own code)
    if (skillName === 'python_interpreter') {
      const code = params.code;
      if (!code)
        return {success: false, error: 'No code provided for interpreter.'};

      const result = await pythonBridgeService.executeDynamicPython(
        code,
        params.params,
      );
      return {
        success: result.success,
        data: result.data,
        error: result.error,
        actionTaken: 'python_interpreter',
      };
    }

    if (skillName === 'linguistic_learning') {
      const {language, batch_size = 10} = params;
      if (!language)
        return {success: false, error: 'No language specified for learning.'};

      const {linguisticService} = require('./LinguisticService');
      await linguisticService.curateLinguisticBatch(language, batch_size);

      return {
        success: true,
        actionTaken: `linguistic_learning_${language}`,
      };
    }

    if (skillName === 'bluetooth_control') {
      const ok = await nativeIntentService.execute({
        type: 'bluetooth',
        payload: params,
      });
      return {success: ok, actionTaken: 'bluetooth'};
    }

    if (skillName === 'wifi_control') {
      const ok = await nativeIntentService.execute({
        type: 'wifi',
        payload: params,
      });
      return {success: ok, actionTaken: 'wifi'};
    }

    if (skillName === 'satellite_burst') {
      const ok = await nativeIntentService.execute({
        type: 'satellite',
        payload: params,
      });
      return {success: ok, actionTaken: 'satellite'};
    }

    // 2. Check for Kushub Skills in registry
    const skill = getSkillById(skillName);
    const rawResult = skill 
      ? await this.executeSkillLogic(skill.id, params)
      : await this.handleFallbackSkill(skillName, params);

    // 3. Wrap EVERYTHING in ContextMode Sandbox for token optimization
    const summary = await contextModeService.processInSandbox(rawResult);
    
    return {
      ...rawResult,
      data: summary, // Only summary reaches the LLM context
    };
  }

  private async executeSkillLogic(
    id: string,
    params: any,
  ): Promise<SkillResult> {
    const skill = getSkillById(id);

    // If the skill has a Python source, route it via the bridge
    if (skill && skill.source.endsWith('.py')) {
      const result = await pythonBridgeService.executeRemoteSkill(id, params);
      return {
        success: result.success,
        data: result.data,
        error: result.error,
        actionTaken: id,
      };
    }

    switch (id) {
      case 'real-estate-roi':
        return this.runRealEstateROI(params);
      case 'brand-logic':
        return this.runBrandLogic(params);
      case 'pdf_rag_ingest':
        return this.runPdfRag(params);
      case 'image_ocr_extract':
        return this.runImageOcr(params);
      case 'voice_cloning_profile':
        return this.runVoiceCloning(params);
      default:
        return {success: false, error: 'Skill implementation pending.'};
    }
  }

  private async runPdfRag(params: any): Promise<SkillResult> {
    const res = await ragService.ingestAndQueryPdf(
      params.query,
      params.folder_path,
      params.file_uri,
    );
    return {
      success: res.success,
      data: res.context,
      error: res.success ? undefined : res.message,
    };
  }

  private async runImageOcr(params: any): Promise<SkillResult> {
    const res = await ragService.extractTextFromImage(params.image_uri);
    return {
      success: res.success,
      data: res.text,
      error: res.success ? undefined : res.message,
    };
  }

  private async runVoiceCloning(params: any): Promise<SkillResult> {
    const res = await ragService.cloneVoice(params.audio_uri, params.voice_name);
    return {
      success: res.success,
      data: { voiceId: res.voiceId, message: res.message },
      error: res.success ? undefined : res.message,
    };
  }

  private runRealEstateROI(params: any): SkillResult {
    const {purchase_price, monthly_rent, holding_period_years = 5} = params;
    const annualRent = monthly_rent * 12;
    const totalRent = annualRent * holding_period_years;
    const appreciation = purchase_price * (0.12 * holding_period_years); // 12% annual est
    const totalReturn = totalRent + appreciation;
    const roi = (totalReturn / purchase_price) * 100;

    return {
      success: true,
      data: {
        total_naira_return: totalReturn,
        roi_percentage: roi.toFixed(2),
        annual_yield: ((annualRent / purchase_price) * 100).toFixed(2),
        estimated_appreciation: appreciation,
      },
    };
  }

  private runBrandLogic(params: any): SkillResult {
    const {brand_name, industry, tone = 'Professional'} = params;
    return {
      success: true,
      data: {
        strategy: `Brand strategy for ${brand_name} in ${industry} with a ${tone} tone.`,
        content_pillars: [
          'Educational Insights',
          'Customer Stories',
          'Behind the Scenes',
        ],
        recommended_platforms: ['LinkedIn', 'Instagram'],
      },
    };
  }

  private handleFallbackSkill(name: string, params: any): SkillResult {
    return {
      success: false,
      error: `Skill '${name}' is not registered in Kushub Registry.`,
    };
  }
}

export const skillRunner = new SkillRunner();
