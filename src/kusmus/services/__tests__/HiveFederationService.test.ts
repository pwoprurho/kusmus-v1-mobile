import {hiveFederationService} from '../HiveFederationService';
import {hiveStore} from '../../store/HiveStore';
import {pythonBridgeService} from '../PythonBridgeService';

jest.mock('../../store/HiveStore', () => ({
  hiveStore: {
    hiveToggle: false,
    totalHivePower: 12.4,
  },
}));

jest.mock('../PythonBridgeService', () => ({
  pythonBridgeService: {
    executeDynamicPython: jest.fn(),
  },
}));

describe('HiveFederationService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (hiveStore as any).hiveToggle = false;
  });

  describe('triggerLocalTraining', () => {
    it('should abort when hiveToggle is disabled', async () => {
      const spy = jest.spyOn(console, 'log').mockImplementation();

      const result = await hiveFederationService.triggerLocalTraining();

      expect(result).toBe(false);
      expect(spy).toHaveBeenCalledWith(
        expect.stringContaining('Federation disabled by user'),
      );
      spy.mockRestore();
    });

    it('should execute PEFT LoRA batch with Differential Privacy when forced', async () => {
      (hiveStore as any).hiveToggle = true;
      (pythonBridgeService.executeDynamicPython as jest.Mock).mockResolvedValue({
        success: true,
        data: JSON.stringify({
          success: true,
          adapter_path: '/hive/adapters/adapter_delta_123.json',
          rank: 4,
          parameters_updated: 1024,
          epsilon: 2.5,
          delta: 1e-5,
          clipping_norm: 1.0,
        }),
      });

      const result = await hiveFederationService.triggerLocalTraining(true);

      expect(result).toBe(true);
      expect(pythonBridgeService.executeDynamicPython).toHaveBeenCalled();
    });
  });

  describe('runPeftBatch', () => {
    it('should compute LoRA adapter delta and return DP privacy budget', async () => {
      (pythonBridgeService.executeDynamicPython as jest.Mock).mockResolvedValue({
        success: true,
        data: JSON.stringify({
          success: true,
          adapter_path: '/hive/adapters/adapter_delta_123.json',
          rank: 4,
          parameters_updated: 1024,
          epsilon: 2.5,
          delta: 1e-5,
          clipping_norm: 1.0,
        }),
      });

      const result = await hiveFederationService.runPeftBatch();

      expect(result.success).toBe(true);
      expect(result.rank).toBe(4);
      expect(result.privacyBudget.epsilon).toBe(2.5);
      expect(result.privacyBudget.clippingNorm).toBe(1.0);
    });
  });

  describe('verifyNodeIdentity', () => {
    it('should verify valid node identifier', async () => {
      const result = await hiveFederationService.verifyNodeIdentity('node-123');
      expect(result).toBe(true);
    });

    it('should verify ed25519 node identity format', async () => {
      const result = await hiveFederationService.verifyNodeIdentity('ed25519_brand_a1b2c3d4');
      expect(result).toBe(true);
    });

    it('should reject invalid or malformed node identifier', async () => {
      const result = await hiveFederationService.verifyNodeIdentity('!@#$%^&*()');
      expect(result).toBe(false);
    });
  });
});
