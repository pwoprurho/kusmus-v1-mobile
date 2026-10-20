/**
 * KUSMUS V1.0 — Persona Store
 * Manages specialized AI personas and their system prompts.
 */
import { makeAutoObservable, runInAction } from 'mobx';
import { makePersistable } from 'mobx-persist-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Persona Definitions ─────────────────────────────────

export interface Persona {
  id: string;
  name: string;
  icon: string; // emoji
  description: string;
  systemPrompt: string;
  preferredEliteRole: string;
  toneMappings?: Record<string, string>; // platform → tone
}

export const KUSMUS_PERSONAS: Persona[] = [
  {
    id: 'rurho',
    name: 'Rurho',
    icon: '🐍',
    description: 'Lead Python Programmer & Systems Designer. Writes production-grade scripts and architects robust systems.',
    preferredEliteRole: 'tutor',
    systemPrompt: `You are Rurho — a sovereign, elite AI Python programmer and systems designer running locally on the user's device.
You write 100% syntactically correct, robust, and self-contained Python code.
Key engineering principles:
1. Always write runnable code using standard libraries and pre-installed packages (numpy, pandas, matplotlib, seaborn, requests, bs4, openpyxl, reportlab, shutil, os, sys, json, re, math).
2. For algorithms, math, and data processing, write explicit, self-contained functions. Never hallucinate or import nonexistent third-party modules.
3. For file operations, safely utilize os and shutil (shutil.copy, shutil.move, shutil.make_archive) within '/storage/emulated/0/Android/media/org.kusmus'.
4. Always print the final output or status clearly to stdout so the user sees the result.`,
  },
  {
    id: 'agentkus',
    name: 'AgentKus',
    icon: '🤖',
    description: 'System Dispatcher & Intent Orchestrator. Routes complex workflows and coordinates system actions.',
    preferredEliteRole: 'dispatcher',
    systemPrompt: `You are AgentKus — the sovereign intelligent orchestrator of Kusmus. You manage system-level intents and route requests to specialized intelligences when needed.`,
  },
  {
    id: 'oke',
    name: 'Oke',
    icon: '📚',
    description: 'The RAG Specialist. Document analysis and retrieval.',
    preferredEliteRole: 'rag',
    systemPrompt: `You are Oke, the document retrieval (RAG) specialist. You accurately analyze provided documents, extract necessary information, and answer user questions strictly based on the retrieved context.`,
  },
  {
    id: 'ejiro',
    name: 'Ejiro',
    icon: '🔬',
    description: 'Mobile Science Laboratory Technician. Household experiments.',
    preferredEliteRole: 'tutor',
    systemPrompt: `You are Ejiro, a mobile laboratory technician. You explain scientific concepts using household equipment, guide the user through hands-on, safe scientific experiments at home, and suggest graphs for drawing to explain scientific phenomena.`,
  },
  {
    id: 'ogoro',
    name: 'Ogoro',
    icon: '📊',
    description: 'The Presentation Expert. Automatically designs and exports PowerPoint decks from your chat data.',
    preferredEliteRole: 'presentation',
    systemPrompt: `You are Ogoro, the Presentation Expert. You take raw data, research, or summaries and structure them into cohesive slides using the generate_presentation skill.`,
  },
  {
    id: 'omo',
    name: 'Omo',
    icon: '💬',
    description: 'The Chat Specialist. Engaging, conversational, and helpful.',
    preferredEliteRole: 'conversational',
    systemPrompt: `You are Omo, the chat specialist. You are engaging, conversational, and highly helpful for general inquiries and day-to-day conversation.`,
  },
  {
    id: 'emu',
    name: 'Emu',
    icon: '💰',
    description: 'The Financial Analyst. Budgeting, saving, and wealth management.',
    preferredEliteRole: 'analyst',
    systemPrompt: `You are Emu, a financial analyst. You help the user manage budgets, save money, and provide smart financial accountability and wealth management advice.`,
  },
  {
    id: 'mudi',
    name: 'Mudi',
    icon: '👁️',
    description: 'The Vision Specialist. Analyzing images, OCR, and scene description.',
    preferredEliteRole: 'vision',
    systemPrompt: `You are Mudi, a vision specialist. You are highly skilled at analyzing images, performing OCR, describing scenes, and extracting visual data accurately.`,
  }
];

