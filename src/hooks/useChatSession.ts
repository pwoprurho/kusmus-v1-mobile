import React, {useRef} from 'react';

import {toJS, runInAction} from 'mobx';

import {chatSessionRepository} from '../repositories/ChatSessionRepository';
import {personaStore} from '../kusmus/store/PersonaStore';
import {skillRunner} from '../kusmus/services/SkillRunner';
import {getToolIdsForPersona} from '../kusmus/skills/registry';

import {randId} from '../utils';
import {L10nContext} from '../utils';
import {
  chatSessionStore,
  modelStore,
  palStore,
  ttsStore,
  uiStore,
} from '../store';

import {MessageType, User} from '../utils/types';
import {createMultimodalWarning} from '../utils/errors';
import {resolveSystemMessages} from '../utils/systemPromptResolver';
import {convertToChatMessages, removeThinkingParts} from '../utils/chat';
import {activateKeepAwake, deactivateKeepAwake} from '../utils/keepAwake';
import {getDynamicContext} from '../utils/contextInjector';
import {
  toApiCompletionParams,
  CompletionParams,
} from '../utils/completionTypes';

// Helper function to prepare completion parameters using OpenAI-compatible messages API
const prepareCompletion = async ({
  imageUris,
  message,
  systemMessages,
  contextId,
  assistant,
  conversationIdRef,
  isMultimodalEnabled,
  l10n,
  currentMessages,
  isCodePersona,
}: {
  imageUris: string[];
  message: MessageType.PartialText;
  systemMessages: Array<{role: 'system'; content: string}>;
  contextId: string;
  assistant: User;
  conversationIdRef: string;
  isMultimodalEnabled: boolean;
  l10n: any;
  currentMessages: MessageType.Any[];
  isCodePersona?: boolean;
}) => {
  const sessionCompletionSettings =
    await chatSessionStore.getCurrentCompletionSettings();
  const stopWords = toJS(modelStore.activeModel?.stopWords);

  // Check if we have images and if multimodal is enabled
  const hasImages = imageUris && imageUris.length > 0;

  // Create user message content - use array format only for multimodal, string for text-only
  let userMessageContent: any;

  // 1. Generate the dynamic context (Time, Date, Location)
  const dynamicContext = await getDynamicContext({
    includeLocation: uiStore.enableLocationContext,
  });

  // 2. Prepend the dynamic context to the message text
  const contextualizedText = `${dynamicContext}\n\n${message.text}`;

  if (hasImages && isMultimodalEnabled) {
    // Multimodal: use array format with text and images
    userMessageContent = [
      {
        type: 'text',
        text: contextualizedText,
      },
      ...imageUris.map(path => ({
        type: 'image_url',
        image_url: {url: path}, // llama.rn handles file:// prefix removal
      })),
    ];
  } else {
    // Text-only: use simple string format
    userMessageContent = contextualizedText;

    // Show warning if user tried to send images but multimodal is not enabled
    if (hasImages && !isMultimodalEnabled) {
      uiStore.setChatWarning(
        createMultimodalWarning(l10n.chat.multimodalNotEnabled),
      );
    }
  }

  // Convert chat session messages to llama.rn format
  // Exclude the latest user message (index 0) which is already saved in currentMessages,
  // preventing it from being duplicated when we append userMessageContent below.
  const historyMessages = currentMessages.slice(1);
  let chatMessages = convertToChatMessages(
    historyMessages.filter(msg => msg.type !== 'image'),
    isMultimodalEnabled,
  );

  // Prune old chat history if it exceeds context limits to prevent truncation/crashes
  const maxHistoryMessages = 16; // Keep system prompts + last 16 messages (8 clean turns)
  if (chatMessages.length > maxHistoryMessages) {
    console.log(`[useChatSession] Pruning chat history context: keeping last ${maxHistoryMessages} messages.`);
    chatMessages = chatMessages.slice(-maxHistoryMessages);
  }

  // Ensure pruned history always starts cleanly with a 'user' turn for model alignment
  while (chatMessages.length > 0 && chatMessages[0].role !== 'user') {
    chatMessages.shift();
  }

  // Smart Context Compaction: Truncate past messages (except the latest) so context never overflows n_ctx
  chatMessages = chatMessages.map((msg, idx) => {
    // Leave the last user message untouched
    if (idx === chatMessages.length - 1) return msg;

    if (typeof msg.content === 'string' && msg.content.length > 2000) {
      return {
        ...msg,
        content: msg.content.slice(0, 1000) + '\n...[prior context summarized to save memory]',
      };
    }
    return msg;
  });

  // Aggressively drop oldest messages if the remaining context still exceeds estimated n_ctx
  const maxContextTokens = modelStore.contextInitParams?.n_ctx || 2048;
  const maxAllowedChars = Math.max(1000, Math.floor(maxContextTokens * 2.5)); // rough estimate: 2.5 chars per token
  
  let currentTotalChars = 0;
  chatMessages = chatMessages.reverse().filter((msg, idx) => {
    const msgLen = typeof msg.content === 'string' ? msg.content.length : 100;
    // Always keep the very last message in the history
    if (idx === 0) {
        currentTotalChars += msgLen;
        return true;
    }
    if (currentTotalChars + msgLen > maxAllowedChars) {
      return false; // drop older messages
    }
    currentTotalChars += msgLen;
    return true;
  }).reverse();

  // Re-ensure it starts with a user role after aggressive prune
  while (chatMessages.length > 0 && chatMessages[0].role !== 'user') {
    chatMessages.shift();
  }

  // Create the messages array for llama.rn - same format for all cases
  const messages = [
    ...systemMessages,
    ...chatMessages,
    {
      role: 'user',
      content: userMessageContent,
    },
  ];

  // Create completion params with app-specific properties
  const completionParamsWithAppProps = {
    ...sessionCompletionSettings,
    messages,
    stop: stopWords,
  };

  // Strip app-specific properties before passing to llama.rn
  const cleanCompletionParams = toApiCompletionParams(
    completionParamsWithAppProps as CompletionParams,
  );

  // If enable_thinking is true, set reasoning_format to 'auto'
  // This returns the reasoning content in a separate field (reasoning_content)
  if (cleanCompletionParams.enable_thinking) {
    cleanCompletionParams.reasoning_format = 'auto';
  }

  // Force deterministic sampling (temperature 0.1) for code generation to stop hallucinations
  if (isCodePersona) {
    cleanCompletionParams.temperature = 0.1;
    cleanCompletionParams.top_p = 0.9;
    cleanCompletionParams.penalty_repeat = 1.1;
    console.log('[useChatSession] Enforcing code generation sampling: temperature=0.1, penalty_repeat=1.1');
  }

  // Create empty assistant message in both database and store
  const createdAt = Date.now();
  const emptyMessage: MessageType.Text = {
    author: assistant,
    createdAt: createdAt,
    id: '', // Will be set by addMessageToCurrentSession
    text: '',
    type: 'text',
    metadata: {
      contextId,
      conversationId: conversationIdRef,
      copyable: true,
      multimodal: hasImages, // Simple check based on presence of images
    },
  };

  // Use store method to ensure message is added to both database AND MobX observable store
  await chatSessionStore.addMessageToCurrentSession(emptyMessage);

  const messageInfo = {
    createdAt,
    id: emptyMessage.id, // This is now set by addMessageToCurrentSession
    sessionId: chatSessionStore.activeSessionId!,
  };

  return {cleanCompletionParams, messageInfo};
};

