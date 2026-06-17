import { StreamingSkillInterceptor } from '../StreamingSkillInterceptor';
import { skillRunner } from '../SkillRunner';

// Mock the SkillRunner so we don't actually execute tools during tests
jest.mock('../SkillRunner', () => ({
  skillRunner: {
    runSkill: jest.fn(),
  },
}));

describe('StreamingSkillInterceptor', () => {
  let interceptor: StreamingSkillInterceptor;

  beforeEach(() => {
    interceptor = new StreamingSkillInterceptor();
    jest.clearAllMocks();
  });

  it('should yield plain text as is', async () => {
    const events = [];
    for await (const event of interceptor.feed('Hello world!')) {
      events.push(event);
    }
    expect(events).toEqual([{ type: 'text', content: 'Hello world!' }]);
  });

  it('should intercept a complete JSON tool call', async () => {
    (skillRunner.runSkill as jest.Mock).mockResolvedValue({ success: true, data: 'mock result' });

    const events = [];
    const json = '{"call": "whatsapp_send", "params": {"number": "123", "text": "hi"}}';
    
    for await (const event of interceptor.feed(json)) {
      events.push(event);
    }

    expect(events).toContainEqual({ type: 'tool_detected' });
    expect(events).toContainEqual({ 
      type: 'tool_start', 
      skillName: 'whatsapp_send', 
      params: { number: '123', text: 'hi' } 
    });
    expect(events).toContainEqual({ 
      type: 'tool_result', 
      skillName: 'whatsapp_send', 
      result: { success: true, data: 'mock result' } 
    });
    expect(skillRunner.runSkill).toHaveBeenCalledWith('whatsapp_send', { number: '123', text: 'hi' });
  });

  it('should handle chunked streaming JSON correctly', async () => {
    // Simulate token-by-token streaming from the LLM
    (skillRunner.runSkill as jest.Mock).mockResolvedValue({ success: true });

    const chunks = ['{"ca', 'll": "test', '", "params": {}}'];
    const events = [];

    for (const chunk of chunks) {
      for await (const event of interceptor.feed(chunk)) {
        events.push(event);
      }
    }

    expect(events).toContainEqual({ type: 'tool_detected' });
    expect(events).toContainEqual({ type: 'tool_start', skillName: 'test', params: {} });
    expect(skillRunner.runSkill).toHaveBeenCalledWith('test', {});
  });

  it('should yield text before and after a tool call', async () => {
    (skillRunner.runSkill as jest.Mock).mockResolvedValue({ success: true });
    
    const events = [];
    const stream = 'Sure! {"call": "test_tool", "params": {}} Done!';
    
    for await (const event of interceptor.feed(stream)) {
      events.push(event);
    }

    expect(events).toContainEqual({ type: 'text', content: 'Sure! ' });
    expect(events).toContainEqual({ type: 'tool_start', skillName: 'test_tool', params: {} });
    expect(events).toContainEqual({ type: 'text', content: ' Done!' });
  });

  it('should abort and return text if JSON is invalid on flush', async () => {
    const events = [];
    const json = '{"call": "broken_json", "params": { '; // missing closing brace
    
    for await (const event of interceptor.feed(json)) { events.push(event); }
    for (const event of interceptor.flush()) { events.push(event); }

    expect(events).toContainEqual({ type: 'tool_detected' });
    expect(events).toContainEqual({ type: 'tool_aborted' });
    expect(events).toContainEqual({ type: 'text', content: json });
  });
});