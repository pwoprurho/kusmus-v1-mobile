const listeners = {};

const AudioRecord = {
  init: jest.fn(),
  start: jest.fn(),
  stop: jest.fn().mockResolvedValue(''),
  on: jest.fn((event, callback) => {
    listeners[event] = callback;
  }),
  removeListener: jest.fn(event => {
    delete listeners[event];
  }),
  __emit: (event, value) => {
    if (listeners[event]) listeners[event](value);
  },
};

module.exports = {
  __esModule: true,
  default: AudioRecord,
};
