export const open = jest.fn(() => ({
  executeSync: jest.fn(() => ({ rows: [] })),
  execute: jest.fn(async () => ({ rows: [] })),
  close: jest.fn(),
}));

export default {
  open,
};
