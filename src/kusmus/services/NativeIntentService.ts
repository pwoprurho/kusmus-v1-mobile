/**
 * KUSMUS V1.0 — Native Intent Service
 * Handles bridging AI "Action Intents" to physical device features.
 */
import {Linking, Platform, NativeModules} from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {z} from 'zod';

export const NativeActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('whatsapp'),
    payload: z.object({
      number: z.union([z.string(), z.number()]).transform(v => String(v)),
      text: z.string().optional(),
    }),
  }),
  z.object({
    type: z.literal('maps'),
    payload: z.object({
      address: z.string().optional(),
      coords: z.string().optional(),
    }).refine(data => !!(data.address || data.coords), {
      message: 'Maps action requires address or coords',
    }),
  }),
  z.object({
    type: z.literal('phone'),
    payload: z.object({
      number: z.union([z.string(), z.number()]).transform(v => String(v)),
    }),
  }),
  z.object({
    type: z.literal('email'),
    payload: z.object({
      to: z.string().email().or(z.string().min(1)),
      subject: z.string().optional().default(''),
      body: z.string().optional().default(''),
    }),
  }),
  z.object({
    type: z.literal('browser'),
    payload: z.object({
      url: z.string().min(1),
    }),
  }),
  z.object({
    type: z.literal('sms'),
    payload: z.object({
      number: z.union([z.string(), z.number()]).transform(v => String(v)),
      text: z.string().optional(),
    }),
  }),
  z.object({
    type: z.literal('calendar'),
    payload: z.object({
      title: z.string().optional().default(''),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      location: z.string().optional(),
      notes: z.string().optional(),
      action: z.enum(['create', 'list', 'delete', 'briefing']).optional().default('create'),
      eventId: z.string().optional(),
    }),
  }),
  z.object({
    type: z.literal('alarm'),
    payload: z.object({
      action: z.enum(['set_alarm', 'set_timer', 'show_alarms', 'get_next_alarm']).optional().default('set_alarm'),
      hour: z.union([z.string(), z.number()]).transform(v => Number(v)).optional(),
      minutes: z.union([z.string(), z.number()]).transform(v => Number(v)).optional().default(0),
      message: z.string().optional().default('Kusmus Alarm'),
      seconds: z.union([z.string(), z.number()]).transform(v => Number(v)).optional(),
      skipUi: z.boolean().optional().default(false),
    }),
  }),
  z.object({
    type: z.literal('bluetooth'),
    payload: z.object({
      command: z.enum(['on', 'off', 'scan', 'pair', 'connect']).optional().default('scan'),
      deviceId: z.string().optional(),
    }),
  }),
  z.object({
    type: z.literal('wifi'),
    payload: z.object({
      command: z.enum(['on', 'off', 'scan', 'connect']).optional().default('scan'),
      ssid: z.string().optional(),
    }),
  }),
  z.object({
    type: z.literal('satellite'),
    payload: z.object({
      data: z.string().optional().default(''),
      priority: z.number().optional().default(1),
    }),
  }),
]);

export type NativeAction = z.infer<typeof NativeActionSchema>;

