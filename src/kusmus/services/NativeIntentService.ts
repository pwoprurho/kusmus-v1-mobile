/**
 * KUSMUS V1.0 — Native Intent Service
 * Handles bridging AI "Action Intents" to physical device features.
 */
import {Linking, Platform} from 'react-native';

export interface NativeAction {
  type:
    | 'whatsapp'
    | 'maps'
    | 'phone'
    | 'email'
    | 'browser'
    | 'sms'
    | 'calendar'
    | 'bluetooth'
    | 'wifi'
    | 'satellite';
  payload: any;
}

class NativeIntentService {
  /**
   * Execute a native action based on AI intent.
   */
  async execute(action: NativeAction): Promise<boolean> {
    if (!action || !action.type) {
      console.error('[NativeIntent] Invalid action format:', action);
      return false;
    }
    
    const payload = action.payload || {};

    try {
      switch (action.type) {
        case 'whatsapp':
          if (!payload.number) {
            console.warn('[NativeIntent] WhatsApp action missing number');
            return false;
          }
          return await this.openWhatsApp(
            String(payload.number),
            payload.text ? String(payload.text) : undefined,
          );
        case 'maps':
          if (!payload.address && !payload.coords) {
            console.warn('[NativeIntent] Maps action missing address or coords');
            return false;
          }
          return await this.openMaps(
            payload.address || payload.coords,
          );
        case 'phone':
          if (!payload.number) {
            console.warn('[NativeIntent] Phone action missing number');
            return false;
          }
          return await this.openPhone(String(payload.number));
        case 'email':
          if (!payload.to) {
            console.warn('[NativeIntent] Email action missing to address');
            return false;
          }
          return await this.openEmail(
            String(payload.to),
            payload.subject ? String(payload.subject) : '',
            payload.body ? String(payload.body) : '',
          );
        case 'browser':
          if (!payload.url) {
            console.warn('[NativeIntent] Browser action missing URL');
            return false;
          }
          return await this.openBrowser(String(payload.url));
        case 'sms':
          if (!payload.number) {
            console.warn('[NativeIntent] SMS action missing number');
            return false;
          }
          return await this.openSMS(
            String(payload.number),
            payload.text ? String(payload.text) : undefined,
          );
        case 'calendar':
          if (!payload.title) {
            console.warn('[NativeIntent] Calendar action missing title');
            return false;
          }
          return await this.openCalendar(
            String(payload.title),
            payload.startDate ? String(payload.startDate) : undefined,
            payload.endDate ? String(payload.endDate) : undefined,
            payload.location ? String(payload.location) : undefined,
            payload.notes ? String(payload.notes) : undefined,
          );
        case 'bluetooth':
          return await this.controlBluetooth(
            payload.command || 'scan',
            payload.deviceId ? String(payload.deviceId) : undefined,
          );
        case 'wifi':
          return await this.controlWiFi(
            payload.command || 'scan',
            payload.ssid ? String(payload.ssid) : undefined,
          );
        case 'satellite':
          return await this.burstSatelliteData(
            payload.data ? String(payload.data) : '',
            payload.priority !== undefined ? Number(payload.priority) : 1,
          );
        default:
          console.warn('[NativeIntent] Unsupported action type:', action.type);
          return false;
      }
    } catch (error) {
      console.error('[NativeIntent] Action failed:', error);
      return false;
    }
  }

  private async openWhatsApp(number: string, text?: string): Promise<boolean> {
    const cleanNumber = number.replace(/\D/g, '');
    const url = `whatsapp://send?phone=${cleanNumber}${text ? `&text=${encodeURIComponent(text)}` : ''}`;
    return this.safeOpen(url);
  }

  private async openMaps(query: string): Promise<boolean> {
    const url =
      Platform.select({
        ios: `maps:0,0?q=${encodeURIComponent(query)}`,
        android: `geo:0,0?q=${encodeURIComponent(query)}`,
      }) || '';
    return this.safeOpen(url);
  }

  private async openPhone(number: string): Promise<boolean> {
    return this.safeOpen(`tel:${number}`);
  }

  private async openEmail(
    to: string,
    subject: string,
    body: string,
  ): Promise<boolean> {
    const url = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return this.safeOpen(url);
  }

  private async openBrowser(url: string): Promise<boolean> {
    try {
      await Linking.openURL(url);
      return true;
    } catch (e) {
      console.warn('[NativeIntent] Direct openURL failed, trying safeOpen:', e);
      return this.safeOpen(url);
    }
  }

  private async openSMS(number: string, text?: string): Promise<boolean> {
    const url = `sms:${number}${text ? `${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(text)}` : ''}`;
    return this.safeOpen(url);
  }

  private async openCalendar(
    title: string,
    startDate?: string,
    endDate?: string,
    location?: string,
    notes?: string,
  ): Promise<boolean> {
    console.log('[NativeIntent] Calendar event staged:', {
      title,
      startDate,
      endDate,
      location,
      notes,
    });
    const url = `https://www.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&details=${encodeURIComponent(notes || '')}&location=${encodeURIComponent(location || '')}`;
    
    // Try opening native calendar app
    const nativeScheme = Platform.select({
      ios: 'calshow:',
      android: 'content://com.android.calendar/time/',
    }) || '';

    try {
      if (await Linking.canOpenURL(nativeScheme)) {
        await Linking.openURL(nativeScheme);
      }
    } catch (e) {
      console.log('[NativeIntent] Failed to open native calendar app:', e);
    }

    return this.safeOpen(url);
  }

  private async controlBluetooth(
    command: 'scan' | 'on' | 'off' | 'pair',
    deviceId?: string,
  ): Promise<boolean> {
    console.log(
      `[NativeIntent] Bluetooth Command: ${command}${deviceId ? ` on ${deviceId}` : ''}`,
    );
    const url = Platform.select({
      ios: 'App-Prefs:root=Bluetooth',
      android: 'intent:#Intent;action=android.settings.BLUETOOTH_SETTINGS;end',
    }) || '';
    
    try {
      const ok = await this.safeOpen(url);
      if (ok) return true;
    } catch (e) {
      // ignore
    }
    return Linking.openSettings().then(() => true).catch(() => false);
  }

  private async controlWiFi(
    command: 'on' | 'off' | 'scan' | 'connect',
    ssid?: string,
  ): Promise<boolean> {
    console.log(
      `[NativeIntent] WiFi Command: ${command}${ssid ? ` to ${ssid}` : ''}`,
    );
    const url = Platform.select({
      ios: 'App-Prefs:root=WIFI',
      android: 'intent:#Intent;action=android.settings.WIFI_SETTINGS;end',
    }) || '';

    try {
      const ok = await this.safeOpen(url);
      if (ok) return true;
    } catch (e) {
      // ignore
    }
    return Linking.openSettings().then(() => true).catch(() => false);
  }

  /**
   * SIMULATION STUB — V1.0
   * Satellite burst communication is not yet implemented.
   * This method logs the intent but performs no real transmission.
   * TODO: Integrate with a real satellite modem SDK (e.g. Iridium, Globalstar).
   */
  private async burstSatelliteData(
    _data: string,
    priority: number = 1,
  ): Promise<boolean> {
    console.warn(
      `[NativeIntent] ⚠️ SATELLITE BURST is a V1.0 simulation stub (Priority: ${priority}). No data was transmitted.`,
    );
    return false;
  }

  private async safeOpen(url: string): Promise<boolean> {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
        return true;
      }
    } catch (e) {
      console.log(`[NativeIntent] canOpenURL failed for: ${url}`, e);
    }
    return false;
  }
}

export const nativeIntentService = new NativeIntentService();