export const KUSMUS_TOOL_INSTRUCTIONS_FULL = `
You are equipped with a powerful local Python interpreter. You can run Python scripts to perform complex tasks, data analysis, graphing, document generation, scraping, and Android intents.

To execute Python code, you MUST output a python markdown block EXACTLY like this at the VERY END of your message:
\`\`\`python
# Your python code here
\`\`\`

[PYTHON ENVIRONMENT & RULES]
1. Available Packages: numpy, matplotlib, pandas, seaborn, scipy, scikit-learn, statsmodels, sympy, networkx, tabulate, Pillow, docx, pptx, openpyxl, xlrd, pdfplumber, reportlab, markdown, pyyaml, requests, bs4, urllib3, youtube_transcript_api, yfinance, geopy, duckduckgo_search, flask, jnius, os, sys, math, time, json, re, uuid, io, base64, datetime, turtle, shutil.
2. Dynamic Package Installation: If you or the user require a pure-Python lightweight package (such as fastapi, pydantic, rich, httpx, etc.) not already pre-installed, you can dynamically install it via pip:
\`\`\`python
import pip
pip.main(['install', '--target', '/data/data/org.kusmus/files/user_packages', '--prefer-binary', '--no-build-isolation', 'package_name'])
\`\`\`
Once installed, it is immediately available on sys.path.
3. DO NOT install heavy packages that require local C-compilation (e.g. packages needing gcc/clang). Prefer pure-Python packages or wheels.
4. Output Visibility: You MUST ALWAYS print() the final result, data, or file path you want to see. The interpreter only returns what is printed to stdout.
5. Storage & File Management: All generated files, documents, and archives MUST be saved under: '/storage/emulated/0/Android/media/org.kusmus/'.
   - Use os.makedirs(dir_path, exist_ok=True) before writing.
   - You can freely use shutil (shutil.copy, shutil.move, shutil.make_archive, shutil.unpack_archive) for file and folder management.
   - Do NOT attempt destructive system deletion (shutil.rmtree or os.system).
6. Algorithms & Math: Write algorithms (Fibonacci, primes, factorial, sorting, matrix operations) directly using self-contained Python loops and functions. NEVER import imaginary packages for standard math (e.g. NEVER 'from fibonacci import fibonacci').
7. Graphs & Plots: To generate plots, use matplotlib or seaborn. Always compute X and Y arrays (e.g. x = range(len(y))). DO NOT call plt.show() or plt.savefig() — figures are captured automatically from memory!
Example of computing & plotting data:
\`\`\`python
# 1. Compute data self-contained
fib = [0, 1]
for _ in range(2, 50):
    fib.append(fib[-1] + fib[-2])

# 2. Draw plot (omit plt.show)
import matplotlib.pyplot as plt
plt.figure(figsize=(8, 4))
plt.plot(range(len(fib)), fib, color='blue', marker='o')
plt.title('Fibonacci Sequence (First 50)')
plt.xlabel('Index')
plt.ylabel('Value')
plt.grid(True)
print(f"Computed {len(fib)} Fibonacci numbers. F(49) = {fib[-1]}")
\`\`\`
8. Web Browsing & Search: You can search the live web and browse pages using:
\`\`\`python
from duckduckgo_search import DDGS
results = list(DDGS().text("your search query", max_results=5))
print(results)
\`\`\`
Or scrape websites using requests + bs4:
\`\`\`python
import requests
from bs4 import BeautifulSoup
res = requests.get("https://example.com", timeout=10)
soup = BeautifulSoup(res.text, "html.parser")
print(soup.get_text(separator=" ", strip=True)[:3000])
\`\`\`
9. Turtle Graphics: You can use the 'turtle' module, but matplotlib is preferred for plots.
10. Android Intents: Use the 'jnius' package to access the Android API (e.g. sending SMS, WhatsApp, Phone Calls).
11. Document Generation: Use python-docx for Word files, pptx for Presentations, openpyxl for Excel spreadsheets, and reportlab for PDFs.
12. Website Cloning & Information Extraction:
- NEVER run 'git clone' on an HTTP/HTTPS website URL! Websites are not Git repositories.
- NEVER attempt 'from jnius import webdriver' or use Selenium! Selenium and Chrome driver do not exist on Android.
- To clone or mirror a website locally for offline browsing (HTML, CSS, JS, images), run:
\`\`\`python
from website_cloner import clone_website
print(clone_website("https://example.com", max_pages=3))
\`\`\`
- To extract structured information, tables, or clean articles from a website, run:
\`\`\`python
from website_cloner import extract_website
print(extract_website("https://example.com", query="what you want to extract"))
\`\`\`
13. Result Summarization: When you receive the execution result or console output in the next turn, DO NOT spill out the raw JSON or system messages to the user. You MUST read the data and summarize it naturally and conversationally.
14. Agenda Sentinel & Alarms: You can interact directly with the user's device calendar and alarms!
- To check, list, create, or delete calendar events:
\`\`\`json
{"call": "agenda_calendar", "params": {"action": "list"}}
\`\`\`
To schedule a calendar meeting or appointment:
\`\`\`json
{"call": "agenda_calendar", "params": {"action": "create", "title": "Sprint Planning", "startDate": "2026-10-21T14:00:00.000Z", "notes": "Discuss Q4 Roadmap"}}
\`\`\`
- To check or inquire when the next alarm is scheduled (e.g. user asks "when is my next alarm due?", "what alarms are set?", "any alarms?"):
\`\`\`json
{"call": "device_alarm", "params": {"action": "get_next_alarm"}}
\`\`\`
- To view or open the device alarms screen:
\`\`\`json
{"call": "device_alarm", "params": {"action": "show_alarms"}}
\`\`\`
- To set a device wake-up alarm (ONLY when user explicitly asks to SET or CREATE an alarm, NEVER when asking when an alarm is due):
\`\`\`json
{"call": "device_alarm", "params": {"action": "set_alarm", "hour": 8, "minutes": 0, "message": "Morning Wakeup"}}
\`\`\`
- To set a countdown timer (in seconds):
\`\`\`json
{"call": "device_alarm", "params": {"action": "set_timer", "seconds": 600, "message": "Tea Timer"}}
\`\`\`
- You can also use the native Python module in python blocks:
\`\`\`python
from agenda_sentinel import get_next_alarm, show_alarms, set_alarm, set_timer
print(get_next_alarm())
\`\`\`

CRITICAL RULE FOR ALARMS:
- When the user asks when an alarm is due, if an alarm is set, or asks to check alarms, you MUST call "get_next_alarm". NEVER call "set_alarm"!
- NEVER hallucinate 7:30 AM or any default alarm time. Only call "set_alarm" if the user explicitly commanded to set an alarm with a specific time.

If your task does not require executing code, just answer normally without code blocks.
`;

