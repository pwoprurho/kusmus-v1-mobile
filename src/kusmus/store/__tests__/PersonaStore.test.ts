import { personaStore } from '../PersonaStore';
import { KUSMUS_PERSONAS, KUSMUS_TOOL_INSTRUCTIONS_FULL } from '../PersonaStore';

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
    const prompt = personaStore.activeSystemPrompt;
    expect(prompt).toContain(`[SYSTEM DATE] Today's date is ${today}. Current local time is`);
    expect(prompt).toContain(`[SYSTEM LOCATION] Current location is UDU, Delta State, Nigeria. Always reference this location`);
    expect(prompt).toContain(defaultPersona?.systemPrompt ?? '');
    expect(prompt).toContain(KUSMUS_TOOL_INSTRUCTIONS_FULL);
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
