export const initWhisper = jest.fn().mockResolvedValue({
  transcribe: jest.fn(() => ({
    promise: Promise.resolve({result: ''}),
    stop: jest.fn(),
  })),
  release: jest.fn().mockResolvedValue(undefined),
});