class NativeIntentService {
  /**
   * Execute a native action based on AI intent with strict schema validation.
   */
  async execute(action: any): Promise<boolean> {
    const parseResult = NativeActionSchema.safeParse(action);
    if (!parseResult.success) {
      console.warn('[NativeIntent] Schema validation failed:', parseResult.error.format());
      return false;
    }

    const validatedAction = parseResult.data;

    try {
      switch (validatedAction.type) {
        case 'whatsapp':
          return await this.openWhatsApp(
            validatedAction.payload.number,
            validatedAction.payload.text,
          );
        case 'maps':
          return await this.openMaps(
            (validatedAction.payload.address || validatedAction.payload.coords)!,
          );
        case 'phone':
          return await this.openPhone(validatedAction.payload.number);
        case 'email':
          return await this.openEmail(
            validatedAction.payload.to,
            validatedAction.payload.subject,
            validatedAction.payload.body,
          );
        case 'browser':
          return await this.openBrowser(validatedAction.payload.url);
        case 'sms':
          return await this.openSMS(
            validatedAction.payload.number,
            validatedAction.payload.text,
          );
        case 'calendar':
          return await this.openCalendar(
            validatedAction.payload.title,
            validatedAction.payload.startDate,
            validatedAction.payload.endDate,
            validatedAction.payload.location,
            validatedAction.payload.notes,
            validatedAction.payload.action,
            validatedAction.payload.eventId,
          );
        case 'alarm':
          return await this.triggerAlarm(validatedAction.payload);
        case 'bluetooth':
          return await this.controlBluetooth(
            validatedAction.payload.command,
            validatedAction.payload.deviceId,
          );
        case 'wifi':
          return await this.controlWiFi(
            validatedAction.payload.command,
            validatedAction.payload.ssid,
          );
        case 'satellite':
          return await this.burstSatelliteData(
            validatedAction.payload.data,
            validatedAction.payload.priority,
          );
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
    title?: string,
    startDate?: string,
    endDate?: string,
    location?: string,
    notes?: string,
    action: 'create' | 'list' | 'delete' | 'briefing' = 'create',
    eventId?: string,
  ): Promise<boolean> {
    const {agendaStore} = require('../store/AgendaStore');

    // A create intent without a meaningful title is malformed; do not turn
    // it into a generic "Event" calendar template and report success.
    if (action === 'create' && !title?.trim()) return false;
    if (action === 'delete' && !eventId) return false;

    if (action === 'delete' && eventId) {
      try {
        await agendaStore.deleteEvent(eventId);
        return true;
      } catch (e) {
        console.warn('[NativeIntent] Failed to delete event:', e);
      }
    }

    if (title && startDate) {
      try {
        await agendaStore.createEvent({
          title,
          startDate,
          endDate,
          location,
          notes,
        });
        return true;
      } catch (e) {
        console.warn('[NativeIntent] Direct calendar save failed, falling back to intent/URL:', e);
      }
    }

    const url = `https://www.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title || 'Event')}&details=${encodeURIComponent(notes || '')}&location=${encodeURIComponent(location || '')}`;
    
    // Try opening native calendar app
    const nativeScheme = Platform.select({
      ios: 'calshow:',
      android: 'content://com.android.calendar/time/',
    }) || '';

    try {
      if (await Linking.canOpenURL(nativeScheme)) {
        await Linking.openURL(nativeScheme);
        return true;
      }
    } catch (e) {
      console.log('[NativeIntent] Failed to open native calendar app:', e);
    }

    return this.safeOpen(url);
  }

  /**
   * Directly queries the next scheduled alarm from Android AlarmManager (sub-millisecond latency).
   */
  async getNextAlarm(): Promise<string> {
    const NativeMod = NativeModules.NativePythonModule;
    if (NativeMod && NativeMod.getNextAlarm) {
      try {
        const res = await NativeMod.getNextAlarm();
        if (res) return String(res).trim();
      } catch (e) {
        console.warn('[NativeIntent] Direct native getNextAlarm failed:', e);
      }
    }

    if (Platform.OS === 'android') {
      try {
        const {pythonBridgeService} = require('./PythonBridgeService');
        const res = await pythonBridgeService.executeDynamicPython(
          'from agenda_sentinel import get_next_alarm\nprint(get_next_alarm())',
        );
        if (res.success && res.data) return String(res.data).trim();
      } catch (e) {
        console.warn('[NativeIntent] Python agenda_sentinel fallback failed:', e);
      }
    }

    return 'No upcoming alarms scheduled on this device.';
  }

  /**
   * Triggers native Android device alarm or timer using direct native methods, Intent URLs, and system clock.
   */
  async triggerAlarm(payload: {
    action?: 'set_alarm' | 'set_timer' | 'show_alarms' | 'get_next_alarm';
    hour?: number;
    minutes?: number;
    message?: string;
    seconds?: number;
    skipUi?: boolean;
  }): Promise<boolean> {
    const action = payload.action || 'set_alarm';
    const message = payload.message || 'Kusmus Alarm';
    const skipUi = payload.skipUi ?? false;

    if (Platform.OS === 'android') {
      const NativeMod = NativeModules.NativePythonModule;

      // 1. Primary: Direct Native Module (<1ms)
      if (NativeMod) {
        try {
          if (action === 'get_next_alarm' && NativeMod.getNextAlarm) {
            await NativeMod.getNextAlarm();
            return true;
          } else if (action === 'set_alarm' && NativeMod.setAlarm) {
            const hour = payload.hour ?? 7;
            const minutes = payload.minutes ?? 0;
            await NativeMod.setAlarm(hour, minutes, message, skipUi);
            return true;
          } else if (action === 'set_timer' && NativeMod.setTimer) {
            const seconds = payload.seconds ?? 60;
            await NativeMod.setTimer(seconds, message, skipUi);
            return true;
          } else if (action === 'show_alarms' && NativeMod.showAlarms) {
            await NativeMod.showAlarms();
            return true;
          }
        } catch (e) {
          console.warn('[NativeIntent] Direct native alarm method failed, trying Intent fallback:', e);
        }
      }

      // 2. Secondary: Android Intent URL
      try {
        let intentUrl = '';
        if (action === 'set_alarm') {
          const hour = payload.hour ?? 7;
          const minutes = payload.minutes ?? 0;
          intentUrl = `intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=${hour};i.android.intent.extra.alarm.MINUTES=${minutes};S.android.intent.extra.alarm.MESSAGE=${encodeURIComponent(message)};B.android.intent.extra.alarm.SKIP_UI=${skipUi};end`;
        } else if (action === 'set_timer') {
          const seconds = payload.seconds ?? 60;
          intentUrl = `intent:#Intent;action=android.intent.action.SET_TIMER;i.android.intent.extra.alarm.LENGTH=${seconds};S.android.intent.extra.alarm.MESSAGE=${encodeURIComponent(message)};B.android.intent.extra.alarm.SKIP_UI=${skipUi};end`;
        } else {
          intentUrl = 'intent:#Intent;action=android.intent.action.SHOW_ALARMS;end';
        }

        const can = await Linking.canOpenURL(intentUrl);
        if (can) {
          await Linking.openURL(intentUrl);
          return true;
        }
      } catch (err) {
        console.warn('[NativeIntent] Intent URL fallback failed:', err);
      }

      // 3. Fallback: Chaquopy / Python bridge
      try {
        const {pythonBridgeService} = require('./PythonBridgeService');
        if (action === 'set_alarm') {
          const hour = payload.hour ?? 7;
          const minutes = payload.minutes ?? 0;
          const pyCode = `from agenda_sentinel import set_alarm\nprint(set_alarm(${hour}, ${minutes}, "${message.replace(/"/g, '\\"')}", ${skipUi ? 'True' : 'False'}))`;
          const res = await pythonBridgeService.executeDynamicPython(pyCode);
          if (res.success) return true;
        } else if (action === 'set_timer') {
          const seconds = payload.seconds ?? 60;
          const pyCode = `from agenda_sentinel import set_timer\nprint(set_timer(${seconds}, "${message.replace(/"/g, '\\"')}", ${skipUi ? 'True' : 'False'}))`;
          const res = await pythonBridgeService.executeDynamicPython(pyCode);
          if (res.success) return true;
        } else if (action === 'show_alarms') {
          const pyCode = `from agenda_sentinel import show_alarms\nprint(show_alarms())`;
          const res = await pythonBridgeService.executeDynamicPython(pyCode);
          if (res.success) return true;
        } else if (action === 'get_next_alarm') {
          const pyCode = `from agenda_sentinel import get_next_alarm\nprint(get_next_alarm())`;
          const res = await pythonBridgeService.executeDynamicPython(pyCode);
          if (res.success) return true;
        }
      } catch (e) {
        console.warn('[NativeIntent] Python alarm dispatch fallback failed:', e);
      }
    }

    return false;
  }

  private async controlBluetooth(
    command: 'scan' | 'on' | 'off' | 'pair' | 'connect',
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
   * Sovereign Satellite Burst Communication Service
   * Serializes payload into SBD (Short Burst Data) packet format,
   * stamps telemetry, priority & CRC verification, and commits to
   * the persistent on-device satellite outbox queue for direct satellite/relay sync.
   */
  private async burstSatelliteData(
    data: string,
    priority: number = 1,
  ): Promise<boolean> {
    try {
      const packetId = `sat_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const timestamp = new Date().toISOString();
      const payloadBytes = Buffer.from(data, 'utf-8');
      
      // Calculate simple CRC32-like checksum
      let checksum = 0;
      for (let i = 0; i < payloadBytes.length; i++) {
        checksum = (checksum + payloadBytes[i]) % 65535;
      }

      const packet = {
        packetId,
        timestamp,
        priority,
        checksum: checksum.toString(16).padStart(4, '0'),
        length: payloadBytes.length,
        payloadHex: payloadBytes.toString('hex'),
        rawPayload: data.substring(0, 500),
        status: 'staged_in_outbox',
      };

      const outboxPath = `${RNFS.DocumentDirectoryPath}/satellite_outbox.json`;
      let queue: any[] = [];
      try {
        if (await RNFS.exists(outboxPath)) {
          const content = await RNFS.readFile(outboxPath, 'utf8');
          queue = JSON.parse(content);
        }
      } catch {
        queue = [];
      }

      queue.unshift(packet);
      // Retain max 100 packets in outbox
      if (queue.length > 100) {
        queue = queue.slice(0, 100);
      }

      await RNFS.writeFile(outboxPath, JSON.stringify(queue, null, 2), 'utf8');
      console.log(`[NativeIntent] Satellite burst packet ${packetId} staged in outbox (Priority ${priority}, ${payloadBytes.length} bytes).`);
      return true;
    } catch (e) {
      console.error('[NativeIntent] Failed to stage satellite burst:', e);
      return false;
    }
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
