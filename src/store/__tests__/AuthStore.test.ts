import { authStore } from '../AuthStore';
import { authService } from '../../services/AuthService';

jest.mock('../../services/AuthService', () => ({
  authService: {
    isPinSet: jest.fn(),
    setPin: jest.fn(),
    validatePin: jest.fn(),
    clearPin: jest.fn(),
    setPassword: jest.fn(),
    validatePassword: jest.fn(),
  },
}));

describe('AuthStore State Management', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize unlocked when PIN is not set', async () => {
    (authService.isPinSet as jest.Mock).mockResolvedValue(false);
    await authStore.initialize();
    
    expect(authStore.isPinSet).toBe(false);
    expect(authStore.isUnlocked).toBe(true);
    expect(authStore.isLoading).toBe(false);
  });

  it('should initialize locked when PIN is set', async () => {
    (authService.isPinSet as jest.Mock).mockResolvedValue(true);
    await authStore.initialize();
    
    expect(authStore.isPinSet).toBe(true);
    expect(authStore.isUnlocked).toBe(false); // App starts locked if a PIN exists
  });

  it('should automatically unlock after a new PIN is successfully set', async () => {
    await authStore.setPin('123456');
    
    expect(authService.setPin).toHaveBeenCalledWith('123456');
    expect(authStore.isPinSet).toBe(true);
    expect(authStore.isUnlocked).toBe(true);
  });

  it('should unlock when correct PIN is provided', async () => {
    (authService.validatePin as jest.Mock).mockResolvedValue(true);
    
    const result = await authStore.unlock('123456');
    
    expect(result).toBe(true);
    expect(authStore.isUnlocked).toBe(true);
    expect(authService.validatePin).toHaveBeenCalledWith('123456');
  });

  it('should lock the app if a PIN is set', () => {
    // Setup
    authStore.isPinSet = true;
    authStore.isUnlocked = true;
    
    // Action
    authStore.lock();
    
    // Assertion
    expect(authStore.isUnlocked).toBe(false);
  });
});