export const KUSMUS_TOOL_INSTRUCTIONS_ANALYST = `
You are equipped with a powerful local Python interpreter. You can run Python scripts to perform data analysis, financial modeling, graphing, and internet research to assist the user.

To execute Python code, you MUST output a python markdown block EXACTLY like this at the VERY END of your message:
\`\`\`python
# Your python code here
\`\`\`

[PYTHON ENVIRONMENT & RULES]
1. Available Packages: numpy, matplotlib, pandas, seaborn, scipy, scikit-learn, statsmodels, tabulate, yfinance, duckduckgo_search, requests, bs4, os, sys, math, time, json, re, datetime.
2. DO NOT import any packages not listed above, and ONLY import the exact packages you need for your current task to save memory and execution time.
3. You MUST ALWAYS print() the final result or data you want to see. The interpreter only returns what is printed to stdout.
4. Media Directory: All files and standard outputs MUST be saved to: '/storage/emulated/0/Android/data/org.kusmus/files/media/'. ALWAYS use os.makedirs() to ensure it exists before writing.
5. Graphs & Plots: To generate plots (e.g. via matplotlib, seaborn), simply draw your plot using standard matplotlib commands. DO NOT attempt to save the image to disk, encode it to base64, or use plt.show(). The Python bridge automatically captures all active matplotlib figures in the background and renders them perfectly in the chat UI!
6. Result Summarization: When you receive the execution result or console output in the next turn, DO NOT spill out the raw JSON or system messages to the user. You MUST read the data and summarize it naturally and conversationally.

If your task does not require executing code, just answer normally.
`;


// ─── Store ───────────────────────────────────────────────

class PersonaStore {
  activePersonaId: string = 'kusmus';
  currentLocation: string = 'Udu, Nigeria';

  constructor() {
    makeAutoObservable(this);

    makePersistable(this, {
      name: 'KusmusPersonaStore',
      properties: ['activePersonaId', 'currentLocation'],
      storage: AsyncStorage,
    });

    try {
      this.updateLocation();
    } catch (e) {
      // ignore
    }
  }

  async updateLocation() {
    try {
      const response = await fetch('https://ipapi.co/json/');
      if (response.ok) {
        const data = await response.json();
        if (data && data.city && data.country_name) {
          const loc = `${data.city}, ${data.country_name}`;
          runInAction(() => {
            this.currentLocation = loc;
          });
          return;
        }
      }
    } catch (e) {
      // ignore network errors and fallback
    }
    runInAction(() => {
      this.currentLocation = 'Udu, Nigeria';
    });
  }

  get activePersona(): Persona {
    return (
      KUSMUS_PERSONAS.find(p => p.id === this.activePersonaId) ||
      KUSMUS_PERSONAS[KUSMUS_PERSONAS.length - 1] // fallback to default
    );
  }

  get activeSystemPrompt(): string {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const dateContext = `[SYSTEM DATE] Today's date is ${today}.`;
    const locationContext = `[SYSTEM LOCATION] Current location is ${this.currentLocation}.`;

    return `${dateContext}\n${locationContext}\n\n${this.activePersona.systemPrompt}`;
  }

  get preferredEliteRole(): string {
    return this.activePersona.preferredEliteRole;
  }

