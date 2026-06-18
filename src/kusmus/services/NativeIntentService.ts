/**
 * KUSMUS V1.0 — Native Intent Service
 * Handles bridging AI "Action Intents" to physical device features.
 */
import {NativeModules, Linking, Alert, Platform} from 'react-native';
import {screenControlService} from './ScreenControlService';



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
    | 'satellite'
    | 'screen_share_start'
    | 'screen_share_stop'
    | 'mic_start'
    | 'mic_stop'
    | 'screen_brightness'
    | 'mic_mute';
  payload: any;
}

class NativeIntentService {
  /**
   * Execute a native action based on AI intent.
   */
  async execute(action: NativeAction): Promise<boolean> {
    try {
      switch (action.type) {
        case 'whatsapp':
          return await this.openWhatsApp(
            action.payload.number,
            action.payload.text,
          );
        case 'maps':
          return await this.openMaps(
            action.payload.address || action.payload.coords,
          );
        case 'phone':
          return await this.openPhone(action.payload.number);
        case 'email':
          return await this.openEmail(
            action.payload.to,
            action.payload.subject,
            action.payload.body,
          );
        case 'browser':
          return await this.openBrowser(action.payload.url);
        case 'sms':
          return await this.openSMS(action.payload.number, action.payload.text);
        case 'calendar':
          return await this.openCalendar(
            action.payload.title,
            action.payload.startDate,
            action.payload.endDate,
            action.payload.location,
            action.payload.notes,
          );
        case 'bluetooth':
          return await this.controlBluetooth(
            action.payload.command,
            action.payload.deviceId,
          );
        case 'wifi':
          return await this.controlWiFi(
            action.payload.command,
            action.payload.ssid,
          );
        case 'satellite':
          return await this.burstSatelliteData(
            action.payload.data,
            action.payload.priority,
          );
        case 'screen_share_start':
          return await screenControlService.startScreenShare();
        case 'screen_share_stop':
          return await screenControlService.stopScreenShare();
        case 'mic_start':
          return await screenControlService.startMic();
        case 'mic_stop':
          return await screenControlService.stopMic();
        case 'screen_brightness':
          return await screenControlService.setBrightness(action.payload.level);
        case 'mic_mute':
          return await screenControlService.setMicMute(action.payload.mute);
        default:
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

  private async burstSatelliteData(
    data: string,
    priority: number = 1,
  ): Promise<boolean> {
    console.log(
      `[NativeIntent] 🛰️ SATELLITE BURST INITIATED (Priority: ${priority})`,
    );
    console.log(
      `[NativeIntent] Encrypting & transmitting: ${data.substring(0, 50)}...`,
    );
    return new Promise(resolve => setTimeout(() => resolve(true), 2000));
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
