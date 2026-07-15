import {dispatcherService} from '../DispatcherService';
import {initLlama} from 'llama.rn';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {brainHubStore} from '../../store/BrainHubStore';
import {modelStore} from '../../../store';

jest.mock('llama.rn', () => ({
  initLlama: jest.fn(),
}));

jest.mock('@dr.pogodin/react-native-fs', () => ({
  exists: jest.fn(),
}));

jest.mock('../../store/BrainHubStore', () => ({
  brainHubStore: {
    setDispatcherStatus: jest.fn(),
  },
}));

jest.mock('../../../store', () => ({
  modelStore: {
    getModelFullPath: jest.fn(),
  },
}));

jest.mock('../RufloOrchestrator', () => ({
  rufloOrchestrator: {
    dispatchTask: jest.fn(),
  },
  AgentRole: {},
}));

describe('DispatcherService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset internal state
    // @ts-ignore — accessing private field for test reset
    dispatcherService['context'] = null;
    // @ts-ignore
    dispatcherService['isInitializing'] = false;
  });

  describe('initialize', () => {
    it('should not initialize if already initialized', async () => {
      // @ts-ignore
      dispatcherService['context'] = {completion: jest.fn(), release: jest.fn()};

      await dispatcherService.initialize();

      expect(modelStore.getModelFullPath).not.toHaveBeenCalled();
    });

    it('should not initialize if already initializing', async () => {
      // @ts-ignore
      dispatcherService['isInitializing'] = true;

      await dispatcherService.initialize();

      expect(modelStore.getModelFullPath).not.toHaveBeenCalled();
    });

    it('should set status to idle when model file is not found', async () => {
      (modelStore.getModelFullPath as jest.Mock).mockResolvedValue('/models/qwen.gguf');
      (RNFS.exists as jest.Mock).mockResolvedValue(false);

      await dispatcherService.initialize();

      expect(brainHubStore.setDispatcherStatus).toHaveBeenCalledWith('loading');
      expect(brainHubStore.setDispatcherStatus).toHaveBeenCalledWith('idle');
      expect(initLlama).not.toHaveBeenCalled();
    });

    it('should initialize llama context when model exists', async () => {
      (modelStore.getModelFullPath as jest.Mock).mockResolvedValue('/models/qwen.gguf');
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      const mockContext = {completion: jest.fn(), release: jest.fn()};
      (initLlama as jest.Mock).mockResolvedValue(mockContext);

      await dispatcherService.initialize();

      expect(initLlama).toHaveBeenCalledWith(
        expect.objectContaining({
          model: '/models/qwen.gguf',
          n_ctx: 1024,
          n_threads: 4,
          n_gpu_layers: 0,
        }),
      );
      expect(brainHubStore.setDispatcherStatus).toHaveBeenCalledWith('active');
    });

    it('should set error status on initialization failure', async () => {
      (modelStore.getModelFullPath as jest.Mock).mockResolvedValue('/models/qwen.gguf');
      (RNFS.exists as jest.Mock).mockResolvedValue(true);
      (initLlama as jest.Mock).mockRejectedValue(new Error('OOM'));

      await dispatcherService.initialize();

      expect(brainHubStore.setDispatcherStatus).toHaveBeenCalledWith('error');
    });
  });

  describe('classifyIntent', () => {
    it('should return null when no context is available and init fails', async () => {
      (modelStore.getModelFullPath as jest.Mock).mockResolvedValue('/models/qwen.gguf');
      (RNFS.exists as jest.Mock).mockResolvedValue(false);

      const result = await dispatcherService.classifyIntent('Hello');

      expect(result).toBeNull();
    });

    it('should parse JSON response from completion', async () => {
      const mockContext = {
        completion: jest.fn().mockResolvedValue({
          text: '{"route": "Brand", "confidence": 0.95, "reason": "Content creation request"}',
        }),
        release: jest.fn(),
      };
      // @ts-ignore
      dispatcherService['context'] = mockContext;

      const result = await dispatcherService.classifyIntent('Write a post');

      expect(result).toEqual({
        route: 'Brand',
        confidence: 0.95,
        reason: 'Content creation request',
      });
    });

    it('should return null for non-JSON completion output', async () => {
      const mockContext = {
        completion: jest.fn().mockResolvedValue({
          text: 'I cannot classify this input',
        }),
        release: jest.fn(),
      };
      // @ts-ignore
      dispatcherService['context'] = mockContext;

      const result = await dispatcherService.classifyIntent('Random noise');

      expect(result).toBeNull();
    });

    it('should handle completion errors gracefully', async () => {
      const mockContext = {
        completion: jest.fn().mockRejectedValue(new Error('Context released')),
        release: jest.fn(),
      };
      // @ts-ignore
      dispatcherService['context'] = mockContext;

      const result = await dispatcherService.classifyIntent('Test');

      expect(result).toBeNull();
    });
  });

  describe('release', () => {
    it('should release context and reset dispatcher status', async () => {
      const mockContext = {
        release: jest.fn().mockResolvedValue(undefined),
      };
      // @ts-ignore
      dispatcherService['context'] = mockContext;

      await dispatcherService.release();

      expect(mockContext.release).toHaveBeenCalled();
      expect(brainHubStore.setDispatcherStatus).toHaveBeenCalledWith('idle');
      // @ts-ignore
      expect(dispatcherService['context']).toBeNull();
    });

    it('should be a no-op when no context exists', async () => {
      // @ts-ignore
      dispatcherService['context'] = null;

      await dispatcherService.release();

      expect(brainHubStore.setDispatcherStatus).not.toHaveBeenCalled();
    });
  });
});
