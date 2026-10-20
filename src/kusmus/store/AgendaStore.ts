import {makeAutoObservable, runInAction} from 'mobx';
import RNCalendarEvents, {CalendarEventReadable} from 'react-native-calendar-events';
import {modelStore} from '../../store';

export interface DailyBriefing {
  text: string;
  timestamp: number;
}

export class AgendaStore {
  events: CalendarEventReadable[] = [];
  isLoading = false;
  hasPermission = false;
  dailyBriefing: DailyBriefing | null = null;
  isGeneratingBriefing = false;

  constructor() {
    makeAutoObservable(this);
  }

  async checkPermission() {
    try {
      const status = await RNCalendarEvents.checkPermissions();
      runInAction(() => {
        this.hasPermission = status === 'authorized';
      });
      return status;
    } catch (e) {
      console.warn('[AgendaStore] Failed to check permissions:', e);
      return 'undetermined';
    }
  }

  async requestPermission() {
    try {
      const status = await RNCalendarEvents.requestPermissions();
      runInAction(() => {
        this.hasPermission = status === 'authorized';
      });
      if (status === 'authorized') {
        this.fetchTodayEvents();
      }
      return status;
    } catch (e) {
      console.warn('[AgendaStore] Failed to request permissions:', e);
      return 'denied';
    }
  }

  async fetchTodayEvents() {
    runInAction(() => {
      this.isLoading = true;
    });

    try {
      const status = await this.checkPermission();
      if (status !== 'authorized') {
        runInAction(() => {
          this.isLoading = false;
          this.events = [];
        });
        return;
      }

      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0); // Start of today
      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999); // End of today

      const fetchedEvents = await RNCalendarEvents.fetchAllEvents(
        startDate.toISOString(),
        endDate.toISOString()
      );

      // Sort chronologically
      const sortedEvents = fetchedEvents.sort((a, b) => {
        const timeA = new Date(a.startDate).getTime();
        const timeB = new Date(b.startDate).getTime();
        return timeA - timeB;
      });

      runInAction(() => {
        this.events = sortedEvents;
        this.isLoading = false;
      });

      // Generate a new briefing if we have events and the last briefing is old
      this.generateBriefingIfNeeded();

    } catch (e) {
      console.warn('[AgendaStore] Failed to fetch events:', e);
      runInAction(() => {
        this.isLoading = false;
      });
    }
  }

  async generateBriefingIfNeeded() {
    if (this.events.length === 0) {
      runInAction(() => {
        this.dailyBriefing = null;
      });
      return;
    }

    const today = new Date().toDateString();
    const lastBriefingDate = this.dailyBriefing 
      ? new Date(this.dailyBriefing.timestamp).toDateString() 
      : null;

    if (lastBriefingDate === today) {
      return; // Already generated for today
    }

    if (!modelStore.engine) {
      console.warn('[AgendaStore] No active LLM engine for briefing.');
      return;
    }

    runInAction(() => {
      this.isGeneratingBriefing = true;
    });

    try {
      const eventsText = this.events.map(e => 
        `- ${e.title} at ${new Date(e.startDate).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`
      ).join('\n');

      const prompt = `System: You are JARVIS. Summarize the user's schedule for today into exactly ONE helpful sentence. Do not add conversational filler.
Schedule:
${eventsText}
Briefing:`;

      let responseText = '';
      await modelStore.engine.completion({
        prompt,
        temperature: 0.3,
        n_predict: 50,
      }, (chunk) => {
        responseText += chunk;
      });

      runInAction(() => {
        this.dailyBriefing = {
          text: responseText.trim(),
          timestamp: Date.now()
        };
        this.isGeneratingBriefing = false;
      });
    } catch (e) {
      console.error('[AgendaStore] Failed to generate briefing:', e);
      runInAction(() => {
        this.isGeneratingBriefing = false;
      });
    }
  }

  /**
   * Fetch events across a custom date/time range.
   */
  async getEventsForRange(startDateStr: string, endDateStr: string): Promise<CalendarEventReadable[]> {
    const status = await this.checkPermission();
    if (status !== 'authorized') {
      const requested = await this.requestPermission();
      if (requested !== 'authorized') {
        throw new Error('Device calendar permission was not granted.');
      }
    }

    const raw = await RNCalendarEvents.fetchAllEvents(startDateStr, endDateStr);
    return raw.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
  }

  /**
   * Create a new event on the device calendar.
   */
  async createEvent(params: {
    title: string;
    startDate: string;
    endDate?: string;
    location?: string;
    notes?: string;
  }): Promise<{id: string; title: string; startDate: string; endDate: string}> {
    const status = await this.checkPermission();
    if (status !== 'authorized') {
      const requested = await this.requestPermission();
      if (requested !== 'authorized') {
        throw new Error('Device calendar permission was not granted.');
      }
    }

    const start = new Date(params.startDate);
    const end = params.endDate
      ? new Date(params.endDate)
      : new Date(start.getTime() + 60 * 60 * 1000); // Default 1 hour duration

    const eventId = await RNCalendarEvents.saveEvent(params.title, {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      location: params.location || '',
      notes: params.notes || '',
    });

    // Automatically refresh today's list if event falls within today
    await this.fetchTodayEvents();

    return {
      id: eventId,
      title: params.title,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    };
  }

  /**
   * Remove an event from the device calendar by ID.
   */
  async deleteEvent(eventId: string): Promise<boolean> {
    const status = await this.checkPermission();
    if (status !== 'authorized') {
      throw new Error('Device calendar permission was not granted.');
    }

    const removed = await RNCalendarEvents.removeEvent(eventId);
    await this.fetchTodayEvents();
    return removed;
  }

  /**
   * Formats a list of events into a clean human-readable summary.
   */
  formatEventsText(eventsList: CalendarEventReadable[]): string {
    if (!eventsList || eventsList.length === 0) {
      return 'No calendar events found for the requested timeframe.';
    }

    return eventsList.map((e, idx) => {
      const start = new Date(e.startDate);
      const end = new Date(e.endDate);
      const datePart = start.toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'});
      const timePart = `${start.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})} - ${end.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`;
      const locPart = e.location ? ` [📍 ${e.location}]` : '';
      const notesPart = e.notes ? `\n   Note: ${e.notes}` : '';
      return `${idx + 1}. **${e.title}** (${datePart}, ${timePart})${locPart}${notesPart} (ID: \`${e.id}\`)`;
    }).join('\n');
  }
}

export const agendaStore = new AgendaStore();

