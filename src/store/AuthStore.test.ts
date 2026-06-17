import {authStore} from './AuthStore';
import {authService} from '../services/AuthService';

jest.mock('../services/AuthService', () => ({
  authService: {
    isPinSet: jest.fn(),
    setPin: jest.fn(),
    validatePin: jest.fn(),
    clearPin: jest.fn(),
  },
}));

describe('AuthStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('initializes correctly when PIN is not set', async () => {
    (authService.isPinSet as jest.Mock).mockResolvedValue(false);
    await authStore.initialize();
    
    expect(authStore.isPinSet).toBe(false);
    expect(authStore.isUnlocked).toBe(true);
    expect(authStore.isLoading).toBe(false);
  });

  it('initializes correctly when PIN is set', async () => {
    (authService.isPinSet as jest.Mock).mockResolvedValue(true);
    await authStore.initialize();
    
    expect(authStore.isPinSet).toBe(true);
    expect(authStore.isUnlocked).toBe(false);
    expect(authStore.isLoading).toBe(false);
  });

  it('unlocks successfully with valid PIN', async () => {
    (authService.validatePin as jest.Mock).mockResolvedValue(true);
    
    const success = await authStore.unlock('1234');
    expect(success).toBe(true);
    expect(authStore.isUnlocked).toBe(true);
  });

  it('fails to unlock with invalid PIN', async () => {
    (authService.validatePin as jest.Mock).mockResolvedValue(false);
    authStore.isUnlocked = false;
    
    const success = await authStore.unlock('0000');
    expect(success).toBe(false);
    expect(authStore.isUnlocked).toBe(false);
  });
});