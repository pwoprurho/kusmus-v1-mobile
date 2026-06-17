import {StreamingSkillInterceptor} from './StreamingSkillInterceptor';
import {skillRunner} from './SkillRunner';

jest.mock('./SkillRunner', () => ({
  skillRunner: {
    runSkill: jest.fn().mockResolvedValue({success: true, message: 'Executed mock skill'}),
  },
}));

describe('StreamingSkillInterceptor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should pass through normal text without modification', async () => {
    const interceptor = new StreamingSkillInterceptor();
    const events = [];
    
    for await (const event of interceptor.feed('Hello world!')) {
      events.push(event);
    }
    for (const event of interceptor.flush()) {
      events.push(event);
    }

    expect(events.length).toBe(1);
    expect(events[0]).toEqual({type: 'text', content: 'Hello world!'});
  });

  it('should intercept a tool call and trigger the skill runner', async () => {
    const interceptor = new StreamingSkillInterceptor();
    const events = [];
    
    const stream = [
      'Here is the ',
      'result: {"c',
      'all":"test',
      '_skill","params',
      '":{"foo":"bar"}}'
    ];

    for (const chunk of stream) {
      for await (const event of interceptor.feed(chunk)) {
        events.push(event);
      }
    }
    for (const event of interceptor.flush()) {
      events.push(event);
    }

    expect(events).toContainEqual({type: 'text', content: 'Here is the '});
    expect(events).toContainEqual({type: 'text', content: 'result: '});
    expect(events).toContainEqual({type: 'tool_detected'});
    expect(events).toContainEqual({type: 'tool_start', skillName: 'test_skill', params: {foo: 'bar'}});
    expect(events).toContainEqual({
      type: 'tool_result', 
      skillName: 'test_skill', 
      result: {success: true, message: 'Executed mock skill'}
    });
    expect(skillRunner.runSkill).toHaveBeenCalledWith('test_skill', {foo: 'bar'});
  });
});