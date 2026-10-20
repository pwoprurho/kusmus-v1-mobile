import {linguisticService} from '../LinguisticService';
import {linguisticStore} from '../../store/LinguisticStore';
import {pythonBridgeService} from '../PythonBridgeService';

jest.mock('../PythonBridgeService', () => ({
  pythonBridgeService: {
    executeDynamicPython: jest.fn(),
  },
}));

describe('LinguisticService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    linguisticStore.setLearningActive(false);
  });

  it('should run authentic linguistic curation batch and update store progress', async () => {
    (pythonBridgeService.executeDynamicPython as jest.Mock).mockResolvedValue({
      success: true,
      data: JSON.stringify({
        status: 'YES|PASS',
        category: 'lexical_alignment',
        transcript: 'Wetin dey happen for area today?',
        confidence: 0.95,
      }),
    });

    const updateSpy = jest.spyOn(linguisticStore, 'updateProgress');

    await linguisticService.curateLinguisticBatch('pcm', 2);

    expect(updateSpy).toHaveBeenCalledWith('pcm', 1, 0);
    expect(pythonBridgeService.executeDynamicPython).toHaveBeenCalled();
  });

  it('should record silver sample on NO verdict', async () => {
    (pythonBridgeService.executeDynamicPython as jest.Mock).mockResolvedValue({
      success: true,
      data: JSON.stringify({
        status: 'NO|ACCENT',
        category: 'syntax_drift',
        transcript: 'Some out-of-domain text',
        confidence: 0.4,
      }),
    });

    const updateSpy = jest.spyOn(linguisticStore, 'updateProgress');

    await linguisticService.curateLinguisticBatch('yo', 1);

    expect(updateSpy).toHaveBeenCalledWith('yo', 0, 1);
  });

  it('should finalize language model and trigger gold standard fine-tuning', async () => {
    (pythonBridgeService.executeDynamicPython as jest.Mock).mockResolvedValue({
      success: true,
      data: 'Exporting pcm_TTS_GOLD.csv',
    });

    const ok = await linguisticService.finalizeLanguageModel('pcm');
    expect(ok).toBe(true);
  });
});
