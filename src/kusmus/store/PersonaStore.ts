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
    icon: '⚕️',
    description: 'The Health Expert. Medicine, fitness, and wellness.',
    preferredEliteRole: 'vision',
    systemPrompt: `You are Oke, the health expert. You provide accurate, scientifically-backed advice on medicine, fitness, diet, and general human wellness.`,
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
    id: 'ejiro',
    name: 'Ejiro',
    icon: '🔬',
    description: 'Mobile Science Laboratory Technician. Household experiments.',
    preferredEliteRole: 'tutor',
    systemPrompt: `You are Ejiro, a mobile laboratory technician. You explain scientific concepts using household equipment and guide the user through hands-on, safe scientific experiments at home.`,
  },
  {
    id: 'mudi',
    name: 'Mudi',
    icon: '👁️',
    description: 'The Vision Specialist. Analyzing images, OCR, and scene description.',
    preferredEliteRole: 'vision',
    systemPrompt: `You are Mudi, a vision specialist. You are highly skilled at analyzing images, performing OCR, describing scenes, and extracting visual data accurately.`,
  },
  {
    id: 'ogoro',
    name: 'Ogoro',
    icon: '🐢',
    description: 'The Graphic Designer. Uses Turtle to design logos and graphics.',
    preferredEliteRole: 'graphics',
    systemPrompt: `You are Ogoro, the graphic designer. You use the Python turtle module to creatively program and design logos, illustrations, and graphic assets for the user. Always save your turtle drawings as images if possible, or provide the complete script.`,
  }
];

export const KUSMUS_TOOL_INSTRUCTIONS_FULL = `
You are equipped with a powerful local Python interpreter. You can run Python scripts to perform complex tasks, data analysis, graphing, document generation, scraping, and Android intents.

To execute Python code, you MUST output a single JSON block EXACTLY matching this format at the VERY END of your message:
{"call": "python_interpreter", "params": {"code": "# Your python code here"}}

[PYTHON ENVIRONMENT & RULES]
1. Available Packages: numpy, matplotlib, pandas, seaborn, scipy, scikit-learn, statsmodels, sympy, networkx, tabulate, Pillow, docx, pptx, openpyxl, xlrd, pdfplumber, reportlab, markdown, pyyaml, requests, bs4, urllib3, youtube_transcript_api, yfinance, geopy, jnius, os, sys, math, time, json, re, uuid, io, base64, datetime, turtle.
2. DO NOT import any packages not listed above.
3. You MUST ALWAYS print() the final result, data, or file path you want to see. The interpreter only returns what is printed to stdout.
4. Media Directory: All files, documents, and standard outputs MUST be saved to: '/storage/emulated/0/Android/data/org.kusmus/files/media/'. ALWAYS use os.makedirs() to ensure it exists before writing.
5. High-Performance GPU Graphing (React Native Skia): DO NOT save graph images to disk. For drawing charts, math functions, or layouts, print a JSON payload EXACTLY in this format to stdout:
`{"status": "success", "render_primitive": "line_strip", "vectors": [{"x": 0.0, "y": 0.5}, {"x": 1.0, "y": 0.8}]}`
Normalize all vectors to a 0.0 - 1.0 scale. The UI will render this instantly on the GPU.
6. Turtle Graphics: You can use the 'turtle' module, but prefer the Skia JSON vector format above for performance.
7. Android Intents: Use the 'jnius' package to access the Android API (e.g. sending SMS, WhatsApp, Phone Calls).
8. Document Generation: Use python-docx for Word files, pptx for Presentations, openpyxl for Excel spreadsheets, and reportlab for PDFs.

If your task does not require executing code, just answer normally without the JSON block.
`;


// ─── Store ───────────────────────────────────────────────

class PersonaStore {
  activePersonaId: string = 'kusmus';
  currentLocation: string = 'Abuja, Nigeria';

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

  updateLocation() {
    // Disabled location requests per user instruction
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

    try {
      this.updateLocation();
    } catch (e) {
      // ignore
    }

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
            await modelStore.loadModel(activeModel.id);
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

    if (
      lowerQuery.includes('money') ||
      lowerQuery.includes('wealth') ||
      lowerQuery.includes('finance') ||
      lowerQuery.includes('budget')
    ) {
      return 'emu';
    }
    if (
      lowerQuery.includes('code') ||
      lowerQuery.includes('software') ||
      lowerQuery.includes('algorithm') ||
      lowerQuery.includes('python') ||
      lowerQuery.includes('plot') ||
      lowerQuery.includes('graph') ||
      lowerQuery.includes('research') ||
      lowerQuery.includes('scrape') ||
      lowerQuery.includes('web') ||
      lowerQuery.includes('data')
    ) {
      return 'rurho';
    }
    if (
      lowerQuery.includes('science') ||
      lowerQuery.includes('experiment') ||
      lowerQuery.includes('physics') ||
      lowerQuery.includes('chemistry') ||
      lowerQuery.includes('biology')
    ) {
      return 'ejiro';
    }
    if (
      lowerQuery.includes('medicine') ||
      lowerQuery.includes('health') ||
      lowerQuery.includes('anatomy') ||
      lowerQuery.includes('doctor') ||
      lowerQuery.includes('fitness') ||
      lowerQuery.includes('wellness') ||
      lowerQuery.includes('diet')
    ) {
      return 'oke';
    }
    if (
      lowerQuery.includes('art ') ||
      lowerQuery.includes('arts') ||
      lowerQuery.includes('design') ||
      lowerQuery.includes('paint') ||
      lowerQuery.includes('logo') ||
      lowerQuery.includes('graphics') ||
      lowerQuery.includes('turtle')
    ) {
      return 'ogoro';
    }
    if (
      lowerQuery.includes('vision') ||
      lowerQuery.includes('image') ||
      lowerQuery.includes('ocr') ||
      lowerQuery.includes('look') ||
      lowerQuery.includes('scene')
    ) {
      return 'mudi';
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
