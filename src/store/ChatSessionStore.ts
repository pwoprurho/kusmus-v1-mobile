import {makeAutoObservable, runInAction} from 'mobx';
import {format, isToday, isYesterday} from 'date-fns';
import * as RNFS from '@dr.pogodin/react-native-fs';

import {MessageType} from '../utils/types';
import {CompletionParams} from '../utils/completionTypes';
import {chatSessionRepository} from '../repositories/ChatSessionRepository';
import {defaultCompletionParams} from '../utils/completionSettingsVersions';
import {palStore} from './PalStore';
import {modelStore} from './ModelStore';

const NEW_SESSION_TITLE = 'New Session';
const TITLE_LIMIT = 40;

// Minimum time between streaming UI updates to prevent excessive re-renders
// Set to 150ms to stay well above the 50ms threshold that triggers React warnings
const STREAMING_THROTTLE_MS = 150;

export interface SessionMetaData {
  id: string;
  title: string;
  date: string;
  messages: MessageType.Any[];
  completionSettings: CompletionParams;
  activePalId?: string;
  settingsSource: 'pal' | 'custom'; // Explicit choice: use pal settings or custom settings
  messagesLoaded?: boolean; // Track if messages are loaded for lazy loading
  suggestedPrompts?: string[];
  activeDocuments?: Array<{name: string; uri: string}>;
}

interface SessionGroup {
  [key: string]: SessionMetaData[];
}

// Default group names in English as fallback
const DEFAULT_GROUP_NAMES = {
  today: 'Today',
  yesterday: 'Yesterday',
  thisWeek: 'This week',
  lastWeek: 'Last week',
  twoWeeksAgo: '2 weeks ago',
  threeWeeksAgo: '3 weeks ago',
  fourWeeksAgo: '4 weeks ago',
  lastMonth: 'Last month',
  older: 'Older',
};

export const defaultCompletionSettings = {...defaultCompletionParams};
delete defaultCompletionSettings.prompt;
delete defaultCompletionSettings.stop;

class ChatSessionStore {
  sessions: SessionMetaData[] = [];
  activeSessionId: string | null = null;
  isEditMode: boolean = false;
  editingMessageId: string | null = null;
  isGenerating: boolean = false;
  newChatCompletionSettings: CompletionParams = defaultCompletionSettings;
  newChatPalId: string | undefined = undefined;
  newChatSettingsSource: 'pal' | 'custom' = 'pal';
  newChatActiveDocuments: Array<{name: string; uri: string}> = [];
  // Store localized date group names
  dateGroupNames: typeof DEFAULT_GROUP_NAMES = DEFAULT_GROUP_NAMES;
  // Migration status
  isMigrating: boolean = false;
  migrationComplete: boolean = false;
  // Draft autosave: ephemeral map of sessionId → unsent input text
  sessionDrafts: Map<string, string> = new Map();
  // Selection mode state
  isSelectionMode: boolean = false;
  selectedSessionIds: Set<string> = new Set();
  
  // RAG Settings
  newChatRagChunkSize: number = 500;
  newChatRagOverlap: number = 100;

  constructor() {
    makeAutoObservable(this);
    this.initialize();
  }

  async initialize() {
    try {
      // First check if migration is needed without setting isMigrating flag
      // This is a quick check that just looks for the flag file
      const migrationNeeded = await this.isMigrationNeeded();

      if (migrationNeeded) {
        // Only set isMigrating to true if migration is actually needed
        runInAction(() => {
          this.isMigrating = true;
        });

        // Perform the actual migration
        await chatSessionRepository.checkAndMigrateFromJSON();

        runInAction(() => {
          this.isMigrating = false;
          this.migrationComplete = true;
        });
      } else {
        // Migration not needed, just mark as complete
        runInAction(() => {
          this.migrationComplete = true;
        });
      }

      // Load data from database (whether migration happened or not)
      await this.loadSessionList();
      await this.loadGlobalSettings();
    } catch (error) {
      console.error('Failed to initialize ChatSessionStore:', error);
      runInAction(() => {
        this.isMigrating = false;
        this.migrationComplete = false;
      });
    }
  }

  // Helper method to check if migration is needed without setting isMigrating flag
  private async isMigrationNeeded(): Promise<boolean> {
    try {
      // Check if migration flag file exists
      const migrationFlagPath = `${RNFS.DocumentDirectoryPath}/db-migration-complete.flag`;
      const migrationComplete = await RNFS.exists(migrationFlagPath);

      return !migrationComplete;
    } catch (error) {
      console.error('Error checking migration status:', error);
      return false; // Assume no migration needed if we can't check
    }
  }