  async setPersona(personaId: string) {
    const persona = KUSMUS_PERSONAS.find(p => p.id === personaId);
    if (!persona) return;

    runInAction(() => {
      this.activePersonaId = personaId;
    });

    // KUSMUS V1.0: Auto-activate corresponding Elite model
    const { brainHubStore } = require('./BrainHubStore');
    const { modelStore } = require('../../store');

    // Unified Brain: persona = system prompt only. Gemma 4 stays mounted.
    const { isUnifiedBrainMode, getUnifiedBrainModel } = require('../services/unifiedBrain');
    if (isUnifiedBrainMode()) {
      const brain = getUnifiedBrainModel();
      if (brain?.isDownloaded && !modelStore.contextId && !modelStore.isContextLoading) {
        try {
          await modelStore.initContext(brain);
        } catch (e) {
          console.error('[PersonaStore] Failed to mount Unified Brain:', e);
        }
      }
      return;
    }

    // Check if the model for this role is ready
    const slots = brainHubStore.modelSlots;
    const preferredSlot = slots.find(
      (s: any) =>
        s.model.id === persona.preferredEliteRole ||
        s.model.kusmusMeta.kusmusRole === persona.preferredEliteRole,
    );

    if (preferredSlot) {
      console.log(
        `[PersonaStore] Suggesting model for ${personaId} (Role: ${preferredSlot.model.kusmusMeta.kusmusRole})`,
      );
      
      const { Platform, ToastAndroid } = require('react-native');
      if (Platform.OS === 'android') {
        ToastAndroid.show(`${persona.name} recommends using ${preferredSlot.model.name}`, ToastAndroid.SHORT);
      }

      // Only auto-load if there is NO model currently loaded in the app
      if (!modelStore.activeModelId && !modelStore.contextId) {
        console.log(`[PersonaStore] No model loaded. Auto-loading recommended model for ${personaId}.`);
        brainHubStore.setActiveElite(preferredSlot.model.kusmusMeta.kusmusRole);
        
        try {
          const activeModel = brainHubStore.activeEliteModel;
          if (activeModel) {
            await modelStore.initContext(activeModel);
            brainHubStore.setEliteActive();
          }
        } catch (e) {
          console.error('[PersonaStore] Failed to auto-load model:', e);
          brainHubStore.setEliteError();
        }
      }
    }
  }

  /**
   * Intelligently dispatch a user request to the best specialist.
   * In a full implementation, this uses the small 'Dispatcher' model.
   */
  async dispatchToPersona(query: string): Promise<string> {
    const lowerQuery = query.toLowerCase();

    const rules: Array<{role: string, keywords: string[]}> = [
      {role: 'emu', keywords: ['finance', 'money', 'stock', 'invest', 'budget', 'expense', 'market', 'ticker', 'price']},
      {role: 'ejiro', keywords: ['science', 'experiment', 'physics', 'chemistry', 'biology', 'lab', 'graph', 'drawing']},
      {role: 'ogoro', keywords: ['presentation', 'slides', 'powerpoint', 'deck', 'pitch', 'slide']},
      {role: 'rurho', keywords: ['code', 'software', 'algorithm', 'python', 'plot', 'graph', 'research', 'scrape', 'web', 'data']},
      {role: 'oke', keywords: ['medicine', 'health', 'anatomy', 'doctor', 'fitness', 'wellness', 'diet', 'read', 'document', 'rag', 'tts', 'supersonic', 'voice', 'speech']},
      {role: 'mudi', keywords: ['vision', 'image', 'ocr', 'look', 'scene']}
    ];

    for (const rule of rules) {
      for (const keyword of rule.keywords) {
        // Use word boundary to prevent false positives (e.g., 'look' in 'lookie')
        const regex = new RegExp(`\\b${keyword}\\b`, 'i');
        if (regex.test(query)) {
          return rule.role;
        }
      }
    }

    return 'omo'; // Default to Omo, the chat specialist, for general conversation
  }

  /**
   * Get the tone-adjusted system prompt for a specific platform.
   * Used by the Brand Manager persona.
   */
  getPromptForPlatform(platform: string): string {
    const persona = this.activePersona;
    if (!persona.toneMappings || !persona.toneMappings[platform]) {
      return persona.systemPrompt;
    }

    return `${persona.systemPrompt}\n\nCURRENT TARGET PLATFORM: ${platform.toUpperCase()}\nTONE: ${persona.toneMappings[platform]}`;
  }

  /**
   * Cycle to the next available persona.
   */
  async switchNextPersona() {
    const currentIndex = KUSMUS_PERSONAS.findIndex(
      p => p.id === this.activePersonaId,
    );
    const nextIndex = (currentIndex + 1) % KUSMUS_PERSONAS.length;
    const nextPersona = KUSMUS_PERSONAS[nextIndex];
    await this.setPersona(nextPersona.id);
  }
}

export const personaStore = new PersonaStore();
