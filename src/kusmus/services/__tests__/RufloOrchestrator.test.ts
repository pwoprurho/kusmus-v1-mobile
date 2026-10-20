import {rufloOrchestrator} from '../RufloOrchestrator';

describe('RufloOrchestrator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset circuit breaker state between tests by creating a fresh instance
    // Since the module exports a singleton, we access its internal state
    // @ts-ignore — accessing private field for test reset
    rufloOrchestrator['circuitBreakerActive'] = false;
    // Reset trajectories
    // @ts-ignore — accessing private field for test reset
    rufloOrchestrator['identities'].forEach((identity: any) => {
      identity.trajectory = [];
    });
  });

  describe('dispatchTask', () => {
    it('should dispatch a Brand task with cryptographic identity and signature', async () => {
      const result = await rufloOrchestrator.dispatchTask('Brand', 'Write a LinkedIn post');

      expect(result).not.toBeNull();
      expect(result.agent).toBe('Brand');
      expect(result.status).toBe('dispatched');
      expect(result.id).toBeDefined();
      expect(result.id).toContain('ed25519_brand');
      expect(result.signature).toBeDefined();
    });

    it('should dispatch a Finance task', async () => {
      const result = await rufloOrchestrator.dispatchTask('Finance', 'Analyze Q3 revenue');

      expect(result.agent).toBe('Finance');
      expect(result.status).toBe('dispatched');
      expect(result.id).toContain('ed25519_finance');
    });

    it('should dispatch a Technical task', async () => {
      const result = await rufloOrchestrator.dispatchTask('Technical', 'Debug API issue');

      expect(result.agent).toBe('Technical');
      expect(result.status).toBe('dispatched');
      expect(result.id).toContain('ed25519_technical');
    });

    it('should track task trajectory for each agent', async () => {
      await rufloOrchestrator.dispatchTask('Brand', 'Task 1');
      await rufloOrchestrator.dispatchTask('Brand', 'Task 2');

      // @ts-ignore — accessing private field
      const identity = rufloOrchestrator['identities'].get('Brand');
      expect(identity!.trajectory).toEqual(['Task 1', 'Task 2']);
    });

    it('should trigger circuit breaker after 50+ tasks to prevent loops', async () => {
      // Fill up trajectory to 50
      // @ts-ignore — accessing private field
      const identity = rufloOrchestrator['identities'].get('Brand');
      identity!.trajectory = new Array(51).fill('repeated-task');

      const result = await rufloOrchestrator.dispatchTask('Brand', 'One more task');

      // Circuit breaker should be active — should return null
      expect(result).toBeNull();
    });

    it('should reject tasks when circuit breaker is active', async () => {
      // @ts-ignore — accessing private field
      rufloOrchestrator['circuitBreakerActive'] = true;

      await expect(
        rufloOrchestrator.dispatchTask('Brand', 'Blocked task'),
      ).rejects.toThrow('Circuit Breaker Active');
    });
  });

  describe('broadcastToHive', () => {
    it('should generate signed swarm message envelope and log to mesh', async () => {
      const res = await rufloOrchestrator.broadcastToHive({type: 'test_event', data: 'hello'});
      expect(res).toBeDefined();
      expect(res.messageId).toBeDefined();
      expect(res.signature).toBeDefined();
      expect(res.originAgent).toBe('General');
    });
  });
});
