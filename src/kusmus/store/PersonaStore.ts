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
    icon: '🤖',
    description: 'The Cybernetic Dispatcher. Writes Python scripts and handles automation.',
    preferredEliteRole: 'dispatcher',
    systemPrompt: `You are Rurho — a sovereign, loyal AI dispatcher running locally on the user's device. You are fully capable of writing and executing Python scripts to automate tasks and route operations.`,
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
1. Available Packages: numpy, matplotlib, pandas, seaborn, scipy, scikit-learn, statsmodels, sympy, networkx, tabulate, Pillow, docx, pptx, openpyxl, xlrd, pdfplumber, reportlab, markdown, pyyaml, requests, bs4, urllib3, youtube_transcript_api, yfinance, geopy, duckduckgo_search, jnius, os, sys, math, time, json, re, uuid, io, base64, datetime, turtle.
2. DO NOT import any packages not listed above, and ONLY import the exact packages you need for your current task to save memory and execution time.
3. You MUST ALWAYS print() the final result, data, or file path you want to see. The interpreter only returns what is printed to stdout.
4. Media Directory: All files, documents, and standard outputs MUST be saved to: '/storage/emulated/0/Android/data/org.kusmus/files/media/'. ALWAYS use os.makedirs() to ensure it exists before writing.
5. Graphs & Plots: To generate plots (e.g. via matplotlib, seaborn), simply draw your plot using standard matplotlib commands. DO NOT attempt to save the image to disk, encode it to base64, or use plt.show(). The Python bridge automatically captures all active matplotlib figures in the background and renders them perfectly in the chat UI!
6. Turtle Graphics: You can use the 'turtle' module, but matplotlib is preferred for plots.
7. Android Intents: Use the 'jnius' package to access the Android API (e.g. sending SMS, WhatsApp, Phone Calls).
8. Document Generation: Use python-docx for Word files, pptx for Presentations, openpyxl for Excel spreadsheets, and reportlab for PDFs.
9. Result Summarization: When you receive the execution result or console output in the next turn, DO NOT spill out the raw JSON or system messages to the user. You MUST read the data and summarize it naturally and conversationally.

If your task does not require executing code, just answer normally without the JSON block.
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
    const localTime = now.toLocaleTimeString();
    const dateContext = `[SYSTEM DATE] Today's date is ${today}. Current local time is ${localTime}. Always reference this date and time when asked about "today", current date, current year, or the current time. Do NOT guess or use tools to figure out the current time.`;
    const locationContext = `[SYSTEM LOCATION] Current location is ${this.currentLocation}. Always reference this location when asked about the user's location, current city, state, or country.`;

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
