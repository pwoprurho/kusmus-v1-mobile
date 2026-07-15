import {skillInterceptor} from '../SkillInterceptor';
import {skillRunner} from '../SkillRunner';

jest.mock('../SkillRunner', () => ({
  skillRunner: {
    runSkill: jest.fn(),
  },
}));

describe('SkillInterceptor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return hasAction=false for plain text messages', async () => {
    const result = await skillInterceptor.intercept(
      'Hello, how are you doing today?',
    );

    expect(result.hasAction).toBe(false);
    expect(result.cleanedText).toBe('Hello, how are you doing today?');
    expect(skillRunner.runSkill).not.toHaveBeenCalled();
  });

  it('should detect and execute a tool call embedded in text', async () => {
    (skillRunner.runSkill as jest.Mock).mockResolvedValue({
      success: true,
      data: {result: 'opened'},
      actionTaken: 'browser',
    });

    const text = 'Sure, let me open that for you. {"call": "browser", "params": {"url": "https://example.com"}} Done!';
    const result = await skillInterceptor.intercept(text);

    expect(result.hasAction).toBe(true);
    expect(result.skillName).toBe('browser');
    expect(result.params).toEqual({url: 'https://example.com'});
    expect(skillRunner.runSkill).toHaveBeenCalledWith('browser', {
      url: 'https://example.com',
    });
    // JSON block should be removed from cleaned text
    expect(result.cleanedText).not.toContain('"call"');
    expect(result.cleanedText).toContain('Sure, let me open that for you.');
  });

  it('should handle tool call execution failure gracefully', async () => {
    (skillRunner.runSkill as jest.Mock).mockResolvedValue({
      success: false,
      error: 'Network timeout',
    });

    const text = '{"call": "web_research", "params": {"topic": "AI"}}';
    const result = await skillInterceptor.intercept(text);

    expect(result.hasAction).toBe(true);
    expect(result.result!.success).toBe(false);
    expect(result.cleanedText).toContain('[KUSMUS Exec Error]');
    expect(result.cleanedText).toContain('Network timeout');
  });

  it('should handle tool call execution throwing an exception', async () => {
    (skillRunner.runSkill as jest.Mock).mockRejectedValue(
      new Error('Service crashed'),
    );

    const text = '{"call": "broken_skill", "params": {}}';
    const result = await skillInterceptor.intercept(text);

    expect(result.hasAction).toBe(true);
    expect(result.result!.success).toBe(false);
    expect(result.result!.error).toBe('Service crashed');
  });

  it('should handle invalid JSON gracefully', async () => {
    // This text contains a "call" key pattern but is malformed JSON
    const text = 'Here is some data: {"call": "test"  BROKEN JSON';
    const result = await skillInterceptor.intercept(text);

    // The regex may or may not match depending on structure, but should not throw
    expect(result.originalText).toBe(text);
  });

  it('should remove multiple JSON blocks from cleaned text', async () => {
    (skillRunner.runSkill as jest.Mock).mockResolvedValue({
      success: true,
      data: 'result1',
    });

    const text =
      'First action: {"call": "skill_a", "params": {}} and second action: {"call": "skill_b", "params": {}}';
    const result = await skillInterceptor.intercept(text);

    // Only the first tool call should be executed
    expect(skillRunner.runSkill).toHaveBeenCalledTimes(1);
    expect(skillRunner.runSkill).toHaveBeenCalledWith('skill_a', {});
    // Both JSON blocks should be cleaned from the text
    expect(result.cleanedText).not.toContain('"call"');
  });

  it('should handle text that is only a tool call', async () => {
    (skillRunner.runSkill as jest.Mock).mockResolvedValue({
      success: true,
      data: 'done',
    });

    const text = '{"call": "python_interpreter", "params": {"code": "print(1)"}}';
    const result = await skillInterceptor.intercept(text);

    expect(result.hasAction).toBe(true);
    // When text is entirely a JSON block, cleanedText should fallback
    expect(result.cleanedText).toContain('[KUSMUS] Executed python_interpreter');
  });
});
