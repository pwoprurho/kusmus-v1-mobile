import {skillRunner} from '../SkillRunner';
import {pythonBridgeService} from '../PythonBridgeService';
import {nativeIntentService} from '../NativeIntentService';
import {contextModeService} from '../ContextModeService';
import {ragService} from '../RagService';

// ─── Mocks ───────────────────────────────────────────────

jest.mock('../PythonBridgeService', () => ({
  pythonBridgeService: {
    executeDynamicPython: jest.fn(),
    executeRemoteSkill: jest.fn(),
  },
}));

jest.mock('../NativeIntentService', () => ({
  nativeIntentService: {
    execute: jest.fn(),
  },
}));

jest.mock('../ContextModeService', () => ({
  contextModeService: {
    processInSandbox: jest.fn().mockResolvedValue('summarized'),
  },
}));

jest.mock('../RagService', () => ({
  ragService: {
    ingestAndQueryPdf: jest.fn(),
    extractTextFromImage: jest.fn(),
    cloneVoice: jest.fn(),
  },
}));

jest.mock('../LinguisticService', () => ({
  linguisticService: {
    curateLinguisticBatch: jest.fn(),
  },
}));

jest.mock('../../skills/registry', () => ({
  getSkillById: jest.fn((id: string) => {
    if (id === 'pdf_rag_ingest') {
      return {id: 'pdf_rag_ingest', source: 'kusmus/rag', schema: {}};
    }
    if (id === 'image_ocr_extract') {
      return {id: 'image_ocr_extract', source: 'kusmus/ocr', schema: {}};
    }
    if (id === 'voice_cloning_profile') {
      return {id: 'voice_cloning_profile', source: 'kusmus/cloner', schema: {}};
    }
    if (id === 'remote_py_skill') {
      return {id: 'remote_py_skill', source: 'skills/remote.py', schema: {}};
    }
    return undefined;
  }),
}));

// ─── Tests ───────────────────────────────────────────────

describe('SkillRunner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('python_interpreter', () => {
    it('should execute Python code via PythonBridgeService', async () => {
      (pythonBridgeService.executeDynamicPython as jest.Mock).mockResolvedValue({
        success: true,
        skill_id: 'dynamic_code',
        data: 'Hello World',
      });

      const result = await skillRunner.runSkill('python_interpreter', {
        code: 'print("Hello World")',
      });

      expect(result.success).toBe(true);
      expect(result.data).toBe('Hello World');
      expect(result.actionTaken).toBe('python');
      expect(pythonBridgeService.executeDynamicPython).toHaveBeenCalledWith(
        'print("Hello World")',
      );
    });

    it('should handle missing code by using empty string', async () => {
      (pythonBridgeService.executeDynamicPython as jest.Mock).mockResolvedValue({
        success: false,
        skill_id: 'dynamic_code',
        error: 'No code provided',
      });

      const result = await skillRunner.runSkill('python_interpreter', {});
      expect(pythonBridgeService.executeDynamicPython).toHaveBeenCalledWith('');
    });

    it('should also accept "script" param as fallback', async () => {
      (pythonBridgeService.executeDynamicPython as jest.Mock).mockResolvedValue({
        success: true,
        skill_id: 'dynamic_code',
        data: '42',
      });

      await skillRunner.runSkill('python_interpreter', {
        script: 'print(42)',
      });

      expect(pythonBridgeService.executeDynamicPython).toHaveBeenCalledWith(
        'print(42)',
      );
    });

    it('should propagate errors from PythonBridge', async () => {
      (pythonBridgeService.executeDynamicPython as jest.Mock).mockResolvedValue({
        success: false,
        skill_id: 'dynamic_code',
        error: 'SyntaxError: invalid syntax',
      });

      const result = await skillRunner.runSkill('python_interpreter', {
        code: 'def()',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('SyntaxError: invalid syntax');
    });
  });

  describe('linguistic_learning', () => {
    it('should return error when no language specified', async () => {
      const result = await skillRunner.runSkill('linguistic_learning', {});
      expect(result.success).toBe(false);
      expect(result.error).toBe('No language specified for learning.');
    });

    it('should execute linguistic curation with language and batch size', async () => {
      const result = await skillRunner.runSkill('linguistic_learning', {
        language: 'en-NG',
        batch_size: 5,
      });

      expect(result.success).toBe(true);
      expect(result.actionTaken).toBe('linguistic_learning_en-NG');
    });
  });

  describe('native intents (bluetooth, wifi, satellite)', () => {
    it('should route bluetooth_control to NativeIntentService', async () => {
      (nativeIntentService.execute as jest.Mock).mockResolvedValue(true);

      const result = await skillRunner.runSkill('bluetooth_control', {
        command: 'scan',
      });

      expect(nativeIntentService.execute).toHaveBeenCalledWith({
        type: 'bluetooth',
        payload: {command: 'scan'},
      });
      expect(result.success).toBe(true);
      expect(result.actionTaken).toBe('bluetooth');
    });

    it('should route wifi_control to NativeIntentService', async () => {
      (nativeIntentService.execute as jest.Mock).mockResolvedValue(false);

      const result = await skillRunner.runSkill('wifi_control', {
        command: 'connect',
        ssid: 'TestNetwork',
      });

      expect(nativeIntentService.execute).toHaveBeenCalledWith({
        type: 'wifi',
        payload: {command: 'connect', ssid: 'TestNetwork'},
      });
      expect(result.success).toBe(false);
    });

    it('should route satellite_burst to NativeIntentService', async () => {
      (nativeIntentService.execute as jest.Mock).mockResolvedValue(false);

      const result = await skillRunner.runSkill('satellite_burst', {
        data: 'test-payload',
        priority: 3,
      });

      expect(nativeIntentService.execute).toHaveBeenCalledWith({
        type: 'satellite',
        payload: {data: 'test-payload', priority: 3},
      });
      // Satellite is a stub that now returns false
      expect(result.actionTaken).toBe('satellite');
    });
  });

  describe('registry-based skills', () => {
    it('should execute pdf_rag_ingest via RAG service', async () => {
      (ragService.ingestAndQueryPdf as jest.Mock).mockResolvedValue({
        success: true,
        context: 'Relevant PDF text about AI...',
        message: 'Found 3 matches',
      });

      const result = await skillRunner.runSkill('pdf_rag_ingest', {
        query: 'What is AI?',
        folder_path: '/docs',
      });

      expect(result.success).toBe(true);
      // ContextMode wraps the result — data should be the sandbox summary
      expect(result.data).toBe('summarized');
    });

    it('should execute image_ocr_extract via RAG service', async () => {
      (ragService.extractTextFromImage as jest.Mock).mockResolvedValue({
        success: true,
        text: 'OCR extracted text',
      });

      const result = await skillRunner.runSkill('image_ocr_extract', {
        image_uri: '/path/to/image.png',
      });

      expect(result.success).toBe(true);
    });

    it('should immediately fail and block Python-source skills from executing', async () => {
      const result = await skillRunner.runSkill('remote_py_skill', {
        input: 'test',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('disabled');
      expect(pythonBridgeService.executeRemoteSkill).not.toHaveBeenCalled();
    });
  });

  describe('fallback handling', () => {
    it('should return error for unregistered skills', async () => {
      const result = await skillRunner.runSkill('nonexistent_skill', {});

      // Unregistered skill goes through fallback path + context mode
      expect(result.success).toBe(false);
    });
  });
});
