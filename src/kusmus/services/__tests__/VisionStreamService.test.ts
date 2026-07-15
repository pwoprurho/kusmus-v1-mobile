import {visionStreamService} from '../VisionStreamService';
import {modelStore} from '../../../store';

jest.mock('../../../store', () => ({
  modelStore: {
    context: null,
  },
}));

describe('VisionStreamService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    visionStreamService.stop(); // Ensure clean state
    (modelStore as any).context = null;
  });

  it('should report inactive when not streaming', () => {
    expect(visionStreamService.isActive()).toBe(false);
  });

  it('should call onError when no model context is available', async () => {
    const onError = jest.fn();
    const captureFrame = jest.fn();

    await visionStreamService.start(captureFrame, {
      prompt: 'Describe this',
      onError,
    });

    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining('No active local VLM'),
      }),
    );
    expect(captureFrame).not.toHaveBeenCalled();
  });

  it('should not start if already streaming', async () => {
    // @ts-ignore
    visionStreamService['isStreaming'] = true;

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation();

    await visionStreamService.start(jest.fn(), {prompt: 'test'});

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('already running'),
    );

    // Cleanup
    // @ts-ignore
    visionStreamService['isStreaming'] = false;
    warnSpy.mockRestore();
  });

  it('should stop cleanly', () => {
    // @ts-ignore
    visionStreamService['isStreaming'] = true;

    visionStreamService.stop();

    expect(visionStreamService.isActive()).toBe(false);
  });

  it('should report isActive=true when streaming', () => {
    // @ts-ignore
    visionStreamService['isStreaming'] = true;
    expect(visionStreamService.isActive()).toBe(true);

    // Cleanup
    visionStreamService.stop();
  });

  it('stop should be a no-op when not streaming', () => {
    // Should not throw
    visionStreamService.stop();
    expect(visionStreamService.isActive()).toBe(false);
  });
});