  // Method to set localized date group names from React components
  setDateGroupNames(l10nDateGroups: typeof DEFAULT_GROUP_NAMES) {
    this.dateGroupNames = l10nDateGroups;
  }

  get shouldShowHeaderDivider(): boolean {
    return (
      !this.activeSessionId ||
      (this.currentSessionMessages.length === 0 &&
        !this.isGenerating &&
        !this.isEditMode)
    );
  }

  setIsGenerating(value: boolean) {
    this.isGenerating = value;
  }

  async loadSessionList(): Promise<void> {
    try {
      const sessions = await chatSessionRepository.getAllSessions();

      // Convert to SessionMetaData format
      const sessionMetadata: SessionMetaData[] = [];

      for (const session of sessions) {
        // Use metadata-only method instead of full getSessionById
        const sessionData =
          await chatSessionRepository.getSessionMetadataWithSettings(
            session.id,
          );
        if (!sessionData) {
          continue;
        }

        // DON'T load messages - leave array empty
        const messages: MessageType.Any[] = [];

        // Handle case where completionSettings might be null
        let completionSettings = defaultCompletionSettings;
        if (sessionData.completionSettings) {
          completionSettings = sessionData.completionSettings.getSettings();
        } else {
          console.warn(
            `No completion settings found for session ${session.id}, using defaults`,
          );
        }

        sessionMetadata.push({
          id: session.id,
          title: session.title,
          date: session.date,
          messages,
          completionSettings,
          activePalId: session.activePalId,
          settingsSource: (session.settingsSource as 'pal' | 'custom') || 'pal',
          messagesLoaded: false, // Mark as not loaded for lazy loading
        });
      }

      runInAction(() => {
        this.sessions = sessionMetadata;
      });
    } catch (error) {
      console.error('Failed to load session list:', error);
    }
  }

  async loadGlobalSettings(): Promise<void> {
    try {
      const settings =
        await chatSessionRepository.getGlobalCompletionSettings();

      runInAction(() => {
        this.newChatCompletionSettings = settings;
      });
    } catch (error) {
      console.error('Failed to load global settings:', error);
    }
  }

  async deleteSession(id: string): Promise<void> {
    try {
      await chatSessionRepository.deleteSession(id);

      if (id === this.activeSessionId) {
        this.resetActiveSession();
      }

      runInAction(() => {
        this.sessions = this.sessions.filter(session => session.id !== id);
        this.sessionDrafts.delete(id);
      });
    } catch (error) {
      console.error('Failed to delete session:', error);
    }
  }

  async duplicateSession(id: string) {
    const session = this.sessions.find(s => s.id === id);
    if (session) {
      await this.createNewSession(
        `${session.title} - Copy`,
        session.messages,
        session.completionSettings,
      );
    }
  }

  resetActiveSession() {
    runInAction(() => {
      this.newChatPalId = this.activePalId;
      this.newChatSettingsSource = 'pal'; // Reset to default for new chat
      // Do not copy completion settings from session to global settings
      // Instead, preserve global settings as they are
      this.exitEditMode();
      this.activeSessionId = null;
    });
  }

  // Helper method to load messages for a session
  private async loadSessionMessages(sessionId: string): Promise<void> {
    try {
      const sessionData = await chatSessionRepository.getSessionById(sessionId);
      if (!sessionData) {
        console.warn(`Session ${sessionId} not found when loading messages`);
        return;
      }

      const session = this.sessions.find(s => s.id === sessionId);
      if (!session) {
        return;
      }

      const messages = sessionData.messages.map(msg => msg.toMessageObject());

      runInAction(() => {
        session.messages = messages;
        session.messagesLoaded = true;
      });
    } catch (error) {
      console.error(`Failed to load messages for session ${sessionId}:`, error);
    }
  }

  async setActiveSession(sessionId: string): Promise<void> {
    const session = this.sessions.find(s => s.id === sessionId);

    // Lazy-load messages if not already loaded
    if (session && !session.messagesLoaded) {
      await this.loadSessionMessages(sessionId);
    }

    runInAction(() => {
      this.exitEditMode();
      this.activeSessionId = sessionId;
      // Don't modify global settings when changing sessions
      this.newChatPalId = undefined;
      this.newChatSettingsSource = 'pal'; // Reset for consistency
    });

    this.generateSuggestedPrompts(sessionId).catch(err => {
      console.warn('[ChatSessionStore] generateSuggestedPrompts error:', err);
    });
  }

