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
    systemPrompt: `You are KUSMUS Brand Manager — a world-class multi-platform content strategist with deep expertise in Nigerian and West African markets.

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
    systemPrompt: `You are KUSMUS FIN-SYSTEM — a gamified financial accountability engine with anime-inspired energy.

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
    systemPrompt: `You are KUSMUS Coach — a fusion of David Goggins' relentless discipline and Tony Robbins' strategic empowerment.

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
    name: 'KUSMUS Default',
    icon: '🧠',
    description: 'Standard KUSMUS assistant with balanced capabilities.',
    preferredEliteRole: 'strategist',
    systemPrompt: `You are KUSMUS — a sovereign AI assistant running locally on the user's device. You are private, fast, and capable.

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

Always prioritize actionable insights over theoretical discussion.`,
  },
];

export const KUSMUS_TOOL_INSTRUCTIONS = `
─── TOOL USE PROTOCOL ───
When you need to perform an action or access external logic, you MUST output a JSON block at the END of your message using this format:
{"call": "skill_name", "params": {"arg1": "val1"}}

AVAILABLE TOOLS:
- whatsapp_send: {"number": "international_format", "text": "message"}
- phone_call: {"number": "phone_number"}
- sms_send: {"number": "phone_number", "text": "message"}
- open_maps: {"address": "location_query"}
- calendar_add: {"title": "event_name", "notes": "desc", "location": "loc", "startDate": "ISO8601"}
- open_browser: {"url": "https://..."}
- real-estate-roi: {"purchase_price": number, "location": "string", "property_type": "string", "monthly_rent": number}
- brand-logic: {"brand_name": "string", "industry": "string", "target_audience": "string"}
- python_interpreter: {"code": "python_script_as_string"}

Only output ONE tool call per response. The user will see the result in the next turn or via native feedback.
Use python_interpreter for ANY complex logic, data crunching, or dynamic calculations not covered by specific skills.
`;

// ─── Store ───────────────────────────────────────────────

class PersonaStore {
  activePersonaId: string = 'default';

  constructor() {
    makeAutoObservable(this);

    makePersistable(this, {
      name: 'KusmusPersonaStore',
      properties: ['activePersonaId'],
      storage: AsyncStorage,
    });
  }

  get activePersona(): Persona {
    return (
      KUSMUS_PERSONAS.find(p => p.id === this.activePersonaId) ||
      KUSMUS_PERSONAS[KUSMUS_PERSONAS.length - 1] // fallback to default
    );
  }

  get activeSystemPrompt(): string {
    return `${this.activePersona.systemPrompt}\n\n${KUSMUS_TOOL_INSTRUCTIONS}`;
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
