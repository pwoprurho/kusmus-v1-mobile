import { personaStore } from '../PersonaStore';
import { KUSMUS_PERSONAS } from '../PersonaStore';

describe('PersonaStore', () => {
  beforeEach(async () => {
    await personaStore.setPersona('rurho');
  });

  it('should initialize with rurho persona', () => {
    expect(personaStore.activePersonaId).toBe('rurho');
    expect(personaStore.activePersona.id).toBe('rurho');
    expect(personaStore.activePersona.name).toBe('Rurho');
  });

  it('should allow setting a valid persona', async () => {
    await personaStore.setPersona('emu');
    expect(personaStore.activePersonaId).toBe('emu');
    expect(personaStore.activePersona.id).toBe('emu');
    expect(personaStore.preferredEliteRole).toBe('analyst');
  });

  it('should ignore invalid persona IDs', async () => {
    await personaStore.setPersona('nonExistentPersona');
    expect(personaStore.activePersonaId).toBe('rurho'); // Remains unchanged
  });

  it('should return correct active system prompt', () => {
    const today = new Date().toISOString().split('T')[0];
    const prompt = personaStore.activeSystemPrompt;
    expect(prompt).toContain(`[SYSTEM DATE] Today's date is ${today}.`);
    expect(prompt).toContain(`[SYSTEM LOCATION] Current location is`);
    expect(prompt).toContain('You are Rurho — a sovereign, elite AI Python programmer');
  });

  it('should correctly dispatch queries to appropriate specialist personas', async () => {
    expect(await personaStore.dispatchToPersona('Can you write Python code to analyze this data?')).toBe('rurho');
    expect(await personaStore.dispatchToPersona('How is the stock market budget doing today?')).toBe('emu');
    expect(await personaStore.dispatchToPersona('Create a slide deck presentation for our team')).toBe('ogoro');
    expect(await personaStore.dispatchToPersona('Hello, how are you doing today?')).toBe('omo');
  });
});