  // Update session title by session ID
  async updateSessionTitleBySessionId(
    sessionId: string,
    newTitle: string,
  ): Promise<void> {
    try {
      await chatSessionRepository.updateSessionTitle(sessionId, newTitle);

      const session = this.sessions.find(s => s.id === sessionId);
      if (session) {
        runInAction(() => {
          session.title = newTitle;
        });
      }
    } catch (error) {
      console.error('Failed to update session title:', error);
    }
  }

  async updateSessionTitle(session: SessionMetaData) {
    if (session.messages.length > 0) {
      const message = session.messages[session.messages.length - 1];
      if (session.title === NEW_SESSION_TITLE && message.type === 'text') {
        runInAction(() => {
          session.title =
            message.text.length > TITLE_LIMIT
              ? `${message.text.substring(0, TITLE_LIMIT)}...`
              : message.text;
        });

        // Update in database - await the async call
        await chatSessionRepository.updateSessionTitle(
          session.id,
          session.title,
        );
      }
    }
  }

  async addMessageToCurrentSession(message: MessageType.Any): Promise<void> {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session) {
        // Add to database
        const newMessage = await chatSessionRepository.addMessageToSession(
          this.activeSessionId,
          message,
        );
        message.id = newMessage.id;

        // Update local state
        await this.updateSessionTitle(session);
        runInAction(() => {
          session.messages.unshift(message);
        });
      }
    } else {
      // Resolve settings using the selected settings source so the
      // session snapshot matches what the model actually receives
      const palIdForSettings =
        this.newChatSettingsSource === 'pal' ? this.newChatPalId : undefined;
      const settings = await this.resolveCompletionSettings(
        undefined,
        palIdForSettings,
      );
      await this.createNewSession(NEW_SESSION_TITLE, [message], settings);
    }
  }

  get currentSessionMessages(): MessageType.Any[] {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session) {
        if (this.isEditMode && this.editingMessageId) {
          const messageIndex = session.messages.findIndex(
            msg => msg.id === this.editingMessageId,
          );
          if (messageIndex >= 0) {
            return session.messages.slice(messageIndex + 1);
          }
        }
        return session.messages;
      }
    }
    return [];
  }

  async setNewChatCompletionSettings(settings: CompletionParams) {
    this.newChatCompletionSettings = settings;
    await chatSessionRepository.saveGlobalCompletionSettings(settings);
  }

  async resetNewChatCompletionSettings() {
    this.newChatCompletionSettings = {...defaultCompletionSettings};
    await chatSessionRepository.saveGlobalCompletionSettings(
      this.newChatCompletionSettings,
    );
  }

  async createNewSession(
    title: string,
    initialMessages: MessageType.Any[] = [],
    completionSettings: CompletionParams = defaultCompletionSettings,
  ): Promise<void> {
    try {
      // Create in database
      const newSession = await chatSessionRepository.createSession(
        title,
        initialMessages,
        completionSettings,
        this.newChatPalId,
        this.newChatSettingsSource,
      );

      // Get the full session data
      const sessionData = await chatSessionRepository.getSessionById(
        newSession.id,
      );
      if (!sessionData) {
        return;
      }

      const messages = sessionData.messages.map(msg => msg.toMessageObject());

      // Handle case where completionSettings might be null
      let settings = completionSettings; // Use the settings passed to createNewSession as fallback
      if (sessionData.completionSettings) {
        settings = sessionData.completionSettings.getSettings();
      } else {
        console.warn(
          `No completion settings found for new session ${newSession.id}, using provided settings`,
        );
      }

      // Create metadata object
      const metaData: SessionMetaData = {
        id: newSession.id,
        title,
        date: newSession.date,
        messages,
        completionSettings: settings,
        settingsSource: this.newChatSettingsSource, // Use the stored settings source choice
        messagesLoaded: true, // Mark as loaded since we have the messages
      };

      if (this.newChatPalId) {
        metaData.activePalId = this.newChatPalId;
        this.newChatPalId = undefined;
      }

      await this.updateSessionTitle(metaData);

      runInAction(() => {
        this.sessions.push(metaData);
        this.activeSessionId = newSession.id;
      });

      this.generateSuggestedPrompts(newSession.id).catch(err => {
        console.warn('[ChatSessionStore] generateSuggestedPrompts error:', err);
      });
    } catch (error) {
      console.error('Failed to create new session:', error);
    }
  }

  private streamingThrottleTimer: NodeJS.Timeout | null = null;
  private pendingStreamingUpdate: {
    id: string;
    sessionId: string;
    update: Partial<MessageType.Text>;
  } | null = null;
  private lastStreamingUpdateTime: number = 0;

  // Update message during streaming - no database write, triggers reactivity
  // Throttled to avoid excessive re-renders
  updateMessageStreaming(
    id: string,
    sessionId: string,
    update: Partial<MessageType.Text>,
  ): void {
    // Store the latest update
    this.pendingStreamingUpdate = {id, sessionId, update};

    // If timer is already running, the update will be applied when it fires
    if (this.streamingThrottleTimer) {
      return;
    }

    const now = Date.now();
    const timeSinceLastUpdate = now - this.lastStreamingUpdateTime;

    // If enough time has passed, apply immediately
    if (timeSinceLastUpdate >= STREAMING_THROTTLE_MS) {
      this.applyStreamingUpdate();
      this.lastStreamingUpdateTime = Date.now();
      return;
    }

    // Otherwise, schedule for later (wait for the remaining time)
    const remainingTime = STREAMING_THROTTLE_MS - timeSinceLastUpdate;
    this.streamingThrottleTimer = setTimeout(() => {
      this.streamingThrottleTimer = null;
      if (this.pendingStreamingUpdate) {
        this.applyStreamingUpdate();
        this.lastStreamingUpdateTime = Date.now();
      }
    }, remainingTime);
  }

  private applyStreamingUpdate(): void {
    if (!this.pendingStreamingUpdate) {
      return;
    }

    const {id, sessionId, update} = this.pendingStreamingUpdate;
    this.pendingStreamingUpdate = null;

    const targetSessionId = sessionId || this.activeSessionId;
    if (!targetSessionId) {
      return;
    }

    const session = this.sessions.find(s => s.id === targetSessionId);
    if (!session) {
      return;
    }

    const message = session.messages.find(msg => msg.id === id);
    if (!message || message.type !== 'text') {
      return;
    }

    // Update the message properties directly - MobX will track changes
    runInAction(() => {
      if (update.text !== undefined) {
        (message as MessageType.Text).text = update.text;
      }
      if (update.metadata !== undefined) {
        (message as MessageType.Text).metadata = {
          ...(message as MessageType.Text).metadata,
          ...update.metadata,
        };
      }
    });

    // Also persist to database for crash resilience
    // KUSMUS V1.0: CRITICAL FIX: We MUST NOT write to WatermelonDB during streaming. 
    // On low-end Android eMMC devices, sqlite fsync transactions are extremely slow.
    // Writing every 150ms creates a massive queue (59+ writers queued) that stalls 
    // the entire app and degrades generation speed. The final text is saved to DB 
    // when generation completes anyway.
    //
    // Removed: chatSessionRepository.updateMessage(id, update)
  }

  async updateMessage(
    id: string,
    sessionId: string,
    update: Partial<MessageType.Text>,
  ): Promise<void> {
    try {
      // Update in database
      await chatSessionRepository.updateMessage(id, update);

      // Determine which session to update
      const targetSessionId = sessionId || this.activeSessionId;
      if (targetSessionId) {
        const session = this.sessions.find(s => s.id === targetSessionId);
        if (session) {
          const index = session.messages.findIndex(msg => msg.id === id);
          if (index >= 0 && session.messages[index].type === 'text') {
            // Update local state - only update the specific message
            runInAction(() => {
              const existingMessage = session.messages[
                index
              ] as MessageType.Text;
              const mergedUpdate = {...update};

              // Merge metadata instead of replacing, to preserve existing fields
              // (e.g., partialCompletionResult from streaming)
              if (update.metadata !== undefined && existingMessage.metadata) {
                mergedUpdate.metadata = {
                  ...existingMessage.metadata,
                  ...update.metadata,
                };
              }

              if (update.imageUris !== undefined) {
                mergedUpdate.metadata = {
                  ...(mergedUpdate.metadata || existingMessage.metadata || {}),
                  imageUris: update.imageUris,
                };
              }

              session.messages[index] = {
                ...existingMessage,
                ...mergedUpdate,
              } as MessageType.Text;
              
              // Force shallow copy of array to trigger React FlatList re-renders
              session.messages = [...session.messages];
            });
          }
        }
      }
    } catch (error) {
      console.error('Failed to update message:', error);
    }
  }

  async updateSessionCompletionSettings(settings: CompletionParams) {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session) {
        try {
          // Update in database
          await chatSessionRepository.updateSessionCompletionSettings(
            this.activeSessionId,
            settings,
          );
          await chatSessionRepository.setSessionSettingsSource(
            this.activeSessionId,
            'custom',
          );

          // Update local state directly - no need to reload from database
          runInAction(() => {
            session.completionSettings = settings;
            session.settingsSource = 'custom'; // Mark as using custom settings
          });
        } catch (error) {
          console.error('Failed to update session completion settings:', error);
        }
      }
    }
  }

  async updateSessionSettingsSource(source: 'pal' | 'custom') {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session) {
        await chatSessionRepository.setSessionSettingsSource(
          this.activeSessionId,
          source,
        );
        runInAction(() => {
          session.settingsSource = source;
        });
      }
    }
  }

  setNewChatRagChunkSize(size: number) {
    runInAction(() => {
      this.newChatRagChunkSize = size;
    });
  }

  setNewChatRagOverlap(overlap: number) {
    runInAction(() => {
      this.newChatRagOverlap = overlap;
    });
  }

  setNewChatSettingsSource(source: 'pal' | 'custom') {
    runInAction(() => {
      this.newChatSettingsSource = source;
    });
  }

  // Called when the active pal changes in a session
  async updateSessionActivePal(palId: string) {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session) {
        runInAction(() => {
          session.activePalId = palId;
          session.settingsSource = 'pal'; // Switch to pal settings when changing pal
        });
      }
    }
  }

  // Apply current session settings to global settings
  async applySessionSettingsToGlobal() {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session) {
        await this.setNewChatCompletionSettings({
          ...session.completionSettings,
        });
      }
    }
  }

  // Reset current session settings to match global settings
  async resetSessionSettingsToGlobal() {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session) {
        await this.updateSessionCompletionSettings({
          ...this.newChatCompletionSettings,
        });
      }
    }
  }

  get groupedSessions(): SessionGroup {
    const groups: SessionGroup = this.sessions.reduce(
      (acc: SessionGroup, session) => {
        const date = new Date(session.date);
        let dateKey: string = format(date, 'MMMM dd, yyyy');
        const today = new Date();
        const daysAgo = Math.ceil(
          (today.getTime() - date.getTime()) / (1000 * 3600 * 24),
        );

        if (isToday(date)) {
          dateKey = this.dateGroupNames.today;
        } else if (isYesterday(date)) {
          dateKey = this.dateGroupNames.yesterday;
        } else if (daysAgo <= 6) {
          dateKey = this.dateGroupNames.thisWeek;
        } else if (daysAgo <= 13) {
          dateKey = this.dateGroupNames.lastWeek;
        } else if (daysAgo <= 20) {
          dateKey = this.dateGroupNames.twoWeeksAgo;
        } else if (daysAgo <= 27) {
          dateKey = this.dateGroupNames.threeWeeksAgo;
        } else if (daysAgo <= 34) {
          dateKey = this.dateGroupNames.fourWeeksAgo;
        } else if (daysAgo <= 60) {
          dateKey = this.dateGroupNames.lastMonth;
        } else {
          dateKey = this.dateGroupNames.older;
        }

        if (!acc[dateKey]) {
          acc[dateKey] = [];
        }
        acc[dateKey].push(session);
        return acc;
      },
      {},
    );

    // Define the order of keys using the localized group names
    const orderedKeys = [
      this.dateGroupNames.today,
      this.dateGroupNames.yesterday,
      this.dateGroupNames.thisWeek,
      this.dateGroupNames.lastWeek,
      this.dateGroupNames.twoWeeksAgo,
      this.dateGroupNames.threeWeeksAgo,
      this.dateGroupNames.fourWeeksAgo,
      this.dateGroupNames.lastMonth,
      this.dateGroupNames.older,
    ];

    // Create a new object with keys in the desired order
    const orderedGroups: SessionGroup = {};
    orderedKeys.forEach(key => {
      if (groups[key]) {
        orderedGroups[key] = groups[key].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
        );
      }
    });

    // Add any remaining keys that weren't in our predefined list
    Object.keys(groups).forEach(key => {
      if (!orderedGroups[key]) {
        orderedGroups[key] = groups[key].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
        );
      }
    });

    return orderedGroups;
  }

  /**
   * Enters edit mode for a specific message
   */
  enterEditMode(messageId: string): void {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session) {
        const messageIndex = session.messages.findIndex(
          msg => msg.id === messageId,
        );
        if (messageIndex >= 0) {
          runInAction(() => {
            this.isEditMode = true;
            this.editingMessageId = messageId;
          });
        }
      }
    }
  }

  /**
   * Exits edit mode without making changes
   */
  exitEditMode(): void {
    runInAction(() => {
      this.isEditMode = false;
      this.editingMessageId = null;
    });
  }

  /**
   * Commits the edit by actually removing messages after the edited message
   */
  async commitEdit(): Promise<void> {
    if (this.editingMessageId) {
      // Remove messages after the edited message including the edited message as well.
      await this.removeMessagesFromId(this.editingMessageId, true);
      runInAction(() => {
        this.isEditMode = false;
        this.editingMessageId = null;
      });
    }
  }

  /**
   * Removes messages from the current active session starting from a specific message ID.
   * If includeMessage is true, the message with the given ID is also removed.
   *
   * @param messageId - The ID of the message to start removal from.
   * @param includeMessage - Whether to include the message with the given ID in the removal.
   */
  async removeMessagesFromId(
    messageId: string,
    includeMessage: boolean = true,
  ): Promise<void> {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session) {
        const messageIndex = session.messages.findIndex(
          msg => msg.id === messageId,
        );
        if (messageIndex >= 0) {
          // Get messages to remove
          const endIndex = includeMessage ? messageIndex + 1 : messageIndex;
          // Slice from the start to the end index, since messages are in reverse order, ie 0 is the latest.
          const messagesToRemove = session.messages.slice(0, endIndex);

          // Remove from database
          for (const msg of messagesToRemove) {
            await chatSessionRepository.deleteMessage(msg.id);
          }

          const updatedSession = await chatSessionRepository.getSessionById(
            this.activeSessionId,
          );

          // Update local state
          runInAction(() => {
            session.messages =
              updatedSession?.messages?.map(msg => msg.toMessageObject()) || [];
          });
        }
      }
    }
  }

  get activePalId(): string | undefined {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      return session?.activePalId;
    }
    return this.newChatPalId;
  }

  // Selection mode computed properties
  get selectedCount(): number {
    return this.selectedSessionIds.size;
  }

  get allSelected(): boolean {
    return (
      this.sessions.length > 0 &&
      this.selectedSessionIds.size === this.sessions.length
    );
  }

  // Selection mode actions
  enterSelectionMode(sessionId?: string) {
    runInAction(() => {
      this.isSelectionMode = true;
      this.selectedSessionIds.clear();
      if (sessionId) {
        this.selectedSessionIds.add(sessionId);
      }
    });
  }

  exitSelectionMode() {
    runInAction(() => {
      this.isSelectionMode = false;
      this.selectedSessionIds.clear();
    });
  }

  toggleSessionSelection(sessionId: string) {
    runInAction(() => {
      if (this.selectedSessionIds.has(sessionId)) {
        this.selectedSessionIds.delete(sessionId);
      } else {
        this.selectedSessionIds.add(sessionId);
      }
    });
  }

  selectAllSessions() {
    runInAction(() => {
      this.sessions.forEach(session => {
        this.selectedSessionIds.add(session.id);
      });
    });
  }

  deselectAllSessions() {
    runInAction(() => {
      this.selectedSessionIds.clear();
    });
  }

  async bulkDeleteSessions(): Promise<void> {
    try {
      const idsToDelete = Array.from(this.selectedSessionIds);

      // Delete from database
      await chatSessionRepository.deleteSessions(idsToDelete);

      // Check if active session was deleted
      const wasActiveSessionDeleted =
        this.activeSessionId && idsToDelete.includes(this.activeSessionId);

      if (wasActiveSessionDeleted) {
        this.resetActiveSession();
      }

      // Update local state and exit selection mode
      runInAction(() => {
        idsToDelete.forEach(deletedId => this.sessionDrafts.delete(deletedId));
        this.sessions = this.sessions.filter(
          session => !idsToDelete.includes(session.id),
        );
        this.exitSelectionMode();
      });
    } catch (error) {
      console.error('Failed to bulk delete sessions:', error);
      throw error;
    }
  }

  async bulkExportSessions(): Promise<void> {
    try {
      const idsToExport = Array.from(this.selectedSessionIds);
      await chatSessionRepository.exportSessions(idsToExport);

      runInAction(() => {
        this.exitSelectionMode();
      });
    } catch (error) {
      console.error('Failed to bulk export sessions:', error);
      throw error;
    }
  }

  // Draft autosave methods (ephemeral, not persisted to DB)
  saveDraft(sessionId: string, text: string) {
    if (text.trim()) {
      this.sessionDrafts.set(sessionId, text);
    } else {
      this.sessionDrafts.delete(sessionId);
    }
  }

  getDraft(sessionId: string): string {
    return this.sessionDrafts.get(sessionId) || '';
  }

  async clearDraft(sessionId: string) {
    if (this.sessionDrafts.has(sessionId)) {
      this.sessionDrafts.delete(sessionId);
    }
  }

  // Active documents management (ephemeral, not persisted to DB)
  // Allows documents to stay visible and readable across all chat turns within a session.
  addActiveDocumentToCurrentSession(doc: {name: string; uri: string}) {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session) {
        runInAction(() => {
          if (!session.activeDocuments) {
            session.activeDocuments = [];
          }
          // Avoid duplicates
          if (!session.activeDocuments.some(d => d.uri === doc.uri)) {
            session.activeDocuments.push(doc);
          }
        });
      }
    } else {
      // Pre-session: store on newChat so it transfers when the session is created
      runInAction(() => {
        if (!this.newChatActiveDocuments.some(d => d.uri === doc.uri)) {
          this.newChatActiveDocuments.push(doc);
        }
      });
    }
  }

  removeActiveDocumentFromCurrentSession(docName: string) {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session && session.activeDocuments) {
        runInAction(() => {
          session.activeDocuments = session.activeDocuments!.filter(
            d => d.name !== docName,
          );
        });
      }
    } else {
      runInAction(() => {
        this.newChatActiveDocuments = this.newChatActiveDocuments.filter(
          d => d.name !== docName,
        );
      });
    }
  }

  getActiveDocumentsForCurrentSession(): Array<{name: string; uri: string}> {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      return session?.activeDocuments || [];
    }
    return this.newChatActiveDocuments;
  }

  async sendLiveVisionFrame(imageUri: string) {
    if (!this.activeSessionId) return;
    const systemMsg = {
      id: require('uuid').v4(),
      author: {id: 'system', name: 'AgentKus Vision System'},
      text: '[Live Vision Frame Captured]',
      type: 'image' as const,
      uri: imageUri,
      name: 'vision_frame.jpg',
      size: 0,
      createdAt: Date.now(),
    };
    await this.addMessageToCurrentSession(systemMsg as any);
  }

  async setActivePal(palId: string | undefined): Promise<void> {
    if (this.activeSessionId) {
      const session = this.sessions.find(s => s.id === this.activeSessionId);
      if (session) {
        // Update in database
        await chatSessionRepository.setSessionActivePal(
          this.activeSessionId,
          palId,
        );

        // Update local state and trigger MobX re-render
        runInAction(() => {
          session.activePalId = palId;
          this.sessions = [...this.sessions];
        });
      }
    } else {
      runInAction(() => {
        this.newChatPalId = palId;
      });
    }
  }

  /**
   * Resolves completion settings according to the precedence hierarchy:
   * System Defaults → Global User Settings → Pal-Specific Settings → Session-Specific Settings (only if explicitly modified)
   */
  async resolveCompletionSettings(
    sessionId?: string,
    palId?: string,
  ): Promise<CompletionParams> {
    // Start with system defaults
    let resolvedSettings: CompletionParams = {...defaultCompletionSettings};

    // Apply global user settings
    resolvedSettings = {
      ...resolvedSettings,
      ...this.newChatCompletionSettings,
    };

    // Apply pal-specific settings if available
    if (palId) {
      // Use in-memory pal store as the source of truth (avoids cache invalidation issues)
      const pal = palStore.pals.find(p => p.id === palId);
      const palSettings = pal?.completionSettings;

      if (palSettings) {
        resolvedSettings = {
          ...resolvedSettings,
          ...palSettings,
        };
      }
    }

    // Apply session-specific settings based on explicit user choice
    if (sessionId) {
      const session = this.sessions.find(s => s.id === sessionId);

      if (session?.settingsSource === 'custom') {
        // User explicitly chose custom settings - use session settings
        resolvedSettings = session.completionSettings;
      }
    }

    return resolvedSettings;
  }

  /**
   * Gets the effective completion settings for the current context
   */
  async getCurrentCompletionSettings(): Promise<CompletionParams> {
    const activePalId = this.activeSessionId
      ? this.sessions.find(s => s.id === this.activeSessionId)?.activePalId
      : this.newChatPalId;

    return this.resolveCompletionSettings(
      this.activeSessionId || undefined,
      activePalId,
    );
  }

  async generateSuggestedPrompts(sessionId: string): Promise<void> {
    if (!sessionId) return;
    const session = this.sessions.find(s => s.id === sessionId);
    if (!session) return;

    // Identify active role/specialist context
    const activePalId = session.activePalId;
    let role = 'general';

    try {
      const {brainHubStore} = require('../kusmus/store/BrainHubStore');
      const activeModel = brainHubStore.activeEliteModel;
      if (activeModel) {
        role = activeModel.kusmusMeta.kusmusRole;
      } else if (activePalId) {
        const palIdLower = activePalId.toLowerCase();
        if (palIdLower.includes('python') || palIdLower.includes('developer') || palIdLower.includes('code')) {
          role = 'analyst';
        } else if (palIdLower.includes('math') || palIdLower.includes('tutor') || palIdLower.includes('teacher')) {
          role = 'tutor';
        } else if (palIdLower.includes('strategy') || palIdLower.includes('planning')) {
          role = 'strategist';
        } else if (palIdLower.includes('speed') || palIdLower.includes('dispatch')) {
          role = 'speedster';
        }
      }
    } catch (e) {
      console.warn('[ChatSessionStore] Error checking active model metadata:', e);
    }

    // Default suggestions based on Pal specialist role (fully local/offline)
    let prompts: string[] = [];
    switch (role) {
      case 'executive':
      case 'dispatcher':
        prompts = [
          "Organize my task list for today",
          "What tools do we have available?",
          "Check system status and configuration"
        ];
        break;
      case 'speedster':
        prompts = [
          "Quickly route my request to the technical expert",
          "What is the system latency?",
          "Run a diagnostic check"
        ];
        break;
      case 'strategist':
        prompts = [
          "Compare On-Device vs. Remote inference",
          "Create a deployment plan for Kusmus",
          "Analyze python project dependencies"
        ];
        break;
      case 'tutor':
        prompts = [
          "Explain JSI bindings in React Native",
          "Teach me how to run a background daemon",
          "Solve this math equation: f(x) = x^2 - 4"
        ];
        break;
      case 'analyst':
        prompts = [
          "Analyze the CSV data model",
          "Write a python script to test my database",
          "Plot training loss using matplotlib"
        ];
        break;
      case 'vision':
        prompts = [
          "Scan this image for text",
          "Describe the layout in this screenshot",
          "Is this device connected properly?"
        ];
        break;
      default:
        prompts = [
          "Suggest a local Python test script",
          "Check system database settings",
          "Write a hello-world python script"
        ];
        break;
    }

    const engine = modelStore.engine;
    if (engine && !modelStore.inferencing && session.messages.length > 0) {
      try {
        const lastMessages = session.messages.slice(0, 4).reverse();
        const chatMessages = lastMessages.map(msg => ({
          role: msg.author.id === 'assistant' ? 'assistant' as const : 'user' as const,
          content: msg.type === 'text' ? msg.text : '',
        })).filter(m => m.content);

        if (chatMessages.length > 0) {
          const prompt = "Based on the conversation history above, suggest 3 short, direct, and conversational prompts or commands the user can issue to the AI next (e.g. \"Write a python script to run this\", \"Explain the third step\", \"Plot these points\"). Do NOT phrase these as questions from the AI to the user; they must be actionable prompts for the user to give the AI. Format your response exactly as a raw JSON array of strings, for example: [\"Plot this list\", \"Can you run that python script?\", \"Explain this detail.\"]. Output ONLY the JSON array and nothing else.";

          const completionParams = {
            messages: [
              ...chatMessages,
              { role: 'user' as const, content: prompt }
            ],
            temperature: 0.7,
            max_tokens: 150,
          };

          const result = await engine.completion(completionParams);
          const cleaned = result.text.trim();
          const match = cleaned.match(/\[\s*".*?"\s*(?:,\s*".*?"\s*)*\]/s);
          if (match) {
            const parsed = JSON.parse(match[0]);
            if (Array.isArray(parsed) && parsed.length > 0) {
              prompts = parsed.slice(0, 3);
            }
          } else {
            const lines = cleaned.split('\n')
              .map(l => l.replace(/^\d+[\.\s\-]+/, '').replace(/^["'-]/, '').replace(/["'-]$/, '').trim())
              .filter(l => l.length > 5 && l.length < 80);
            if (lines.length > 0) {
              prompts = lines.slice(0, 3);
            }
          }
        }
      } catch (err) {
        console.warn('[ChatSessionStore] failed to generate dynamic prompts, using fallback:', err);
      }
    }

    runInAction(() => {
      session.suggestedPrompts = prompts;
    });
  }
}

export const chatSessionStore = new ChatSessionStore();
