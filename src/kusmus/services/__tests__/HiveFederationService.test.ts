import {hiveFederationService} from '../HiveFederationService';
import {hiveStore} from '../../store/HiveStore';

jest.mock('../../store/HiveStore', () => ({
  hiveStore: {
    hiveToggle: false,
  },
}));

describe('HiveFederationService (V1.0 Simulation)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset the mock
    (hiveStore as any).hiveToggle = false;
  });

  describe('triggerLocalTraining', () => {
    it('should abort when hiveToggle is disabled', async () => {
      const spy = jest.spyOn(console, 'log').mockImplementation();

      await hiveFederationService.triggerLocalTraining();

      expect(spy).toHaveBeenCalledWith(
        expect.stringContaining('Federation disabled by user'),
      );
      spy.mockRestore();
    });

    it('should log simulation warning when enabled', async () => {
      (hiveStore as any).hiveToggle = true;
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation();

      await hiveFederationService.triggerLocalTraining();

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('V1.0 simulation stub'),
      );
      warnSpy.mockRestore();
    });
  });

  describe('verifyNodeIdentity', () => {
    it('should always return true (V1.0 stub)', async () => {
      const result = await hiveFederationService.verifyNodeIdentity('node-123');
      expect(result).toBe(true);
    });

    it('should log simulation warning', async () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation();

      await hiveFederationService.verifyNodeIdentity('node-abc');

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('V1.0 stub'),
      );
      warnSpy.mockRestore();
    });
  });
});
