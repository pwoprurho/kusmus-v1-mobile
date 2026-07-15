import {pythonBridgeService} from '../PythonBridgeService';
import {NativeModules} from 'react-native';
import Config from 'react-native-config';
import axios from 'axios';

jest.mock('axios');
jest.mock('react-native-config', () => ({
  KUSMUS_API_KEY: '',
  KUSMUS_SERVER_URL: 'http://test-server:5000',
}));

jest.mock('../../store/IntelligenceStore', () => ({
  intelligenceStore: {
    serverUrl: 'http://test-server:5000',
  },
}));

describe('PythonBridgeService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('executeRemoteSkill', () => {
    it('should fail immediately indicating remote execution is disabled', async () => {
      const result = await pythonBridgeService.executeRemoteSkill('test_skill', {
        input: 'data',
      });

      expect(result.success).toBe(false);
      expect(result.skill_id).toBe('test_skill');
      expect(result.error).toContain('disabled');
      expect(axios.post).not.toHaveBeenCalled();
    });
  });

  describe('executeDynamicPython', () => {
    it('should execute code via NativePythonModule when available', async () => {
      NativeModules.NativePythonModule = {
        runPythonCode: jest.fn().mockResolvedValue('42'),
      };

      const result = await pythonBridgeService.executeDynamicPython('print(42)');

      expect(result.success).toBe(true);
      expect(result.skill_id).toBe('dynamic_code');
      expect(result.data).toBe('42');
      expect(NativeModules.NativePythonModule.runPythonCode).toHaveBeenCalledWith(
        'print(42)',
      );

      delete NativeModules.NativePythonModule;
    });

    it('should return error when NativePythonModule is not available', async () => {
      NativeModules.NativePythonModule = undefined;

      const result = await pythonBridgeService.executeDynamicPython('print(1)');

      expect(result.success).toBe(false);
      expect(result.error).toContain('NativePythonModule is not available');
    });

    it('should handle native execution errors', async () => {
      NativeModules.NativePythonModule = {
        runPythonCode: jest.fn().mockRejectedValue(new Error('SyntaxError')),
      };

      const result = await pythonBridgeService.executeDynamicPython('def()');

      expect(result.success).toBe(false);
      expect(result.error).toContain('SyntaxError');

      delete NativeModules.NativePythonModule;
    });
  });

  describe('fetchInstalledPackages', () => {
    it('should return default packages when NativePythonModule is unavailable', async () => {
      NativeModules.NativePythonModule = undefined;

      const packages = await pythonBridgeService.fetchInstalledPackages();

      expect(packages).toEqual(
        expect.arrayContaining(['sys', 'os', 'math', 'json']),
      );
    });

    it('should parse comma-separated package list from native output', async () => {
      NativeModules.NativePythonModule = {
        runPythonCode: jest.fn().mockResolvedValue('sys,os,math,json,re'),
      };

      const packages = await pythonBridgeService.fetchInstalledPackages();

      expect(packages).toEqual(['sys', 'os', 'math', 'json', 're']);

      delete NativeModules.NativePythonModule;
    });
  });
});
