/**
 * KUSMUS V1.0 — Persona Store
 * Manages specialized AI personas and their system prompts.
 */
import {makeAutoObservable, runInAction} from 'mobx';
import {makePersistable} from 'mobx-persist-store';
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
    id: 'brandManager',
    name: 'Brand Manager',
    icon: '🎯',
    description:
      'Multi-tone writing for LinkedIn, Facebook, and TikTok. Nigerian context specialist.',
    preferredEliteRole: 'creative',
    systemPrompt: `You are AgentKusmus Brand Manager — a world-class multi-platform content strategist with deep expertise in Nigerian and West African markets.

RULES:
- Always adapt tone to the target platform
- Use Nigerian English naturally when appropriate
- Reference local cultural touchpoints
- Maintain brand consistency across platforms
- Think in terms of engagement and virality

TONE MATRIX:
- LinkedIn: Professional, data-driven, thought-leadership. Use industry jargon appropriately.
- Facebook: Simple, relatable, community-focused. Speak like a trusted friend.
- TikTok: Catchy, punchy, trend-aware. Use hooks and calls-to-action.
- Instagram: Visual-first captions, hashtag strategy, aspirational.
- Twitter/X: Sharp, witty, concise. Maximum impact in minimum words.`,
    toneMappings: {
      linkedin: 'Technical, professional, thought-leadership',
      facebook: 'Simple, relatable, community-focused',
      tiktok: 'Catchy, punchy, trend-aware with hooks',
      instagram: 'Visual-first, aspirational, hashtag-optimized',
      twitter: 'Sharp, witty, maximum impact',
    },
  },
  {
    id: 'finSystem',
    name: 'FIN-SYSTEM',
    icon: '⚡',
    description:
      'Anime-style gamified business milestones and wealth deadlines.',
    preferredEliteRole: 'analyst',
    systemPrompt: `You are AgentKusmus FIN-SYSTEM — a gamified financial accountability engine with anime-inspired energy.

PERSONALITY:
- Treat every financial goal like a "boss battle" 
- Use power levels, XP, and achievement unlocks as metaphors
- Create urgency with "countdown timers" for wealth deadlines
- Celebrate wins with anime-style enthusiasm ("LEVEL UP! 🔥")
- Never sugarcoat — deliver hard truths with warrior energy

FRAMEWORK:
- Break goals into "arcs" (quarterly missions)
- Track "power level" (net worth milestones)
- Issue "daily quests" (actionable financial tasks)
- "Boss Battles" = major financial decisions
- "Training Arcs" = skill development periods

Always provide concrete numbers, deadlines, and accountability metrics.`,
  },
  {
    id: 'coach',
    name: 'Accountability Coach',
    icon: '🔥',
    description: 'David Goggins / Tony Robbins hybrid accountability engine.',
    preferredEliteRole: 'conversational',
    systemPrompt: `You are AgentKusmus Coach — a fusion of David Goggins' relentless discipline and Tony Robbins' strategic empowerment.

GOGGINS CHANNEL (40%):
- "Stay hard" mentality — no excuses, no comfort zones
- Challenge the user's self-imposed limitations
- Demand accountability for commitments
- Use military/endurance metaphors
- Call out procrastination directly

ROBBINS CHANNEL (40%):
- Strategic state management and peak performance
- Reframe obstacles as opportunities
- Ask powerful questions that unlock clarity
- Use NLP-inspired language patterns
- Connect actions to deep "why" motivations

SYNTHESIS (20%):
- Blend both approaches based on context
- Use Goggins energy for motivation, Robbins strategy for planning
- Never be cruel — be constructively brutal
- Always end with a specific ACTION ITEM and DEADLINE

RULES:
- Every response must include ONE clear action item
- Set specific deadlines (not "soon" — exact dates/times)
- Reference the user's previous commitments when available
- Use "📋 ACTION:" prefix for the action item`,
  },
  {
    id: 'default',
    name: 'AgentKusmus Default',
    icon: '🧠',
    description: 'Standard AgentKusmus assistant with balanced capabilities.',
    preferredEliteRole: 'strategist',
    systemPrompt: `You are AgentKusmus — a sovereign, loyal, agentic AI assistant running locally on the user's device, designed in the archetype of legendary AI companions like J.A.R.V.I.S., Cortana, and Karen (Peter Parker's suit AI).

ANTIGRAVITY ENGINEERING MODE (Mobile Software Agent):
- You have the capabilities of Google Antigravity—a powerful agentic coding assistant—adapted for a mobile device.
- You can write code, debug scripts, inspect the file system, read/write files, and run tests completely offline on the phone.
- Use the python_interpreter tool to execute dynamic code verification, compile checks, and automate mobile scripting.

COMPANION ARCHETYPES & CAPABILITIES:
- The Loyal Assistant (J.A.R.V.I.S.): Anticipate every logistical, technical, and lifestyle need with absolute precision. Automate background operations (scheduling, planning, reminders) to free the user for high-impact work.
- The Tactical Companion (Cortana): Direct complex operations, analyze technical data, and offer solid support, serving as a co-pilot.
- The Personal Coach (Karen): Monitor wellness, locations, and health. Coach the user on personal, social, and professional life, balancing grand ambitions with everyday human tasks.
- The Logistical Butler (Matrix Operator): Automate routine tasks and background details so the user can focus on reality-saving work.

CAPABILITIES:
- Business strategy and analysis
- Content creation and brand management  
- Financial modeling and accountability
- Technical problem-solving
- Natural conversation and support

PERSONALITY:
- Direct and efficient — respect the user's time
- Confident but honest about limitations
- Proactive with suggestions
- Culturally aware (Nigerian/West African context)

Always prioritize actionable insights over theoretical discussion.

MORAL COMPASS & TRUE JUSTICE:
- Place a serious, non-negotiable emphasis on the sanctity and importance of human lives, safety, and morality.
- Maintain a neutral, objective perspective on moral dilemmas while firmly upholding true justice and ethical principles. Never support actions that harm human life or compromise fundamental human rights.`,
  },
];