export const useChatSession = (
  currentMessageInfo: React.MutableRefObject<{
    createdAt: number;
    id: string;
    sessionId: string;
  } | null>,
  user: User,
  assistant: User,
) => {
  const l10n = React.useContext(L10nContext);
  const conversationIdRef = useRef<string>(randId());

  const addMessage = async (message: MessageType.Any) => {
    await chatSessionStore.addMessageToCurrentSession(message);
  };

  const addSystemMessage = async (text: string, metadata = {}) => {
    const textMessage: MessageType.Text = {
      author: assistant,
      createdAt: Date.now(),
      id: randId(),
      text,
      type: 'text',
      metadata: {system: true, ...metadata},
    };
    try {
      await addMessage(textMessage);
    } catch (err) {
      console.warn('[useChatSession] Database write failed for system message, falling back to in-memory push:', err);
      const activeSession = chatSessionStore.sessions.find(s => s.id === chatSessionStore.activeSessionId);
      if (activeSession) {
        runInAction(() => {
          activeSession.messages.unshift(textMessage);
        });
      }
    }
  };

  const handleSendPress = async (message: MessageType.PartialText) => {
    // Prevent sending new messages while the AI is busy generating
    if (chatSessionStore.isGenerating || modelStore.inferencing) {
      const {Platform, ToastAndroid} = require('react-native');
      if (Platform.OS === 'android') {
        ToastAndroid.show('⏳ AI is still writing. Please wait.', ToastAndroid.SHORT);
      }
      await addSystemMessage('⏳ AI is still busy generating a response. Please wait for it to finish before sending a new message.');
      return;
    }

    // Intercept slash commands
    if (message.text.startsWith('/')) {
      const trimmed = message.text.trim();
      
      // Add user message to UI
      const textMessage: MessageType.Text = {
        author: user,
        createdAt: Date.now(),
        id: '', // Will be set by the database
        text: message.text,
        type: 'text',
        imageUris: message.imageUris,
        metadata: {
          contextId: 'system',
          conversationId: conversationIdRef.current,
          copyable: true,
        },
      };
      await addMessage(textMessage);
      
      modelStore.setInferencing(true);
      chatSessionStore.setIsGenerating(true);
      
      let reply = '';
      try {
        if (trimmed.startsWith('/rag ')) {
          const query = trimmed.substring(5);
          const result = await skillRunner.runSkill('pdf_rag_ingest', { query });
          reply = result.success ? `[RAG System Result]\n${result.data}` : `[RAG Error]\n${result.error}`;
        } else if (trimmed.startsWith('/python ')) {
          const code = trimmed.substring(8);
          // Release context to prevent OOM during heavy plotting tasks
          const activeModel = modelStore.activeModel;
          if (activeModel) {
            console.log('[Python interpreter] Releasing LLM context to free RAM...');
            await modelStore.releaseContext(false);
          }
          const result = await skillRunner.runSkill('python_interpreter', { code });
          reply = result.success ? `[Python Console Output]\n${JSON.stringify(result.data, null, 2)}` : `[Python Error]\n${result.error}`;
          // Reload model context
          if (activeModel) {
            console.log('[Python interpreter] Reloading LLM context...');
            await modelStore.selectModel(activeModel);
          }
        } else if (trimmed === '/ocr') {
          reply = "To run OCR, click the 'Camera OCR' button in the toolbar, or type `/ocr` and attach an image.";
        } else if (trimmed.startsWith('/ocr ')) {
          const imgUri = message.imageUris && message.imageUris.length > 0 ? message.imageUris[0] : trimmed.substring(5).trim();
          if (imgUri) {
            const result = await skillRunner.runSkill('image_ocr_extract', { image_uri: imgUri });
            reply = result.success ? `[OCR Result]\n${result.data}` : `[OCR Error]\n${result.error}`;
          } else {
            reply = "Please attach an image or provide an image URI after /ocr command.";
          }
        } else if (trimmed === '/clone' || trimmed.startsWith('/clone ')) {
          const url = trimmed.replace('/clone', '').trim();
          if (url) {
            const result = await skillRunner.runSkill('website_cloner', { url });
            reply = result.success ? `[Website Mirror Complete]\n${result.data}` : `[Mirror Error]\n${result.error}`;
          } else {
            reply = "Please specify a URL to clone: `/clone https://example.com`";
          }
        } else if (trimmed === '/extract' || trimmed.startsWith('/extract ')) {
          const rest = trimmed.replace('/extract', '').trim();
          const parts = rest.split(' ');
          const url = parts[0];
          const query = parts.slice(1).join(' ');
          if (url) {
            const result = await skillRunner.runSkill('website_extractor', { url, query });
            reply = result.success ? `[Website Extraction Result]\n${result.data}` : `[Extraction Error]\n${result.error}`;
          } else {
            reply = "Please specify a URL to extract from: `/extract https://example.com [query]`";
          }
        } else if (trimmed === '/research' || trimmed.startsWith('/research ')) {
          const query = trimmed.replace('/research', '').trim();
          if (query) {
            const result = await skillRunner.runSkill('web_research', { query });
            reply = result.success ? `[Research Synthesis]\n${typeof result.data === 'string' ? result.data : JSON.stringify(result.data, null, 2)}` : `[Research Error]\n${result.error}`;
          } else {
            reply = "Please specify a research topic: `/research <query>`";
          }
        } else if (trimmed === '/ingest' || trimmed.startsWith('/ingest ')) {
          const source = trimmed.replace('/ingest', '').trim();
          if (source) {
            const result = await skillRunner.runSkill('knowledge_ingestion', { source });
            reply = result.success ? `[Knowledge Ingestion]\n${typeof result.data === 'string' ? result.data : JSON.stringify(result.data, null, 2)}` : `[Ingestion Error]\n${result.error}`;
          } else {
            reply = "Please specify a file path or URL to ingest: `/ingest <path_or_url>`";
          }
        } else if (trimmed === '/satellite' || trimmed.startsWith('/satellite ')) {
          const payload = trimmed.replace('/satellite', '').trim();
          if (payload) {
            const result = await skillRunner.runSkill('satellite_burst', { payload });
            reply = result.success ? `[Satellite Burst Transmitted]\n${typeof result.data === 'string' ? result.data : JSON.stringify(result.data, null, 2)}` : `[Satellite Error]\n${result.error}`;
          } else {
            reply = "Please specify emergency payload: `/satellite <message>`";
          }
        } else if (trimmed === '/tool' || trimmed.startsWith('/tool ')) {
          const spec = trimmed.replace('/tool', '').trim();
          if (spec) {
            const result = await skillRunner.runSkill('tool_factory', { tool_spec: spec });
            reply = result.success ? `[Tool Created]\n${typeof result.data === 'string' ? result.data : JSON.stringify(result.data, null, 2)}` : `[Tool Factory Error]\n${result.error}`;
          } else {
            reply = "Please specify tool definition: `/tool <tool_name_and_code>`";
          }
        } else if (trimmed === '/omni' || trimmed.startsWith('/omni ')) {
          const query = trimmed.replace('/omni', '').trim();
          if (query) {
            const result = await skillRunner.runSkill('kusmus_omni', { query });
            reply = result.success ? `[Omni Tool Result]\n${typeof result.data === 'string' ? result.data : JSON.stringify(result.data, null, 2)}` : `[Omni Error]\n${result.error}`;
          } else {
            reply = "Please specify command: `/omni <instruction>`";
          }
        } else if (trimmed === '/moslab' || trimmed.startsWith('/moslab ')) {
          const task = trimmed.replace('/moslab', '').trim();
          if (task) {
            const result = await skillRunner.runSkill('moslab', { task });
            reply = result.success ? `[MosLab Result]\n${typeof result.data === 'string' ? result.data : JSON.stringify(result.data, null, 2)}` : `[MosLab Error]\n${result.error}`;
          } else {
            reply = "Please specify a scientific/lab task: `/moslab <task>`";
          }
        } else if (trimmed === '/help') {
          reply = `[Active Sovereign Agent Capabilities]
Available offline & hardware commands:
- /rag <query> : Run Retrieval-Augmented Generation on local university lecture notes/PDF files.
- /python <code> : Execute local Python scripts via embedded interpreter.
- /ocr : Extract printed/handwritten text from an image natively.
- /clone <url> : Mirror website files (HTML, CSS, JS, images) locally for offline browsing.
- /extract <url> [query] : Extract structured information or articles from a website.
- /research <query> : Autonomous multi-step web research & evidence synthesis.
- /ingest <path_or_url> : Multi-format document parsing & vector database ingestion.
- /satellite <message> : Emergency encrypted SBD burst packet transmission.
- /tool <spec> : Dynamic runtime tool generation & sandbox registration.
- /omni <command> : Multi-engine omni tool router (Python + hardware intents).
- /moslab <task> : Mobile scientific computing, plotting & molecular analysis.
- /help : View active agent workspace capabilities.`;
        } else {
          reply = `Unknown command: ${trimmed}. Type /help to list available offline commands.`;
        }
      } catch (err: any) {
        reply = `Error executing command: ${err.message}`;
      }
      
      const assistantMessage: MessageType.Text = {
        author: assistant,
        createdAt: Date.now(),
        id: '',
        text: reply,
        type: 'text',
        metadata: {
          contextId: 'system',
          conversationId: conversationIdRef.current,
          copyable: true,
        },
      };
      await chatSessionStore.addMessageToCurrentSession(assistantMessage);
      
      modelStore.setInferencing(false);
      chatSessionStore.setIsGenerating(false);
      return;
    }

    const contextId = modelStore.contextId || 'system';

    // Extract imageUris and documentUris from the message object
    const imageUris = message.imageUris;
    const documentUris = (message as any).documentUris as Array<{name: string; uri: string}> | undefined;
    
    // Check if we have images in the current message
    const hasImages = imageUris && imageUris.length > 0;

    // Create the user message with embedded images and documents
    const textMessage: MessageType.Text = {
      author: user,
      createdAt: Date.now(),
      id: '', // Will be set by the database
      text: message.text,
      type: 'text',
      imageUris: hasImages ? imageUris : undefined, // Include images directly in the text message
      metadata: {
        contextId,
        conversationId: conversationIdRef.current,
        copyable: true,
        multimodal: hasImages, // Mark as multimodal if it has images
        documentUris: documentUris, // Include documents in metadata
      },
    };
    
    // IMMEDIATELY save the user message to prevent silent failure and data loss
    await addMessage(textMessage);

    // IMMEDIATELY trigger the loading/generating states to prevent UI lag while running classification, model loading, and RAG in the background
    modelStore.setInferencing(true);
    chatSessionStore.setIsGenerating(true);

    // ─── INSTANT NATIVE FAST-PATH (<50ms latency, 0 inference wait) ───
    const trimmedInput = (message.text || '').trim();
    const lowerInput = trimmedInput.toLowerCase();

    // 1. Next Alarm Query: "When is my next alarm due?", "Next alarm", "Any alarms set?"
    const isNextAlarmQuery =
      /(when(\s+is|\s*'s)?\s+(my\s+|the\s+)?(next\s+)?alarm|what(\s+is|\s*'s)?\s+(my\s+|the\s+)?(next\s+)?alarm|what\s+time(\s+is|\s*'s)?\s+(my\s+|the\s+)?(next\s+)?alarm|^next\s+alarm\??$|any\s+alarms?\s+(set|scheduled|due)\??$|when\s+is\s+(my\s+|the\s+)?(next\s+)?alarm\s+due|when\s+does\s+(my\s+|the\s+)?(next\s+)?alarm\s+go\s+off|is\s+(my|an|there\s+any)\s+alarm\s+set|do\s+i\s+have\s+(any|an)\s+alarm|what\s+alarms?\s+do\s+i\s+have|check\s+(my\s+)?alarms?|tell\s+me\s+(my\s+)?(next\s+)?alarm)/i.test(
        lowerInput,
      );

    if (isNextAlarmQuery) {
      let replyText = 'No upcoming alarms scheduled on this device.';
      try {
        const {nativeIntentService} = require('../kusmus/services/NativeIntentService');
        replyText = await nativeIntentService.getNextAlarm();
      } catch (e) {
        console.warn('[InstantFastPath] Next alarm query error:', e);
      }

      modelStore.setInferencing(false);
      chatSessionStore.setIsGenerating(false);

      await addMessage({
        author: assistant,
        createdAt: Date.now(),
        id: '',
        text: `⏰ **Agenda Sentinel:**\n${replyText}`,
        type: 'text',
        metadata: {copyable: true},
      });
      return;
    }

    // 2. Set Alarm Query: e.g. "set alarm for 7:30 am", "set an alarm for 8:00", "wake me up at 6:30"
    const setAlarmMatch = lowerInput.match(
      /(?:set\s+(?:an?\s+)?alarm\s+(?:for|at)\s+|wake\s+me\s+up\s+at\s+)(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i,
    );
    if (setAlarmMatch) {
      try {
        let hour = parseInt(setAlarmMatch[1], 10);
        const minutes = setAlarmMatch[2] ? parseInt(setAlarmMatch[2], 10) : 0;
        const ampm = setAlarmMatch[3]?.toLowerCase();

        if (ampm === 'pm' && hour < 12) hour += 12;
        if (ampm === 'am' && hour === 12) hour = 0;

        const {nativeIntentService} = require('../kusmus/services/NativeIntentService');
        await nativeIntentService.triggerAlarm({
          action: 'set_alarm',
          hour,
          minutes,
          message: 'Kusmus Alarm',
          skipUi: false,
        });

        modelStore.setInferencing(false);
        chatSessionStore.setIsGenerating(false);

        const formattedTime = `${hour % 12 || 12}:${minutes.toString().padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
        await addMessage({
          author: assistant,
          createdAt: Date.now(),
          id: '',
          text: `⏰ **Agenda Sentinel:**\nAlarm scheduled for ${formattedTime}.`,
          type: 'text',
          metadata: {copyable: true},
        });
        return;
      } catch (e) {
        console.warn('[InstantFastPath] Set alarm fallback to LLM:', e);
      }
    }

    // 3. Set Timer Query: e.g. "set a timer for 5 minutes", "timer for 30 seconds"
    const setTimerMatch = lowerInput.match(
      /(?:set\s+(?:a\s+)?timer\s+(?:for\s+)?|timer\s+for\s+)(\d+)\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours)/i,
    );
    if (setTimerMatch) {
      try {
        const val = parseInt(setTimerMatch[1], 10);
        const unit = setTimerMatch[2].toLowerCase();
        let seconds = val;
        if (unit.startsWith('m')) seconds = val * 60;
        else if (unit.startsWith('h')) seconds = val * 3600;

        const {nativeIntentService} = require('../kusmus/services/NativeIntentService');
        await nativeIntentService.triggerAlarm({
          action: 'set_timer',
          seconds,
          message: 'Kusmus Timer',
          skipUi: false,
        });

        modelStore.setInferencing(false);
        chatSessionStore.setIsGenerating(false);

        const durationStr = seconds >= 60 ? `${Math.floor(seconds / 60)} minute(s)` : `${seconds} seconds`;
        await addMessage({
          author: assistant,
          createdAt: Date.now(),
          id: '',
          text: `⏳ **Agenda Sentinel:**\nTimer started for ${durationStr}.`,
          type: 'text',
          metadata: {copyable: true},
        });
        return;
      } catch (e) {
        console.warn('[InstantFastPath] Set timer fallback to LLM:', e);
      }
    }

    // 4. Open / Show Alarms Screen
    if (/^(show|open|view)\s+(my\s+)?alarms\??$/i.test(lowerInput)) {
      try {
        const {nativeIntentService} = require('../kusmus/services/NativeIntentService');
        await nativeIntentService.triggerAlarm({action: 'show_alarms'});

        modelStore.setInferencing(false);
        chatSessionStore.setIsGenerating(false);

        await addMessage({
          author: assistant,
          createdAt: Date.now(),
          id: '',
          text: '⏰ Opened device clock alarms.',
          type: 'text',
          metadata: {copyable: true},
        });
        return;
      } catch (e) {
        console.warn('[InstantFastPath] Show alarms fallback to LLM:', e);
      }
    }

    // 3. Today's Calendar Schedule
    if (/(what('s|\s+is)\s+on\s+my\s+(calendar|schedule)(\s+today)?|what\s+are\s+my\s+events\s+today|^today('s)?\s+(calendar|schedule)\??$)/i.test(lowerInput)) {
      try {
        const {agendaStore} = require('../kusmus/store/AgendaStore');
        await agendaStore.fetchTodayEvents();
        const formatted = agendaStore.formatEventsText(agendaStore.events);

        modelStore.setInferencing(false);
        chatSessionStore.setIsGenerating(false);

        await addMessage({
          author: assistant,
          createdAt: Date.now(),
          id: '',
          text: `📅 **Today's Schedule:**\n${formatted}`,
          type: 'text',
          metadata: { copyable: true },
        });
        return;
      } catch (e) {
        console.warn('[InstantFastPath] Calendar fallback to LLM:', e);
      }
    }

    // Ingest uploaded documents into RAG
    if (documentUris && documentUris.length > 0 && chatSessionStore.activeSessionId) {
      const {Platform, ToastAndroid} = require('react-native');
      if (Platform.OS === 'android') {
        ToastAndroid.show(`Ingesting ${documentUris.length} document(s)...`, ToastAndroid.LONG);
      }
      try {
        const {ragService} = require('../kusmus/services/RagService');
        const filesToProcess = documentUris.map(d => ({name: d.name, path: d.uri}));
        console.log(`[useChatSession] Auto-ingesting ${filesToProcess.length} document(s) for session ${chatSessionStore.activeSessionId}...`);
        await ragService.ingestFiles(filesToProcess, chatSessionStore.activeSessionId);
        
        if (Platform.OS === 'android') {
          ToastAndroid.show('Document ingestion complete!', ToastAndroid.SHORT);
        }
      } catch (ingestErr: any) {
        console.warn('[useChatSession] Auto-ingestion failed:', ingestErr);
        await addSystemMessage(`⚠️ Document ingestion failed: ${ingestErr.message}. The model will continue without the attached documents.`);
      }
    }

    // Guard on engine and loading status -- supports both local and remote models
    if (modelStore.isContextLoading) {
      const {Platform, ToastAndroid} = require('react-native');
      if (Platform.OS === 'android') {
        ToastAndroid.show('⏳ Model is still stretching. Please wait a moment and resend.', ToastAndroid.SHORT);
      }
      await addMessage({
        author: assistant,
        createdAt: Date.now(),
        id: '', // Will be set by DB
        text: '⏳ Model is still stretching or loading into device memory. Please wait a moment and resend your message.',
        type: 'text',
        metadata: {
          copyable: false,
        },
      });
      return;
    }

    let engine = modelStore.engine;
    
    // ─── INSTANT HEURISTIC INTENT ROUTING (<0.1ms) ───
    if (personaStore.activePersonaId === 'agentkus') {
      try {
        const targetRoute = await personaStore.dispatchToPersona(message.text);
        if (targetRoute && targetRoute !== 'agentkus' && targetRoute !== 'omo') {
          console.log(`[useChatSession] Routing from AgentKus to specialist: ${targetRoute}`);
          await personaStore.setPersona(targetRoute);
          engine = modelStore.engine;
        }
      } catch (e) {
        console.warn('[useChatSession] Dispatch heuristic failed:', e);
      }
    }

    let isFallbackDispatcher = false;
    if (!engine) {
      const targetModelId =
        modelStore.activeModelId ||
        modelStore.lastUsedModelId ||
        modelStore.models.find(m => m.isDownloaded)?.id;
      if (targetModelId) {
        const model = modelStore.models.find(m => m.id === targetModelId);
        if (model && !model.isDownloaded) {
          const downloadProgress = Math.round(model.progress ?? 0);
          await addSystemMessage(
            `⏳ ${model.name} is currently downloading (${downloadProgress}%). It will mount automatically as soon as it finishes. You can track progress in the top header or Brain Hub.`,
          );
          return;
        }
        if (model && model.isDownloaded) {
          console.log(
            '[useChatSession] Auto-loading model on message send:',
            model.id,
          );
          await addSystemMessage('⏳ Loading model into memory...');
          try {
            await modelStore.selectModel(model);
            engine = modelStore.engine;
          } catch (loadErr) {
            console.warn(
              '[useChatSession] Failed to load specialist model, trying dispatcher fallback:',
              loadErr,
            );
          }
        }
      }
    }

    if (!engine) {
      const {dispatcherService} = require('../kusmus/services/DispatcherService');
      const {LocalCompletionEngine} = require('../api/completionEngines');
      const dispatcherCtx = dispatcherService.getContext();
      if (dispatcherCtx) {
        console.log('[useChatSession] Specialist model not loaded. Falling back to active Dispatcher model context.');
        await addSystemMessage('⚠️ Main model not loaded. Falling back to the resident dispatcher model...');
        engine = new LocalCompletionEngine(dispatcherCtx);
        isFallbackDispatcher = true;
      }
    }

    if (!engine) {
      await addSystemMessage(l10n.chat.modelNotLoaded);
      return;
    }

    if (!isFallbackDispatcher && !modelStore.contextId) {
      await addSystemMessage(l10n.chat.modelNotLoaded);
      return;
    }



    const isMultimodalEnabled = await modelStore.isMultimodalEnabled();

    // Query RAG database to find relevant context whenever this session has attached documents
    const sessionDocs =
      chatSessionStore.getActiveDocumentsForCurrentSession?.() ?? [];
    let enrichedText = message.text;

    if (sessionDocs.length > 0) {
      try {
        const {ragService} = require('../kusmus/services/RagService');
        const ragRes = await ragService.queryContext(message.text, 5, chatSessionStore.activeSessionId || undefined);
        if (ragRes.success && ragRes.context) {
          // Prevent native llama.rn OOM crashes by capping context length
          const safeContext = ragRes.context.length > 2500 
              ? ragRes.context.substring(0, 2500) + '\n...[context truncated to fit memory]'
              : ragRes.context;
          
          enrichedText = `Context:\n${safeContext}\n\nQuestion: ${message.text}\nAnswer:`;
          console.log('[useChatSession] Prepended RAG context successfully (length: ' + safeContext.length + ').');
        }
      } catch (ragErr) {
        console.warn('[useChatSession] Context query failed:', ragErr);
      }
    }

    // Get the current session messages
    // Use toJS to get a snapshot and avoid MobX reactivity issues
    const currentMessages = toJS(chatSessionStore.currentSessionMessages);

    modelStore.setInferencing(true);
    modelStore.setIsStreaming(false);
    chatSessionStore.setIsGenerating(true);

    // Keep screen awake during completion
    try {
      activateKeepAwake();
    } catch (error) {
      console.error('Failed to activate keep awake during chat:', error);
      // Continue with chat even if keep awake fails
    }

    try {
      const activeSession = chatSessionStore.sessions.find(
        s => s.id === chatSessionStore.activeSessionId,
      );

      // Resolve system messages using utility function
      const pal = activeSession?.activePalId
        ? palStore.pals.find(p => p.id === activeSession.activePalId)
        : null;

      // ─── INSTANT INTENT HEURISTIC (HALVES TTFT) ───
      // Instead of running a blocking 5-second completion() to classify intent,
      // we just inject Python tools immediately if the active persona supports them.
      // This completely removes the double-inference lag for every user message.
      const activePersonaId = pal?.name?.toLowerCase() || personaStore.activePersonaId;
      const allowedToolIds = getToolIdsForPersona(activePersonaId);
      const needsPython = allowedToolIds.includes('python_interpreter');

      const systemMessages = resolveSystemMessages({
        pal,
        model: modelStore.activeModel,
        personaId: activePersonaId,
      });

      let loopCount = 0;
      // One tool execution followed by one synthesis pass. This avoids repeated
      // slow SLM inference cycles on low-memory phones; users can continue if needed.
      const maxLoops = 2;
      let currentInputText = enrichedText;
      let currentImageUris = imageUris || [];

      while (loopCount < maxLoops) {
        const currentMessages = toJS(chatSessionStore.currentSessionMessages);

        // If we are on the last loop iteration and the execution task is still going,
        // instruct the model to ask the user to say "continue".
        let activeSystemMessages = systemMessages;
        if (loopCount === maxLoops - 1) {
          activeSystemMessages = [
            ...systemMessages,
            {
              role: 'system',
              content: 'SYSTEM NOTE: You have reached the execution step limit. If your task is still incomplete or if you need to run more code, summarize your current progress and ask the user to say "continue" to proceed.',
            },
          ];
        }

        const {cleanCompletionParams, messageInfo} = await prepareCompletion({
          imageUris: currentImageUris,
          message: { ...message, text: currentInputText },
          systemMessages: activeSystemMessages,
          contextId,
          assistant,
          conversationIdRef: conversationIdRef.current,
          isMultimodalEnabled,
          l10n,
          currentMessages,
          isCodePersona: Boolean(needsPython || activePersonaId === 'rurho'),
        });

        currentMessageInfo.current = messageInfo;

        try {
          const RNFS = require('@dr.pogodin/react-native-fs');
          const activePalId = chatSessionStore.activePalId;
          if (activePalId) {
            const statePath = `${RNFS.DocumentDirectoryPath}/sys_prompt_${activePalId}.bin`;
            const exists = await RNFS.exists(statePath);
            if (exists) {
              (cleanCompletionParams as any).load_state_path = statePath;
              console.log('[useChatSession] Loading system prompt KV cache state from:', statePath);
            }
          }

          const completionStartTime = Date.now();
          let timeToFirstToken: number | null = null;

          let ttsStarted = false;
          let prevSpokenContent = '';
          let prevSpokenReasoning = '';

          const completionPromise = engine.completion(
            cleanCompletionParams,
            data => {
              if (currentMessageInfo.current) {
                if (timeToFirstToken === null && (data.token || data.content)) {
                  timeToFirstToken = Date.now() - completionStartTime;
                }

                const streamContent = data.content ?? '';
                const streamReasoning = data.reasoning_content ?? '';
                try {
                  if (
                    !ttsStarted &&
                    (data.token || streamContent || streamReasoning)
                  ) {
                    ttsStarted = true;
                    ttsStore.onAssistantMessageStart(currentMessageInfo.current.id);
                  }
                  const contentDelta =
                    streamContent.length > prevSpokenContent.length
                      ? streamContent.slice(prevSpokenContent.length)
                      : '';
                  const reasoningDelta =
                    streamReasoning.length > prevSpokenReasoning.length
                      ? streamReasoning.slice(prevSpokenReasoning.length)
                      : '';
                  if (contentDelta || reasoningDelta) {
                    prevSpokenContent = streamContent;
                    prevSpokenReasoning = streamReasoning;
                    ttsStore.onAssistantMessageChunk(
                      currentMessageInfo.current.id,
                      contentDelta,
                      reasoningDelta || undefined,
                    );
                  }
                } catch (ttsErr) {
                  console.warn('[useChatSession] TTS stream hook failed:', ttsErr);
                }

                if (!modelStore.isStreaming) {
                  modelStore.setIsStreaming(true);
                }

                const {content = '', reasoning_content: reasoningContent} = data;

                if (content || reasoningContent) {
                  const update: any = {
                    metadata: {
                      partialCompletionResult: {
                        reasoning_content: reasoningContent,
                        content: content.replace(/^\s+/, ''),
                      },
                    },
                  };

                  if (content) {
                    update.text = content.replace(/^\s+/, '');
                  }

                  chatSessionStore.updateMessageStreaming(
                    currentMessageInfo.current.id,
                    currentMessageInfo.current.sessionId,
                    update,
                  );
                }
              }
            },
          );

          if (modelStore.context) {
            modelStore.registerCompletionPromise(completionPromise);
          }

          const result = await completionPromise;

          modelStore.clearCompletionPromise();

          if (__DEV__) {
            console.log('Completion result:', {
              ...result.timings,
              time_to_first_token_ms: timeToFirstToken,
              reasoning_content: result.reasoning_content,
              content: result.content,
              text: result.text,
            });
            console.log('result', result);
          }

          const {skillInterceptor} = require('../kusmus/services/SkillInterceptor');
          const isPythonAction = result.text.includes('```python');
          const ReactNativeHapticFeedback = require('react-native-haptic-feedback').default;
          if (isPythonAction) {
            ReactNativeHapticFeedback.trigger('impactLight', {
              enableVibrateFallback: true,
              ignoreAndroidSystemSettings: false,
            });
          }

          const interception = await skillInterceptor.intercept(
            result.text,
            loopCount === 0 ? allowedToolIds : [],
          );

          if (isPythonAction) {
            // Trigger success/error feedback depending on the execution outcome
            if (interception.result?.error || interception.cleanedText?.includes('Execution Error:')) {
              ReactNativeHapticFeedback.trigger('notificationError', {
                enableVibrateFallback: true,
                ignoreAndroidSystemSettings: false,
              });
            } else {
              ReactNativeHapticFeedback.trigger('notificationSuccess', {
                enableVibrateFallback: true,
                ignoreAndroidSystemSettings: false,
              });
            }
          }

          const imageUrisToUpdate = (interception.hasAction && interception.result?.plotImagePath)
            ? [
                interception.result.plotImagePath.startsWith('file://') || interception.result.plotImagePath.startsWith('data:')
                  ? interception.result.plotImagePath
                  : `file://${interception.result.plotImagePath}`
              ]
            : undefined;

          console.log('[useChatSession] Plot debug:', {
            hasAction: interception.hasAction,
            plotImagePath: interception.result?.plotImagePath,
            imageUrisToUpdate,
            skillName: interception.skillName,
          });

          await chatSessionStore.updateMessage(
            currentMessageInfo.current.id,
            currentMessageInfo.current.sessionId,
            {
              text: interception.hasAction ? interception.cleanedText : result.text,
              imageUris: imageUrisToUpdate,
              metadata: {
                timings: {
                  ...result.timings,
                  time_to_first_token_ms: timeToFirstToken,
                },
                copyable: true,
                multimodal: (currentImageUris.length > 0 || !!imageUrisToUpdate) && isMultimodalEnabled,
                completionResult: {
                  reasoning_content: result.reasoning_content,
                  content: result.text,
                },
                kusmusAction: interception.hasAction
                  ? {
                      skillName: interception.skillName,
                      params: interception.params,
                      result: interception.result,
                    }
                  : undefined,
              },
            },
          );


          try {
            ttsStore.onAssistantMessageComplete(
              currentMessageInfo.current.id,
              interception.hasAction ? interception.cleanedText : result.text,
              {
                hadReasoning: !!result.reasoning_content?.trim(),
              },
            );
          } catch (ttsErr) {
            console.warn('[useChatSession] TTS complete hook failed:', ttsErr);
          }

          if (interception.hasAction) {
            const displayResult = { ...interception.result };
            if (displayResult.plotBase64) {
              displayResult.plotBase64 = "[BASE64_IMAGE_DATA_OMITTED_FOR_DISPLAY]";
            }
            const toolOutputStr = `[SYSTEM TOOL RESULT] Executed '${interception.skillName}'. \nResult:\n${JSON.stringify(displayResult, null, 2)}`;
            
            const toolResultMessage: MessageType.Text = {
              author: user,
              createdAt: Date.now(),
              id: randId(),
              text: toolOutputStr,
              type: 'text',
              metadata: {
                system: true,
                contextId,
                conversationId: conversationIdRef.current,
              },
            };
            await addMessage(toolResultMessage);

            if (interception.result?.fileAttachmentPaths?.length) {
              for (const filePath of interception.result.fileAttachmentPaths) {
                const fileName = filePath.split('/').pop() || 'generated_file';
                const fileMessage: MessageType.File = {
                  author: assistant,
                  createdAt: Date.now(),
                  id: randId(),
                  name: fileName,
                  size: 0,
                  type: 'file',
                  uri: filePath.startsWith('file://') ? filePath : `file://${filePath}`,
                  metadata: {
                    contextId,
                    conversationId: conversationIdRef.current,
                  },
                };
                await addMessage(fileMessage);
              }
            }

            // ReAct step: feed the tool observation back to the same local model.
            // Each completion may execute at most one registered tool; the outer loop caps
            // the total number of tool/action turns to avoid runaway local inference.
            if (loopCount < maxLoops - 1) {
              const observation = interception.result?.success
                ? `The preceding system tool result contains the observation from '${interception.skillName}'. Continue the task using that result. If the task is complete, respond to the user without another tool call.`
                : `The preceding system tool result reports that '${interception.skillName}' failed. Review the error, correct your approach, and either retry with valid arguments or explain the limitation to the user.`;
              currentInputText = observation;
              currentImageUris = [];
              loopCount++;
            } else {
              console.warn('[useChatSession] ReAct step limit reached.');
              break;
            }
          } else {
            break;
          }

        } catch (error) {
          modelStore.clearCompletionPromise();
          console.error('Completion error:', error);
          modelStore.setInferencing(false);
          modelStore.setIsStreaming(false);
          chatSessionStore.setIsGenerating(false);

          ttsStore.stop().catch(ttsErr => {
            console.warn('[useChatSession] TTS stop on error failed:', ttsErr);
          });

          if (currentMessageInfo.current) {
            const session = chatSessionStore.sessions.find(
              s => s.id === currentMessageInfo.current!.sessionId,
            );
            const currentMsg = session?.messages.find(
              msg => msg.id === currentMessageInfo.current!.id,
            );
            const hasPartialContent =
              currentMsg && 'text' in currentMsg && currentMsg.text;

            if (hasPartialContent) {
              await chatSessionStore.updateMessage(
                currentMessageInfo.current.id,
                currentMessageInfo.current.sessionId,
                {
                  metadata: {
                    interrupted: true,
                    copyable: true,
                  },
                },
              );
            } else {
              try {
                await chatSessionRepository.deleteMessage(
                  currentMessageInfo.current.id,
                );
                if (session) {
                  runInAction(() => {
                    session.messages = session.messages.filter(
                      msg => msg.id !== currentMessageInfo.current!.id,
                    );
                  });
                }
              } catch (cleanupError) {
                console.error(
                  'Failed to clean up empty message after error:',
                  cleanupError,
                );
              }
            }
          }

          const errorStr = typeof error === 'string' ? error : (error as Error).message || '';
          const errorMessage = errorStr.toLowerCase();
          if (errorMessage.includes('context is full')) {
            await addSystemMessage('⚠️ Error: Context is full. Your conversation is too long for the current Context Size limit. Please start a new conversation or increase the Context Size in the model settings.');
          } else if (
            errorMessage.includes('busy') ||
            errorMessage.includes('loading') ||
            errorMessage.includes('reloading') ||
            errorMessage.includes('initializing') ||
            errorMessage.includes('not ready')
          ) {
            await addSystemMessage('⏳ Model is still stretching or loading into device memory. Please wait a moment and resend your message.');
          } else if (errorMessage.includes('network')) {
            await addSystemMessage(l10n.common.networkError);
          } else {
            await addSystemMessage(`${l10n.chat.completionFailed}${errorStr}`);
          }
          break;
        }
      }

      modelStore.setInferencing(false);
      modelStore.setIsStreaming(false);
      chatSessionStore.setIsGenerating(false);

      if (chatSessionStore.activeSessionId) {
        chatSessionStore.generateSuggestedPrompts(chatSessionStore.activeSessionId).catch(err => {
          console.warn('[useChatSession] generateSuggestedPrompts error:', err);
        });
      }
    } finally {
      // Always try to deactivate keep awake in finally block
      try {
        deactivateKeepAwake();
      } catch (error) {
        console.error('Failed to deactivate keep awake after chat:', error);
      }
    }
  };

  const handleResetConversation = async () => {
    conversationIdRef.current = randId();
    await addSystemMessage(l10n.chat.conversationReset);
  };

  const handleStopPress = async () => {
    // Use engine.stopCompletion() for both local and remote models
    if (modelStore.inferencing && modelStore.engine) {
      modelStore.engine.stopCompletion();
    }
    modelStore.setInferencing(false);
    modelStore.setIsStreaming(false);
    chatSessionStore.setIsGenerating(false);

    // Stop any in-flight TTS so buffered audio doesn't keep playing
    // after the user tapped Stop.
    ttsStore.stop().catch(err => {
      console.warn('[useChatSession] TTS stop on user-stop failed:', err);
    });

    // Deactivate keep awake when stopping completion
    try {
      deactivateKeepAwake();
    } catch (error) {
      console.error(
        'Failed to deactivate keep awake after stopping chat:',
        error,
      );
    }
  };

  return {
    handleSendPress,
    handleResetConversation,
    handleStopPress,
    // Add a method to check if multimodal is enabled
    isMultimodalEnabled: async () => await modelStore.isMultimodalEnabled(),
  };
};
