import Geolocation from '@react-native-community/geolocation';
import { Platform } from 'react-native';

export interface DynamicContextOptions {
  includeLocation?: boolean;
}

export async function getDynamicContext(options: DynamicContextOptions = {}): Promise<string> {
  const { includeLocation = false } = options;
  
  // 1. Get Date and Time
  const now = new Date();
  const dateStr = now.toLocaleDateString();
  const timeStr = now.toLocaleTimeString();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  
  let contextParts = [`Current Date: ${dateStr}`, `Current Time: ${timeStr} (${timezone})`];

  // 2. Get Location (if enabled and permitted)
  if (includeLocation) {
    try {
      const position = await new Promise<any>((resolve, reject) => {
        Geolocation.getCurrentPosition(
          resolve,
          reject,
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
      });
      
      const { latitude, longitude } = position.coords;
      contextParts.push(`Device Location: Latitude ${latitude.toFixed(4)}, Longitude ${longitude.toFixed(4)}`);
    } catch (error) {
      console.warn('[contextInjector] Failed to get location:', error);
      // We don't throw here to ensure we at least return date/time
      contextParts.push(`Device Location: Unavailable`);
    }
  }

  // Wrap in a system context block
  return `[System Context: ${contextParts.join(' | ')}]`;
}
