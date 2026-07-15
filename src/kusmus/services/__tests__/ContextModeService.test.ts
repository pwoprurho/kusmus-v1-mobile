import {contextModeService} from '../ContextModeService';

jest.mock('../../store/IntelligenceStore', () => ({
  intelligenceStore: {
    addSessionLog: jest.fn(),
  },
}));

describe('ContextModeService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('processInSandbox', () => {
    it('should return string data as-is when under byte limit', async () => {
      const result = await contextModeService.processInSandbox('short text');
      expect(result).toBe('short text');
    });

    it('should truncate string data that exceeds MAX_SUMMARY_BYTES', async () => {
      const longString = 'A'.repeat(500);
      const result = await contextModeService.processInSandbox(longString);

      // Should be truncated to 297 chars + '...'
      expect(result.length).toBeLessThanOrEqual(300);
      expect(result.endsWith('...')).toBe(true);
    });

    it('should generate terse summary for object data', async () => {
      const result = await contextModeService.processInSandbox({
        success: true,
        data: {value: 42},
      });

      expect(result).toContain('[K-MODE]');
      expect(result).toContain('STATUS:OK');
      expect(result).toContain('SRC:Sandbox');
    });

    it('should show FAIL status for unsuccessful results', async () => {
      const result = await contextModeService.processInSandbox({
        success: false,
        error: 'Something went wrong',
      });

      expect(result).toContain('STATUS:FAIL');
    });

    it('should show DONE status when success field is missing', async () => {
      const result = await contextModeService.processInSandbox({
        items: [1, 2, 3],
      });

      expect(result).toContain('STATUS:DONE');
      expect(result).toContain('items');
    });

    it('should persist session data via IntelligenceStore', async () => {
      const {intelligenceStore} = require('../../store/IntelligenceStore');

      await contextModeService.processInSandbox({test: 'data'});

      expect(intelligenceStore.addSessionLog).toHaveBeenCalledTimes(1);
      expect(intelligenceStore.addSessionLog).toHaveBeenCalledWith(
        JSON.stringify({test: 'data'}),
      );
    });
  });

  describe('recoverSession', () => {
    it('should return null (implementation pending)', async () => {
      const result = await contextModeService.recoverSession();
      expect(result).toBeNull();
    });
  });
});