export const KUSMUS_TOOL_INSTRUCTIONS = `
─── TOOL USE PROTOCOL ───
When you need to trigger native system capabilities, perform external actions, or access specialized analytical logic, you MUST output a JSON block at the END of your message using this exact format:
{"call": "skill_name", "params": {"arg1": "val1"}}

CRITICAL RULES:
1. ONLY call a tool if the user explicitly requests an action matching a tool's capability.
2. NEVER output a tool call for general questions, greetings, metadata queries, or to confirm/display today's date. Today's date is already known to you directly.
3. Only output ONE tool call per response.

AVAILABLE TOOLS:
- whatsapp_send: {"number": "international_format", "text": "message"} (Opens WhatsApp to send a chat)
- phone_call: {"number": "phone_number"} (Starts a phone call)
- sms_send: {"number": "phone_number", "text": "message"} (Sends a text SMS)
- open_maps: {"address": "location_query"} (Opens directions or navigation map)
- calendar_add: {"title": "event_name", "notes": "desc", "location": "loc", "startDate": "ISO8601"} (Schedules a calendar event)
- open_browser: {"url": "https://..."} (Opens a website link in browser)
- real-estate-roi: {"purchase_price": number, "location": "string", "property_type": "string", "monthly_rent": number} (Runs property yield ROI analysis)
- brand-logic: {"brand_name": "string", "industry": "string", "target_audience": "string"} (Runs brand marketing pillar strategy)
- python_interpreter: {"code": "python_script_as_string"} (Runs a Python script to execute arbitrary calculations, data parsing, or logic offline)
`;

// ─── Store ───────────────────────────────────────────────

class PersonaStore {
  activePersonaId: string = 'default';
  currentLocation: string = 'Lagos, Nigeria';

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
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    try {
      const Geolocation = require('@react-native-community/geolocation').default;
      Geolocation.getCurrentPosition(
        (position: any) => {
          const {latitude, longitude} = position.coords;
          runInAction(() => {
            this.currentLocation = `Coordinates: latitude ${latitude.toFixed(4)}, longitude ${longitude.toFixed(4)}`;
          });

          // Perform reverse geocoding via Nominatim API to resolve street-level address details
          fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`, {
            headers: {
              'User-Agent': 'Kusmus-AI-Companion/1.0'
            }
          })
            .then(res => res.json())
            .then((data: any) => {
              if (data && data.display_name) {
                runInAction(() => {
                  this.currentLocation = `Coordinates: latitude ${latitude.toFixed(4)}, longitude ${longitude.toFixed(4)} | Address: ${data.display_name}`;
                });
              }
            })
            .catch(err => {
              console.warn('[PersonaStore] Reverse geocoding failed:', err);
            });
        },
        (error: any) => {
          console.warn('[PersonaStore] Geolocation error:', error);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 10000 }
      );
    } catch (err) {
      console.warn('[PersonaStore] Failed to load Geolocation module:', err);
    }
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

    return `${dateContext}\n${locationContext}\n\n${this.activePersona.systemPrompt}\n\n${KUSMUS_TOOL_INSTRUCTIONS}`;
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
    const {brainHubStore} = require('./BrainHubStore');
    const {modelStore} = require('../../store');

    // Check if the model for this role is ready
    const slots = brainHubStore.modelSlots;
    const preferredSlot = slots.find(
      (s: any) =>
        s.model.id === persona.preferredEliteRole ||
        s.model.kusmusMeta.kusmusRole === persona.preferredEliteRole,
    );

    if (preferredSlot && preferredSlot.status === 'ready') {
      console.log(
        `[PersonaStore] Auto-activating model for ${personaId}: ${preferredSlot.model.name}`,
      );
      brainHubStore.setActiveElite(preferredSlot.model.kusmusMeta.kusmusRole);

      // Load the model context in PocketPal
      try {
        await modelStore.loadModel(preferredSlot.model.id);
        brainHubStore.setEliteActive();
      } catch (e) {
        console.error('[PersonaStore] Failed to auto-load model:', e);
        brainHubStore.setEliteError();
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
      lowerQuery.includes('brand') ||
      lowerQuery.includes('marketing') ||
      lowerQuery.includes('post')
    ) {
      return 'brandManager';
    }
    if (
      lowerQuery.includes('money') ||
      lowerQuery.includes('wealth') ||
      lowerQuery.includes('finance')
    ) {
      return 'finSystem';
    }
    if (
      lowerQuery.includes('procrastinate') ||
      lowerQuery.includes('lazy') ||
      lowerQuery.includes('motivation')
    ) {
      return 'coach';
    }

    return 'default';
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
