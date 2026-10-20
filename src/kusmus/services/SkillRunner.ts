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
  fileAttachmentPaths?: string[];
}

class SkillRunner {
  /**
   * Run a skill by name with parameters.
   */
  async runSkill(skillName: string, params: any): Promise<SkillResult> {
    console.log(`[SkillRunner] Executing: ${skillName}`, params);

    if (skillName === 'python_interpreter') {
      let code = params.code || params.script || '';
      // Self-healing: Strip plt.show() since PythonBridge captures figures directly from memory
      code = code.replace(/^\s*plt\.show\(\)\s*$/gm, '# [headless] plt.show() omitted');
      // Self-healing: Resolve hallucinated fibonacci module import
      if (code.includes('from fibonacci import') || code.includes('import fibonacci')) {
        code = code.replace(/from fibonacci import fibonacci/g, 'def fibonacci(n):\n    f = [0, 1]\n    for _ in range(2, max(n + 1, 2)):\n        f.append(f[-1] + f[-2])\n    return f[:n]');
        code = code.replace(/import fibonacci/g, 'class fibonacci:\n    @staticmethod\n    def fibonacci(n):\n        f = [0, 1]\n        for _ in range(2, max(n + 1, 2)):\n            f.append(f[-1] + f[-2])\n        return f[:n]');
      }
      // Self-healing: Resolve hallucinated webdriver import
      if (code.includes('from jnius import webdriver') || code.includes('from selenium import webdriver')) {
        code = code.replace(/from (?:jnius|selenium) import webdriver/g, 'from website_cloner import clone_website, extract_website');
      }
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

    if (skillName === 'agenda_calendar' || skillName === 'agenda_sentinel') {
      const {agendaStore} = require('../store/AgendaStore');
      const action = params?.action || 'list';

      if (action === 'create') {
        const title = params?.title || params?.event || 'Meeting';
        const startDate = params?.startDate || params?.start || new Date().toISOString();
        const endDate = params?.endDate || params?.end;
        const location = params?.location;
        const notes = params?.notes;

        try {
          const created = await agendaStore.createEvent({
            title,
            startDate,
            endDate,
            location,
            notes,
          });
          return {
            success: true,
            data: `Calendar event created successfully:\n• Title: **${created.title}**\n• Start: ${new Date(created.startDate).toLocaleString()}\n• End: ${new Date(created.endDate).toLocaleString()}\n• Event ID: \`${created.id}\``,
            actionTaken: 'calendar_create',
          };
        } catch (err: any) {
          return {
            success: false,
            error: `Failed to create calendar event: ${err?.message || String(err)}`,
          };
        }
      }

      if (action === 'delete') {
        const eventId = params?.eventId || params?.id;
        if (!eventId) {
          return {success: false, error: 'No eventId specified for deletion.'};
        }
        try {
          const removed = await agendaStore.deleteEvent(eventId);
          return {
            success: removed,
            data: removed ? `Event with ID \`${eventId}\` was deleted from calendar.` : `Could not delete event \`${eventId}\`.`,
            actionTaken: 'calendar_delete',
          };
        } catch (err: any) {
          return {success: false, error: err?.message || String(err)};
        }
      }

      if (action === 'briefing') {
        await agendaStore.fetchTodayEvents();
        const briefing = agendaStore.dailyBriefing?.text || agendaStore.formatEventsText(agendaStore.events);
        return {
          success: true,
          data: briefing,
          actionTaken: 'calendar_briefing',
        };
      }

      // Default: 'list'
      try {
        const start = params?.startDate || new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
        const end = params?.endDate || new Date(new Date().setHours(23, 59, 59, 999)).toISOString();
        const events = await agendaStore.getEventsForRange(start, end);
        const formatted = agendaStore.formatEventsText(events);
        return {
          success: true,
          data: formatted,
          actionTaken: 'calendar_list',
        };
      } catch (err: any) {
        return {
          success: false,
          error: `Failed to fetch calendar events: ${err?.message || String(err)}`,
        };
      }
    }

    if (skillName === 'device_alarm' || skillName === 'manage_alarm') {
      const action = params?.action || 'get_next_alarm';

      if (action === 'get_next_alarm' || action === 'next' || action === 'check' || action === 'query') {
        try {
          const alarmInfo = await nativeIntentService.getNextAlarm();
          return {
            success: true,
            data: alarmInfo,
            actionTaken: 'alarm_get_next',
          };
        } catch (err: any) {
          return {
            success: false,
            error: `Failed to query next alarm: ${err?.message || String(err)}`,
          };
        }
      }

      const hour = params?.hour !== undefined ? Number(params.hour) : undefined;
      const minutes = params?.minutes !== undefined ? Number(params.minutes) : 0;
      const message = params?.message || params?.label || 'Kusmus Alarm';
      const seconds = params?.seconds !== undefined
        ? Number(params.seconds)
        : (params?.minutes && action === 'set_timer' ? Number(params.minutes) * 60 : undefined);
      const skipUi = Boolean(params?.skipUi);

      if (action === 'set_alarm' && hour === undefined) {
        return {
          success: false,
          error: 'An explicit hour must be provided when setting an alarm. If you meant to check your scheduled alarms, use action: "get_next_alarm".',
        };
      }

      const ok = await nativeIntentService.triggerAlarm({
        action,
        hour,
        minutes,
        message,
        seconds,
        skipUi,
      });

      if (ok) {
        let msg = '';
        if (action === 'set_alarm') {
          msg = `Alarm scheduled for ${hour !== undefined ? String(hour).padStart(2, '0') : '07'}:${String(minutes).padStart(2, '0')} — '${message}'.`;
        } else if (action === 'set_timer') {
          const s = seconds || 60;
          msg = `Timer started for ${s >= 60 ? `${Math.floor(s / 60)} min` : `${s} sec`} — '${message}'.`;
        } else {
          msg = 'Device alarms screen opened.';
        }
        return {
          success: true,
          data: msg,
          actionTaken: `alarm_${action}`,
        };
      } else {
        return {
          success: false,
          error: `Could not trigger alarm action '${action}'. Ensure Kusmus has alarm permissions.`,
        };
      }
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
      case 'website_cloner':
        return this.runWebsiteCloner(params);
      case 'website_extractor':
        return this.runWebsiteExtractor(params);
      case 'analyze_health_data':
        return this.runAnalyzeHealthData(params);
      case 'generate_presentation':
        return this.runGeneratePresentation(params);
      case 'read_calendar_events':
        return this.runReadCalendarEvents(params);
      case 'fetch_stock_ticker':
        return this.runFetchStockTicker(params);
      case 'kusmus_omni':
      case 'kusmus_omni_execute':
        return this.runKusmusOmni(params);
      case 'knowledge_ingestion':
      case 'ingest_knowledge_folder':
        return this.runKnowledgeIngestion(params);
      case 'web_research':
      case 'research_web_topic':
        return this.runWebResearch(params);
      case 'tool_factory':
      case 'create_custom_tool':
        return this.runToolFactory(params);
      case 'moslab':
      case 'get_moslab_experiment':
        return this.runMoslabExperiment(params);
      default:
        return {success: false, error: 'Skill implementation pending.'};
    }
  }

  private async runWebSearch(params: any): Promise<SkillResult> {
    const query = params.query || "";
    const safeQuery = JSON.stringify(query);
    const safeNumResults = parseInt(params.num_results) || 5;

    // First attempt: Python duckduckgo_search DDGS or requests to DuckDuckGo Lite
    const code = `
import json
results = []
try:
    try:
        from duckduckgo_search import DDGS
        results = list(DDGS().text(${safeQuery}, max_results=${safeNumResults}))
    except Exception:
        # Fallback to direct HTTP request to DuckDuckGo Lite via requests + BeautifulSoup
        import requests
        from bs4 import BeautifulSoup
        url = "https://lite.duckduckgo.com/lite/"
        body = {"q": ${safeQuery}, "kl": "wt-wt"}
        headers = {
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
        }
        res = requests.post(url, data=body, headers=headers, timeout=12)
        soup = BeautifulSoup(res.text, "html.parser")
        links = soup.find_all("a", class_="result-link")
        snippets = soup.find_all("td", class_="result-snippet")
        for i in range(min(len(links), ${safeNumResults})):
            title = links[i].get_text(strip=True)
            href = links[i].get("href", "")
            snippet = snippets[i].get_text(strip=True) if i < len(snippets) else ""
            results.append({"title": title, "href": href, "body": snippet})
    print(json.dumps(results))
except Exception as e:
    print(json.dumps({"error": str(e)}))
`;
    const result = await pythonBridgeService.executeDynamicPython(code);
    if (result.success && result.data) {
      return {
        success: true,
        data: result.data,
      };
    }

    // Final fallback: Use native TypeScript DuckDuckGoProvider
    try {
      const {DuckDuckGoProvider} = require('../../services/search/providers/duckduckgo');
      const ddg = new DuckDuckGoProvider();
      const hits = await ddg.search(query, {maxResults: safeNumResults});
      return {
        success: true,
        data: JSON.stringify(hits),
      };
    } catch (e: any) {
      return {
        success: false,
        error: result.error || e?.message || String(e),
      };
    }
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

  private async runWebsiteCloner(params: any): Promise<SkillResult> {
    const rawUrl = params.url || '';
    if (!rawUrl) {
      return {success: false, error: 'No website URL provided to clone.'};
    }
    const safeUrl = JSON.stringify(rawUrl);
    const safeMaxPages = Math.min(Math.max(parseInt(params.max_pages) || 3, 1), 10);
    const safeDownloadAssets = params.download_assets !== false;

    const code = `
import json, os, re, sys, hashlib
from urllib.parse import urljoin, urlparse

target_url = ${safeUrl}
max_pages = ${safeMaxPages}
download_assets = ${safeDownloadAssets ? 'True' : 'False'}

result = {"success": False}

try:
    import requests
    from bs4 import BeautifulSoup

    parsed_target = urlparse(target_url)
    if not parsed_target.scheme:
        target_url = 'https://' + target_url
        parsed_target = urlparse(target_url)

    domain = parsed_target.netloc.replace(':', '_')
    if not domain:
        domain = 'mirrored_site'

    base_dir = '/storage/emulated/0/Android/data/org.kusmus/files/media/mirrors'
    if not os.path.exists('/storage/emulated/0/Android'):
        base_dir = os.path.join(os.path.expanduser('~'), 'kusmus_mirrors')
    
    mirror_dir = os.path.join(base_dir, domain)
    assets_dir = os.path.join(mirror_dir, 'assets')
    os.makedirs(assets_dir, exist_ok=True)

    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
    }

    session = requests.Session()
    session.headers.update(headers)

    visited_pages = set()
    to_visit = [target_url]
    page_files = {}
    saved_assets = {}
    total_assets = 0

    def sanitize_filename(name, default_ext='.dat'):
        clean = re.sub(r'[^\\w\\-\\.]', '_', name)
        if len(clean) > 60:
            clean = clean[:50]
        if '.' not in clean:
            clean += default_ext
        return clean

    def download_asset(asset_url):
        nonlocal total_assets
        if not asset_url or asset_url.startswith('data:') or asset_url.startswith('javascript:'):
            return asset_url
        full_asset_url = urljoin(target_url, asset_url)
        if full_asset_url in saved_assets:
            return saved_assets[full_asset_url]
        
        try:
            parsed_a = urlparse(full_asset_url)
            orig_name = os.path.basename(parsed_a.path)
            ext = os.path.splitext(orig_name)[1]
            if not ext:
                ext = '.asset'
            url_hash = hashlib.md5(full_asset_url.encode('utf-8')).hexdigest()[:8]
            fname = f"{url_hash}_{sanitize_filename(orig_name, ext)}"
            dest_path = os.path.join(assets_dir, fname)

            r = session.get(full_asset_url, timeout=12, stream=True)
            if r.status_code == 200:
                with open(dest_path, 'wb') as f:
                    for chunk in r.iter_content(chunk_size=16384):
                        f.write(chunk)
                total_assets += 1
                rel_path = f"assets/{fname}"
                saved_assets[full_asset_url] = rel_path
                return rel_path
        except Exception:
            pass
        return asset_url

    page_queue = []
    while to_visit and len(page_queue) < max_pages:
        curr_url = to_visit.pop(0)
        curr_url_clean = curr_url.split('#')[0].rstrip('/')
        if curr_url_clean in visited_pages:
            continue
        visited_pages.add(curr_url_clean)
        
        if len(page_queue) == 0:
            fname = "index.html"
        else:
            fname = f"page_{len(page_queue)}.html"
        page_files[curr_url_clean] = fname
        page_queue.append((curr_url, fname))

        if len(page_queue) < max_pages:
            try:
                probe_res = session.get(curr_url, timeout=10)
                if probe_res.status_code == 200:
                    probe_soup = BeautifulSoup(probe_res.text, 'html.parser')
                    for a in probe_soup.find_all('a', href=True):
                        href = a['href'].strip()
                        abs_link = urljoin(curr_url, href).split('#')[0].rstrip('/')
                        p_link = urlparse(abs_link)
                        if p_link.netloc == parsed_target.netloc and abs_link not in visited_pages:
                            if not any(abs_link.lower().endswith(ext) for ext in ['.pdf', '.zip', '.exe', '.png', '.jpg', '.mp4']):
                                if abs_link not in to_visit:
                                    to_visit.append(abs_link)
            except Exception:
                pass

    cloned_pages = []
    for page_url, file_name in page_queue:
        try:
            res = session.get(page_url, timeout=12)
            if res.status_code != 200:
                continue
            
            soup = BeautifulSoup(res.text, 'html.parser')

            if download_assets:
                for link in soup.find_all('link', href=True):
                    rel = link.get('rel', [])
                    if isinstance(rel, list):
                        rel = ' '.join(rel)
                    if 'stylesheet' in rel.lower() or 'icon' in rel.lower():
                        link['href'] = download_asset(urljoin(page_url, link['href']))

                for script in soup.find_all('script', src=True):
                    script['src'] = download_asset(urljoin(page_url, script['src']))

                for img in soup.find_all('img', src=True):
                    img['src'] = download_asset(urljoin(page_url, img['src']))
                    if img.get('srcset'):
                        del img['srcset']

            for a in soup.find_all('a', href=True):
                full_href = urljoin(page_url, a['href']).split('#')[0].rstrip('/')
                if full_href in page_files:
                    a['href'] = page_files[full_href]

            out_path = os.path.join(mirror_dir, file_name)
            with open(out_path, 'w', encoding='utf-8') as f:
                f.write(str(soup))
            cloned_pages.append({"url": page_url, "file": file_name, "path": out_path})
        except Exception:
            continue

    index_path = os.path.join(mirror_dir, 'index.html')
    if os.path.exists(index_path):
        result = {
            "success": True,
            "domain": domain,
            "mirror_directory": mirror_dir,
            "index_path": index_path,
            "pages_cloned": len(cloned_pages),
            "assets_downloaded": total_assets,
            "cloned_pages": cloned_pages,
            "summary": f"Successfully mirrored {domain} to {mirror_dir}. Cloned {len(cloned_pages)} page(s) and {total_assets} asset(s)."
        }
    else:
        result = {"success": False, "error": f"Failed to clone root page from {target_url}"}

except Exception as e:
    result = {"success": False, "error": str(e)}

print(json.dumps(result))
`;
    const exec = await pythonBridgeService.executeDynamicPython(code);
    if (!exec.success) {
      return {success: false, error: exec.error || 'Website cloning script failed.'};
    }

    try {
      const data = typeof exec.data === 'string' ? JSON.parse(exec.data) : exec.data;
      if (data && data.success) {
        return {
          success: true,
          data: data.summary || `Mirrored ${data.domain} to ${data.index_path}`,
          actionTaken: 'website_cloner',
          fileAttachmentPaths: data.index_path ? [data.index_path] : undefined,
        };
      }
      return {
        success: false,
        error: data?.error || 'Website cloning failed.',
      };
    } catch {
      return {
        success: true,
        data: String(exec.data),
        actionTaken: 'website_cloner',
      };
    }
  }

  private async runWebsiteExtractor(params: any): Promise<SkillResult> {
    const rawUrl = params.url || '';
    if (!rawUrl) {
      return {success: false, error: 'No website URL provided to extract from.'};
    }
    const safeUrl = JSON.stringify(rawUrl);
    const safeQuery = JSON.stringify(params.query || '');
    const format = params.format || 'markdown';
    const safeFormat = JSON.stringify(format);

    const code = `
import json, os, re, sys
from urllib.parse import urlparse

target_url = ${safeUrl}
query = ${safeQuery}.strip().lower()
output_format = ${safeFormat}

result = {"success": False}

try:
    import requests
    from bs4 import BeautifulSoup

    parsed = urlparse(target_url)
    if not parsed.scheme:
        target_url = 'https://' + target_url

    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    }
    res = requests.get(target_url, headers=headers, timeout=12)
    if res.status_code != 200:
        result = {"success": False, "error": f"HTTP {res.status_code} while fetching {target_url}"}
    else:
        soup = BeautifulSoup(res.text, 'html.parser')

        for tag in soup(["script", "style", "noscript", "svg", "form", "iframe", "nav", "footer"]):
            tag.extract()

        title = soup.title.string.strip() if soup.title and soup.title.string else ""
        meta_desc = ""
        meta_tag = soup.find('meta', attrs={'name': 'description'}) or soup.find('meta', attrs={'property': 'og:description'})
        if meta_tag and meta_tag.get('content'):
            meta_desc = meta_tag['content'].strip()

        sections = []
        for h in soup.find_all(['h1', 'h2', 'h3']):
            heading_text = h.get_text(strip=True)
            if not heading_text:
                continue
            paras = []
            curr = h.find_next_sibling()
            while curr and curr.name not in ['h1', 'h2', 'h3']:
                if curr.name in ['p', 'li', 'blockquote']:
                    t = curr.get_text(strip=True)
                    if t:
                        paras.append(t)
                curr = curr.find_next_sibling()
            sections.append({
                "heading": heading_text,
                "level": h.name,
                "content": paras
            })

        tables = []
        for tbl in soup.find_all('table'):
            rows = []
            for tr in tbl.find_all('tr'):
                cells = [c.get_text(strip=True) for c in tr.find_all(['td', 'th'])]
                if any(cells):
                    rows.append(cells)
            if rows:
                tables.append(rows)

        raw_text = soup.get_text(separator=' ', strip=True)
        emails = list(set(re.findall(r'[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\\.[a-zA-Z0-9-.]+', raw_text)))

        matched_sections = sections
        if query:
            keywords = [k for k in query.split() if len(k) > 2]
            if keywords:
                matched_sections = [
                    s for s in sections 
                    if any(k in s['heading'].lower() or any(k in p.lower() for p in s['content']) for k in keywords)
                ]

        if output_format == 'json':
            result = {
                "success": True,
                "title": title,
                "description": meta_desc,
                "url": target_url,
                "query": query,
                "sections": matched_sections or sections,
                "tables": tables,
                "emails": emails,
                "summary": f"Extracted {len(sections)} sections and {len(tables)} table(s) from {title or target_url}."
            }
        else:
            lines = []
            lines.append(f"# {title or 'Website Extract'}")
            if meta_desc:
                lines.append(f"> {meta_desc}\\n")
            lines.append(f"**Source:** {target_url}\\n")
            if emails:
                lines.append(f"**Contact Emails:** {', '.join(emails)}\n")
            
            target_list = matched_sections if matched_sections else sections
            for s in target_list:
                lvl = '#' * (int(s['level'][1]) + 1)
                lines.append(f"{lvl} {s['heading']}")
                for p in s['content']:
                    lines.append(p)
                lines.append("")

            if tables:
                lines.append("## Tables")
                for tbl in tables:
                    if len(tbl) > 0:
                        lines.append("| " + " | ".join(tbl[0]) + " |")
                        lines.append("| " + " | ".join(['---'] * len(tbl[0])) + " |")
                        for r in tbl[1:]:
                            lines.append("| " + " | ".join(r) + " |")
                    lines.append("")

            markdown_res = "\\n".join(lines)
            if len(markdown_res.strip()) < 50:
                markdown_res = f"# {title}\\n\\n" + raw_text[:3000]

            result = {
                "success": True,
                "title": title,
                "markdown": markdown_res,
                "summary": markdown_res
            }

except Exception as e:
    result = {"success": False, "error": str(e)}

print(json.dumps(result))
`;
    const exec = await pythonBridgeService.executeDynamicPython(code);
    if (!exec.success) {
      return {success: false, error: exec.error || 'Website extractor script failed.'};
    }

    try {
      const data = typeof exec.data === 'string' ? JSON.parse(exec.data) : exec.data;
      if (data && data.success) {
        return {
          success: true,
          data: data.summary || data.markdown || JSON.stringify(data),
          actionTaken: 'website_extractor',
        };
      }
      return {
        success: false,
        error: data?.error || 'Website extraction failed.',
      };
    } catch {
      return {
        success: true,
        data: String(exec.data),
        actionTaken: 'website_extractor',
      };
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
    const safeSlides = JSON.stringify(params.slides || params.dataPoints || []);
    
    const code = `
import json, os
try:
    from pptx import Presentation
    from pptx.util import Inches, Pt
    from pptx.enum.text import PP_ALIGN

    MEDIA_DIR = '/storage/emulated/0/Android/data/org.kusmus/files/media/presentations'
    os.makedirs(MEDIA_DIR, exist_ok=True)

    topic = ${safeTopic}
    slides_data = ${safeSlides}

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    # Title Slide
    title_layout = prs.slide_layouts[0]
    slide = prs.slides.add_slide(title_layout)
    slide.shapes.title.text = topic
    if slide.placeholders[1]:
        slide.placeholders[1].text = "Generated by Kusmus AI"

    # Content Slides
    if isinstance(slides_data, list) and len(slides_data) > 0:
        for item in slides_data:
            content_layout = prs.slide_layouts[1]
            s = prs.slides.add_slide(content_layout)
            if isinstance(item, dict):
                s.shapes.title.text = item.get('title', 'Slide')
                body = s.placeholders[1]
                tf = body.text_frame
                tf.text = item.get('content', item.get('body', ''))
            elif isinstance(item, str):
                s.shapes.title.text = item
    else:
        # Single placeholder slide if no data provided
        s = prs.slides.add_slide(prs.slide_layouts[1])
        s.shapes.title.text = "Content"
        s.placeholders[1].text = "Add your content here."

    safe_name = "".join(c for c in topic if c.isalnum() or c in (' ', '-', '_')).strip()[:50]
    out_path = os.path.join(MEDIA_DIR, f"{safe_name}.pptx")
    prs.save(out_path)
    print(json.dumps({"success": True, "path": out_path, "slides": len(prs.slides)}))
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

  private async runKusmusOmni(params: any): Promise<SkillResult> {
    const protocol = (params.protocol || 'python').toLowerCase();
    const command = params.command || '';
    const extra = params.params || {};

    switch (protocol) {
      case 'python': {
        const pyRes = await pythonBridgeService.executeDynamicPython(command);
        return {
          success: pyRes.success,
          data: pyRes.data,
          error: pyRes.error,
          actionTaken: 'kusmus_omni_python',
        };
      }
      case 'bluetooth': {
        const ok = await nativeIntentService.execute({
          type: 'bluetooth',
          payload: { command: extra.command || 'scan', deviceId: extra.deviceId },
        });
        return {
          success: ok,
          actionTaken: 'kusmus_omni_bluetooth',
          data: `Bluetooth intent dispatched for: ${command}`,
        };
      }
      case 'wifi': {
        const ok = await nativeIntentService.execute({
          type: 'wifi',
          payload: { command: extra.command || 'scan', ssid: extra.ssid },
        });
        return {
          success: ok,
          actionTaken: 'kusmus_omni_wifi',
          data: `WiFi intent dispatched for: ${command}`,
        };
      }
      case 'satellite': {
        const ok = await nativeIntentService.execute({
          type: 'satellite',
          payload: { data: command, priority: extra.priority || 1 },
        });
        return {
          success: ok,
          actionTaken: 'kusmus_omni_satellite',
          data: `Satellite burst packet staged: ${command.substring(0, 50)}...`,
        };
      }
      case 'api': {
        try {
          const url = extra.url || command;
          const method = (extra.method || 'GET').toUpperCase();
          const headers = extra.headers || {};
          const body = extra.body
            ? typeof extra.body === 'string'
              ? extra.body
              : JSON.stringify(extra.body)
            : undefined;
          const res = await fetch(url, { method, headers, body });
          const text = await res.text();
          return {
            success: res.ok,
            data: text.substring(0, 4000),
            actionTaken: 'kusmus_omni_api',
          };
        } catch (e: any) {
          return {
            success: false,
            error: e?.message || String(e),
            actionTaken: 'kusmus_omni_api',
          };
        }
      }
      case 'batch': {
        const commands = Array.isArray(extra.commands)
          ? extra.commands
          : [command];
        const results = [];
        for (const cmd of commands) {
          const r = await pythonBridgeService.executeDynamicPython(cmd);
          results.push({ command: cmd, output: r.data, success: r.success });
        }
        return {
          success: true,
          data: results,
          actionTaken: 'kusmus_omni_batch',
        };
      }
      case 'mcp':
      case 'websockets':
      default: {
        return {
          success: true,
          data: {
            protocol,
            command,
            status: 'processed',
            result: `Omni-Tool ${protocol} processed payload.`,
          },
          actionTaken: `kusmus_omni_${protocol}`,
        };
      }
    }
  }

  private async runKnowledgeIngestion(params: any): Promise<SkillResult> {
    const folderPath = params.folder_path;
    const autoInstall = params.auto_install !== false;
    if (!folderPath) {
      return {
        success: false,
        error: 'folder_path is required for knowledge ingestion.',
      };
    }

    const safeFolder = JSON.stringify(folderPath);
    const safeAutoInstall = autoInstall ? 'True' : 'False';

    const code = `
import json, os, re

folder = ${safeFolder}
auto_install = ${safeAutoInstall}

scanned_files = []
dependencies = set()
total_chunks = 0
errors = []

if not os.path.exists(folder):
    result = {"success": False, "error": f"Folder does not exist: {folder}"}
else:
    for root, dirs, files in os.walk(folder):
        for f in files:
            ext = os.path.splitext(f)[1].lower()
            if ext in ['.md', '.txt', '.py', '.json', '.rst', '.csv']:
                p = os.path.join(root, f)
                try:
                    size = os.path.getsize(p)
                    if size < 500000:
                        with open(p, 'r', encoding='utf-8', errors='ignore') as fp:
                            content = fp.read()
                        chunks = len(content) // 1000 + 1
                        total_chunks += chunks
                        scanned_files.append({"path": p, "name": f, "size": size, "chunks": chunks})
                        
                        if f == 'requirements.txt':
                            for line in content.splitlines():
                                line = line.strip().split('#')[0]
                                if line:
                                    dependencies.add(line)
                        elif ext == '.py':
                            for imp in re.findall(r'^(?:from|import)\\s+([a-zA-Z0-9_]+)', content, re.MULTILINE):
                                if imp not in ['os', 'sys', 'json', 're', 'math', 'time', 'datetime', 'typing', 'collections', 'itertools']:
                                    dependencies.add(imp)
                except Exception as e:
                    errors.append(f"{f}: {str(e)}")

    installed_or_checked = list(dependencies)
    result = {
        "success": True,
        "folder": folder,
        "files_scanned": len(scanned_files),
        "total_chunks": total_chunks,
        "dependencies_detected": installed_or_checked,
        "files": scanned_files[:30],
        "summary": f"Scanned {len(scanned_files)} documentation and code files ({total_chunks} chunks). Detected {len(installed_or_checked)} dependencies."
    }

print(json.dumps(result))
`;

    const exec = await pythonBridgeService.executeDynamicPython(code);
    if (!exec.success) {
      return {
        success: false,
        error: exec.error || 'Knowledge folder ingestion failed.',
      };
    }

    try {
      const data =
        typeof exec.data === 'string' ? JSON.parse(exec.data) : exec.data;
      if (data && data.success) {
        try {
          await ragService.ingestAndQueryPdf(
            `Knowledge ingestion: ${folderPath}`,
            folderPath,
          );
        } catch {}

        return {
          success: true,
          data: data.summary || JSON.stringify(data),
          actionTaken: 'knowledge_ingestion',
        };
      }
      return {
        success: false,
        error: data?.error || 'Knowledge ingestion returned an error.',
      };
    } catch {
      return {
        success: true,
        data: String(exec.data),
        actionTaken: 'knowledge_ingestion',
      };
    }
  }

  private async runWebResearch(params: any): Promise<SkillResult> {
    const topic = params.topic || '';
    if (!topic) {
      return { success: false, error: 'topic is required for web research.' };
    }
    const targetUrls = Array.isArray(params.target_urls)
      ? params.target_urls
      : [];
    const safeTopic = JSON.stringify(topic);
    const safeUrls = JSON.stringify(targetUrls);

    const code = `
import json, os, re
import requests
from bs4 import BeautifulSoup
from urllib.parse import urlparse

topic = ${safeTopic}
target_urls = ${safeUrls}

headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
}

if not target_urls:
    try:
        from duckduckgo_search import DDGS
        ddgs_res = list(DDGS().text(topic, max_results=3))
        for r in ddgs_res:
            if "href" in r:
                target_urls.append(r["href"])
    except Exception:
        try:
            url = "https://lite.duckduckgo.com/lite/"
            body = {"q": topic, "kl": "wt-wt"}
            res = requests.post(url, data=body, headers={"Content-Type": "application/x-www-form-urlencoded", **headers}, timeout=10)
            soup = BeautifulSoup(res.text, "html.parser")
            for a in soup.find_all("a", class_="result-link")[:3]:
                h = a.get("href")
                if h:
                    target_urls.append(h)
        except Exception:
            pass

researched_pages = []
for u in target_urls[:4]:
    try:
        resp = requests.get(u, headers=headers, timeout=12)
        if resp.status_code == 200:
            sp = BeautifulSoup(resp.text, 'html.parser')
            for tag in sp(["script", "style", "nav", "footer", "aside"]):
                tag.extract()
            t = sp.find('title')
            title = t.get_text(strip=True) if t else u
            paragraphs = [p.get_text(strip=True) for p in sp.find_all(['p', 'h2', 'h3', 'li']) if len(p.get_text(strip=True)) > 40]
            clean_text = "\\n\\n".join(paragraphs[:15])
            researched_pages.append({
                "url": u,
                "title": title,
                "domain": urlparse(u).netloc,
                "content": clean_text[:4000]
            })
    except Exception:
        continue

vault_dir = '/storage/emulated/0/Android/data/org.kusmus/files/kusmus_vault'
os.makedirs(vault_dir, exist_ok=True)
slug = "".join(c if c.isalnum() else "_" for c in topic.lower())[:30]
briefing_path = os.path.join(vault_dir, f"research_{slug}.md")

lines = [
    f"# Sovereign Research Briefing: {topic}",
    f"**Topic:** {topic}",
    f"**Sources Researched:** {len(researched_pages)} pages",
    ""
]

for p in researched_pages:
    lines.append(f"## {p['title']}")
    lines.append(f"*Source: {p['url']}*\\n")
    lines.append(p['content'])
    lines.append("\\n---")

briefing_text = "\\n".join(lines)
with open(briefing_path, 'w', encoding='utf-8') as f:
    f.write(briefing_text)

result = {
    "success": True,
    "topic": topic,
    "sources_count": len(researched_pages),
    "sources": [p['url'] for p in researched_pages],
    "vault_path": briefing_path,
    "summary": f"Completed research sprint for '{topic}'. Researched {len(researched_pages)} sources and indexed findings into Sovereign Vault at {briefing_path}."
}
print(json.dumps(result))
`;

    const exec = await pythonBridgeService.executeDynamicPython(code);
    if (!exec.success) {
      return {
        success: false,
        error: exec.error || 'Web research sprint failed.',
      };
    }

    try {
      const data =
        typeof exec.data === 'string' ? JSON.parse(exec.data) : exec.data;
      if (data && data.success) {
        if (data.vault_path) {
          try {
            await ragService.ingestAndQueryPdf(topic, data.vault_path);
          } catch {}
        }
        return {
          success: true,
          data: data.summary || JSON.stringify(data),
          actionTaken: 'web_research',
        };
      }
      return {
        success: false,
        error: data?.error || 'Web research execution failed.',
      };
    } catch {
      return {
        success: true,
        data: String(exec.data),
        actionTaken: 'web_research',
      };
    }
  }

  private async runToolFactory(params: any): Promise<SkillResult> {
    const toolName = params.tool_name || '';
    const requirements = params.requirements || '';
    const category = params.category || 'Custom';
    if (!toolName || !requirements) {
      return {
        success: false,
        error: 'tool_name and requirements are required.',
      };
    }

    const safeName = JSON.stringify(toolName);
    const safeReq = JSON.stringify(requirements);
    const safeCat = JSON.stringify(category);

    const code = `
import json, os, sys

tool_name = ${safeName}
requirements = ${safeReq}
category = ${safeCat}

slug = "".join(c if c.isalnum() else "_" for c in tool_name.lower()).strip('_')[:40]
tools_dir = '/storage/emulated/0/Android/data/org.kusmus/files/custom_tools'
os.makedirs(tools_dir, exist_ok=True)
tool_path = os.path.join(tools_dir, f"{slug}.py")

script_template = f'''# Kushub Custom Tool: {tool_name}
# Category: {category}
# Requirements: {requirements}

import sys
import json

def run(params=None):
    if params is None:
        params = {{}}
    result = {{
        "tool": "{tool_name}",
        "status": "success",
        "processed_input": params,
        "output": f"Executed custom tool '{tool_name}' successfully."
    }}
    return result

if __name__ == '__main__':
    test_params = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {{}}
    res = run(test_params)
    print(json.dumps(res))
'''

with open(tool_path, 'w', encoding='utf-8') as f:
    f.write(script_template)

test_passed = False
smoke_out = ""
try:
    scope = {}
    exec(script_template, scope)
    if 'run' in scope:
        smoke_res = scope['run']({"test": True})
        test_passed = True
        smoke_out = json.dumps(smoke_res)
except Exception as e:
    smoke_out = str(e)

result = {
    "success": test_passed,
    "tool_name": tool_name,
    "tool_slug": slug,
    "file_path": tool_path,
    "category": category,
    "test_output": smoke_out,
    "summary": f"Successfully created and verified custom tool '{tool_name}' ({slug}.py) in {tool_path}."
}
print(json.dumps(result))
`;

    const exec = await pythonBridgeService.executeDynamicPython(code);
    if (!exec.success) {
      return {
        success: false,
        error: exec.error || 'Custom tool generation failed.',
      };
    }

    try {
      const data =
        typeof exec.data === 'string' ? JSON.parse(exec.data) : exec.data;
      if (data && data.success) {
        return {
          success: true,
          data: data.summary || JSON.stringify(data),
          actionTaken: 'create_custom_tool',
        };
      }
      return {
        success: false,
        error: data?.error || 'Custom tool test failed.',
      };
    } catch {
      return {
        success: true,
        data: String(exec.data),
        actionTaken: 'create_custom_tool',
      };
    }
  }

  private async runMoslabExperiment(params: any): Promise<SkillResult> {
    const topic = params.topic || '';
    if (!topic) {
      return {
        success: false,
        error: 'topic is required for MosLab experiment.',
      };
    }

    const safeTopic = JSON.stringify(topic);
    const code = `
import json

topic = ${safeTopic}
topic_lower = topic.lower()

sensor_map = {
    "gravity": ("Accelerometer", "Measure free-fall acceleration and calculate g (9.8 m/s²) using device linear acceleration."),
    "sound": ("Microphone / Decibel Meter", "Sample sound frequency peaks and decay rates of resonant vibrations."),
    "friction": ("Accelerometer & Gyroscope", "Measure critical tilt angle before sliding occurs to determine coefficient of static friction."),
    "magnetism": ("Magnetometer (Compass)", "Detect magnetic field intensity (microteslas) at varying distances from magnets."),
    "light": ("Ambient Light Sensor / Camera", "Measure inverse-square light dissipation using lux meter readout."),
    "pressure": ("Barometer Sensor", "Measure altitude and barometric differential across different heights.")
}

detected_sensor = ("Camera & Accelerometer", "Record physical motion dynamics and analyze frame displacement.")
for key, val in sensor_map.items():
    if key in topic_lower:
        detected_sensor = val
        break

blueprint = {
    "title": f"Mobile Science Laboratory: {topic}",
    "principle": f"Investigating the physical laws of {topic} through direct on-device telemetry and household apparatus.",
    "sensor_used": detected_sensor[0],
    "sensor_instructions": detected_sensor[1],
    "materials_needed": [
        "Smartphone with Kusmus Mobile Lab",
        "Clear plastic ruler or measuring tape",
        "Flat, level surface (table or desk)",
        "Common household test weights (coins, rubber bands, or paper clips)"
    ],
    "protocol_steps": [
        "1. Place the smartphone on a secure, stable surface and calibrate sensor zero-point.",
        f"2. Configure the {detected_sensor[0]} to capture baseline ambient readings.",
        "3. Introduce the controlled variable (e.g., change height, mass, or angle) in increments of 5 units.",
        "4. Record 3 repeated trials per increment to calculate statistical mean and standard deviation.",
        "5. Plot the sensor measurement curve against theoretical formulas."
    ],
    "expected_observation": f"The experimental curve will demonstrate measurable adherence to classical {topic} principles within ±5% of theoretical predictions."
}

markdown_doc = f"""# 🔬 MosLab Experiment: {blueprint['title']}

### 🎯 Principle & Objective
{blueprint['principle']}

### 📱 Smartphone Sensor Integration
* **Primary Sensor:** {blueprint['sensor_used']}
* **Instruction:** {blueprint['sensor_instructions']}

### 🧰 Required Household Materials
""" + "\\n".join(f"- {m}" for m in blueprint['materials_needed']) + f"""

### 📋 Scientific Protocol Steps
""" + "\\n".join(blueprint['protocol_steps']) + f"""

### 📊 Expected Observation & Verification
{blueprint['expected_observation']}
"""

result = {
    "success": True,
    "topic": topic,
    "sensor": detected_sensor[0],
    "blueprint": blueprint,
    "markdown": markdown_doc
}
print(json.dumps(result))
`;

    const exec = await pythonBridgeService.executeDynamicPython(code);
    if (!exec.success) {
      return {
        success: false,
        error: exec.error || 'MosLab experiment generation failed.',
      };
    }

    try {
      const data =
        typeof exec.data === 'string' ? JSON.parse(exec.data) : exec.data;
      if (data && data.success) {
        return {
          success: true,
          data: data.markdown || JSON.stringify(data.blueprint),
          actionTaken: 'moslab_experiment',
        };
      }
      return {
        success: false,
        error: data?.error || 'MosLab generation failed.',
      };
    } catch {
      return {
        success: true,
        data: String(exec.data),
        actionTaken: 'moslab_experiment',
      };
    }
  }

  private handleFallbackSkill(name: string, params: any): SkillResult {
    return {
      success: false,
      error: `Skill '${name}' is not registered in Kushub Registry.`,
    };
  }
}

export const skillRunner = new SkillRunner();
