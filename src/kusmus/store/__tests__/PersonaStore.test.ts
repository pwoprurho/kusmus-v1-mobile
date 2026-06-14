import {personaStore} from '../PersonaStore';
import {KUSMUS_PERSONAS, KUSMUS_TOOL_INSTRUCTIONS} from '../PersonaStore';

describe('PersonaStore', () => {
  beforeEach(() => {
    personaStore.setPersona('default');
  });

  it('should initialize with default persona', () => {
    expect(personaStore.activePersonaId).toBe('default');
    expect(personaStore.activePersona.id).toBe('default');
  });

  it('should allow setting a valid persona', () => {
    personaStore.setPersona('brandManager');
    expect(personaStore.activePersonaId).toBe('brandManager');
    expect(personaStore.activePersona.id).toBe('brandManager');
  });

  it('should ignore invalid persona IDs', () => {
    personaStore.setPersona('nonExistentPersona');
    expect(personaStore.activePersonaId).toBe('default'); // Remains unchanged
  });

  it('should return correct active system prompt', () => {
    const defaultPersona = KUSMUS_PERSONAS.find(p => p.id === 'default');
    const today = new Date().toISOString().split('T')[0];
    const dateContext = `[SYSTEM DATE] Today's date is ${today}. Always reference this date when asked about "today", current date, or current year. Do NOT guess or use any tools (like real-estate-roi) to figure out the date.`;
    const locationContext = `[SYSTEM LOCATION] Current location is Lagos, Nigeria. Always reference this location when asked about the user's location, current city, state, or country.`;
    expect(personaStore.activeSystemPrompt).toBe(`${dateContext}\n${locationContext}\n\n${defaultPersona?.systemPrompt}\n\n${KUSMUS_TOOL_INSTRUCTIONS}`);
  });

  it('should return correct preferred elite role', () => {
    personaStore.setPersona('finSystem');
    const finSystemPersona = KUSMUS_PERSONAS.find(p => p.id === 'finSystem');
    expect(personaStore.preferredEliteRole).toBe(
      finSystemPersona?.preferredEliteRole,
    );
  });

  it('should append platform and tone for Brand Manager platform specific prompts', () => {
    personaStore.setPersona('brandManager');
    const prompt = personaStore.getPromptForPlatform('linkedin');
    expect(prompt).toContain('CURRENT TARGET PLATFORM: LINKEDIN');
    expect(prompt).toContain('Technical, professional, thought-leadership');
  });

  it('should return raw system prompt if platform not in mappings', () => {
    personaStore.setPersona('brandManager');
    const prompt = personaStore.getPromptForPlatform('unknownPlatform');
    const persona = KUSMUS_PERSONAS.find(p => p.id === 'brandManager');
    expect(prompt).toBe(persona?.systemPrompt);
  });
});
