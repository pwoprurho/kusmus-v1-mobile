import {nativeIntentService} from '../NativeIntentService';
import {Linking} from 'react-native';

// React Native's Linking is auto-mocked by jest
jest.mock('react-native', () => {
  const RN = jest.requireActual('react-native');
  return {
    ...RN,
    Platform: {
      ...RN.Platform,
      OS: 'android',
      select: (obj: any) => obj.android || '',
    },
    Linking: {
      canOpenURL: jest.fn(),
      openURL: jest.fn(),
      openSettings: jest.fn(),
    },
  };
});

describe('NativeIntentService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return false for invalid action', async () => {
    const result = await nativeIntentService.execute(null as any);
    expect(result).toBe(false);
  });

  it('should return false for action with missing type', async () => {
    const result = await nativeIntentService.execute({} as any);
    expect(result).toBe(false);
  });

  describe('whatsapp', () => {
    it('should return false when number is missing', async () => {
      const result = await nativeIntentService.execute({
        type: 'whatsapp',
        payload: {},
      });
      expect(result).toBe(false);
    });

    it('should open WhatsApp URL with cleaned number', async () => {
      (Linking.canOpenURL as jest.Mock).mockResolvedValue(true);
      (Linking.openURL as jest.Mock).mockResolvedValue(undefined);

      const result = await nativeIntentService.execute({
        type: 'whatsapp',
        payload: {number: '+234-801-234-5678', text: 'Hello'},
      });

      expect(result).toBe(true);
      expect(Linking.openURL).toHaveBeenCalledWith(
        expect.stringContaining('whatsapp://send?phone=2348012345678'),
      );
      expect(Linking.openURL).toHaveBeenCalledWith(
        expect.stringContaining('text=Hello'),
      );
    });
  });

  describe('phone', () => {
    it('should return false when number is missing', async () => {
      const result = await nativeIntentService.execute({
        type: 'phone',
        payload: {},
      });
      expect(result).toBe(false);
    });

    it('should open tel: URL', async () => {
      (Linking.canOpenURL as jest.Mock).mockResolvedValue(true);
      (Linking.openURL as jest.Mock).mockResolvedValue(undefined);

      const result = await nativeIntentService.execute({
        type: 'phone',
        payload: {number: '08012345678'},
      });

      expect(result).toBe(true);
      expect(Linking.openURL).toHaveBeenCalledWith('tel:08012345678');
    });
  });

  describe('email', () => {
    it('should return false when "to" is missing', async () => {
      const result = await nativeIntentService.execute({
        type: 'email',
        payload: {},
      });
      expect(result).toBe(false);
    });

    it('should open mailto: URL with subject and body', async () => {
      (Linking.canOpenURL as jest.Mock).mockResolvedValue(true);
      (Linking.openURL as jest.Mock).mockResolvedValue(undefined);

      const result = await nativeIntentService.execute({
        type: 'email',
        payload: {
          to: 'test@example.com',
          subject: 'Hello',
          body: 'World',
        },
      });

      expect(result).toBe(true);
      expect(Linking.openURL).toHaveBeenCalledWith(
        expect.stringContaining('mailto:test@example.com'),
      );
    });
  });

  describe('browser', () => {
    it('should return false when URL is missing', async () => {
      const result = await nativeIntentService.execute({
        type: 'browser',
        payload: {},
      });
      expect(result).toBe(false);
    });

    it('should open URL directly via Linking', async () => {
      (Linking.openURL as jest.Mock).mockResolvedValue(undefined);

      const result = await nativeIntentService.execute({
        type: 'browser',
        payload: {url: 'https://example.com'},
      });

      expect(result).toBe(true);
      expect(Linking.openURL).toHaveBeenCalledWith('https://example.com');
    });
  });

  describe('maps', () => {
    it('should return false when address and coords are missing', async () => {
      const result = await nativeIntentService.execute({
        type: 'maps',
        payload: {},
      });
      expect(result).toBe(false);
    });
  });

  describe('sms', () => {
    it('should return false when number is missing', async () => {
      const result = await nativeIntentService.execute({
        type: 'sms',
        payload: {},
      });
      expect(result).toBe(false);
    });
  });

  describe('calendar', () => {
    it('should return false when title is missing', async () => {
      const result = await nativeIntentService.execute({
        type: 'calendar',
        payload: {},
      });
      expect(result).toBe(false);
    });
  });

  describe('bluetooth', () => {
    it('should attempt to open Bluetooth settings', async () => {
      (Linking.canOpenURL as jest.Mock).mockResolvedValue(true);
      (Linking.openURL as jest.Mock).mockResolvedValue(undefined);

      const result = await nativeIntentService.execute({
        type: 'bluetooth',
        payload: {command: 'scan'},
      });

      expect(result).toBe(true);
    });

    it('should fall back to openSettings on failure', async () => {
      (Linking.canOpenURL as jest.Mock).mockResolvedValue(false);
      (Linking.openSettings as jest.Mock).mockResolvedValue(undefined);

      const result = await nativeIntentService.execute({
        type: 'bluetooth',
        payload: {},
      });

      expect(Linking.openSettings).toHaveBeenCalled();
      expect(result).toBe(true);
    });
  });

  describe('satellite (simulation stub)', () => {
    it('should return false since satellite is a V1.0 stub', async () => {
      const result = await nativeIntentService.execute({
        type: 'satellite',
        payload: {data: 'test-burst', priority: 2},
      });

      // After cleanup, satellite stub returns false
      expect(result).toBe(false);
    });
  });

  describe('unsupported action type', () => {
    it('should return false for unknown action types', async () => {
      const result = await nativeIntentService.execute({
        type: 'unknown_action' as any,
        payload: {},
      });
      expect(result).toBe(false);
    });
  });
});
