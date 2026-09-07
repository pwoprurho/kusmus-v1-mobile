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
  plotImagePath?: string;
  plotFilePath?: string;
  plotBase64?: string;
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

    if (skillName === 'lookie_vision') {
      const mode = params?.mode || 'ocr';
      if (mode === 'ocr') {
        try {
          const {launchCamera} = require('react-native-image-picker');
          const NativeOCR = require('../../NativeOCR').default;
          const result = await launchCamera({mediaType: 'photo', quality: 0.8});
          if (result.assets && result.assets.length > 0 && result.assets[0].uri) {
            const recognizedText = await NativeOCR.recognizeText(result.assets[0].uri);
            return {
              success: true,
              data: recognizedText || 'No text detected in camera capture.',
              actionTaken: 'lookie_ocr',
            };
          }
          return {success: false, error: 'Camera capture was cancelled.'};
        } catch (e: any) {
          return {success: false, error: e?.message || String(e)};
        }
      }
      return {
        success: true,
        data: `Lookie Vision mode '${mode}' ready. Point camera at object or text.`,
        actionTaken: `lookie_${mode}`,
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

    // Remote Python execution has been disabled immediately.
    if (skill && skill.source.endsWith('.py')) {
      console.warn(`[SkillRunner] Remote skill execution for '${id}' has been disabled.`);
      return {
        success: false,
        error: `Remote execution of skill '${id}' is disabled.`,
      };
    }

    switch (id) {
      case 'pdf_rag_ingest':
        return this.runPdfRag(params);
      case 'image_ocr_extract':
        return this.runImageOcr(params);
      case 'voice_cloning_profile':
        return this.runVoiceCloning(params);
      case 'web_search':
        return this.runWebSearch(params);
      case 'web_scraper':
        return this.runWebScraper(params);
      case 'web_crawler':
        return this.runWebCrawler(params);
      case 'analyze_health_data':
        return this.runAnalyzeHealthData(params);
      case 'generate_presentation':
        return this.runGeneratePresentation(params);
      case 'read_calendar_events':
        return this.runReadCalendarEvents(params);
      case 'fetch_stock_ticker':
        return this.runFetchStockTicker(params);
      default:
        return {success: false, error: 'Skill implementation pending.'};
    }
  }

  private async runWebSearch(params: any): Promise<SkillResult> {
    const safeQuery = JSON.stringify(params.query || "");
    const safeNumResults = parseInt(params.num_results) || 5;
    const code = `
import json
try:
    from duckduckgo_search import DDGS
    results = DDGS().text(${safeQuery}, max_results=${safeNumResults})
    print(json.dumps(results))
except Exception as e:
    print(json.dumps({"error": str(e)}))
`;
    const result = await pythonBridgeService.executeDynamicPython(code);
    return {
      success: result.success,
      data: result.data,
      error: result.error,
    };
  }

  private async runWebScraper(params: any): Promise<SkillResult> {
    const safeUrl = JSON.stringify(params.url || "");
    const code = `
import json
import requests
try:
    from bs4 import BeautifulSoup
    res = requests.get(${safeUrl}, timeout=10)
    soup = BeautifulSoup(res.text, 'html.parser')
    for script in soup(["script", "style"]):
        script.extract()
    text = soup.get_text(separator=' ', strip=True)
    print(json.dumps({"text": text[:5000]}))
except Exception as e:
    print(json.dumps({"error": str(e)}))
`;
    const result = await pythonBridgeService.executeDynamicPython(code);
    return {
      success: result.success,
      data: result.data,
      error: result.error,
    };
  }

  private async runWebCrawler(params: any): Promise<SkillResult> {
    const safeStartUrl = JSON.stringify(params.start_url || "");
    const code = `
import json
import requests
from urllib.parse import urljoin
try:
    from bs4 import BeautifulSoup
    res = requests.get(${safeStartUrl}, timeout=10)
    soup = BeautifulSoup(res.text, 'html.parser')
    links = []
    for a in soup.find_all('a', href=True):
        href = a['href']
        if href.startswith('/'):
            href = urljoin(${safeStartUrl}, href)
        if href not in links and href.startswith('http'):
            links.append(href)
    print(json.dumps({"links": links[:20]}))
except Exception as e:
    print(json.dumps({"error": str(e)}))
`;
    const result = await pythonBridgeService.executeDynamicPython(code);
    return {
      success: result.success,
      data: result.data,
      error: result.error,
    };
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



  private async runAnalyzeHealthData(params: any): Promise<SkillResult> {
    const { openBodyService } = require('./OpenBodyService');
    const summary = await openBodyService.getRecentHealthSummary();
    if (!summary) {
      return { success: false, error: 'Failed to retrieve or map health data.' };
    }
    return {
      success: true,
      data: summary,
    };
  }

  private async runGeneratePresentation(params: any): Promise<SkillResult> {
    const safeTopic = JSON.stringify(params.topic || "Default Topic");
    const safeData = JSON.stringify(params.dataPoints || []);
    
    const code = `
import json
try:
    from presenton import Presenton
    # This assumes the presenton Python SDK exposes a simple generator
    generator = Presenton()
    output_path = generator.generate_from_data(topic=${safeTopic}, data_points=${safeData})
    print(json.dumps({"success": True, "path": output_path}))
except ImportError:
    print(json.dumps({"success": False, "error": "presenton-python-sdk not installed"}))
except Exception as e:
    print(json.dumps({"success": False, "error": str(e)}))
`;
    const result = await pythonBridgeService.executeDynamicPython(code);
    return {
      success: result.success,
      data: result.data,
      error: result.error,
    };
  }

  private async runReadCalendarEvents(params: any): Promise<SkillResult> {
    try {
      const RNCalendarEvents = require('react-native-calendar-events').default;
      const status = await RNCalendarEvents.requestPermissions();
      if (status !== 'authorized') {
        return { success: false, error: 'Calendar permission denied.' };
      }
      
      const startDate = new Date();
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + 7);
      
      const events = await RNCalendarEvents.fetchAllEvents(
        startDate.toISOString(),
        endDate.toISOString()
      );
      
      return {
        success: true,
        data: events,
      };
    } catch (e: any) {
      return { success: false, error: e?.message || String(e) };
    }
  }

  private async runFetchStockTicker(params: any): Promise<SkillResult> {
    const safeSymbol = JSON.stringify(params.symbol || "AAPL");
    const code = `
import json
try:
    import yfinance as yf
    ticker = yf.Ticker(${safeSymbol})
    info = ticker.info
    # Extract only essential data to avoid token bloat
    summary = {
      "symbol": info.get("symbol"),
      "shortName": info.get("shortName"),
      "currentPrice": info.get("currentPrice"),
      "previousClose": info.get("previousClose"),
      "marketCap": info.get("marketCap"),
      "fiftyTwoWeekHigh": info.get("fiftyTwoWeekHigh"),
      "fiftyTwoWeekLow": info.get("fiftyTwoWeekLow"),
      "recommendationKey": info.get("recommendationKey")
    }
    print(json.dumps({"success": True, "data": summary}))
except Exception as e:
    print(json.dumps({"success": False, "error": str(e)}))
`;
    const result = await pythonBridgeService.executeDynamicPython(code);
    return {
      success: result.success,
      data: result.data,
      error: result.error,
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
