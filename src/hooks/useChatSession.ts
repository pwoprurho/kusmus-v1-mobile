import React, {useRef} from 'react';

import {toJS, runInAction} from 'mobx';

import {chatSessionRepository} from '../repositories/ChatSessionRepository';
import {personaStore} from '../kusmus/store/PersonaStore';
import {skillRunner} from '../kusmus/services/SkillRunner';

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
}) => {
  const sessionCompletionSettings =
    await chatSessionStore.getCurrentCompletionSettings();
  const stopWords = toJS(modelStore.activeModel?.stopWords);

  // Check if we have images and if multimodal is enabled
  const hasImages = imageUris && imageUris.length > 0;

  // Create user message content - use array format only for multimodal, string for text-only
  let userMessageContent: any;

  if (hasImages && isMultimodalEnabled) {
    // Multimodal: use array format with text and images
    userMessageContent = [
      {
        type: 'text',
        text: message.text,
      },
      ...imageUris.map(path => ({
        type: 'image_url',
        image_url: {url: path}, // llama.rn handles file:// prefix removal
      })),
    ];
  } else {
    // Text-only: use simple string format
    userMessageContent = message.text;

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
    if (chatSessionStore.isGenerating || modelStore.isInferencing) {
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
        } else if (trimmed === '/help') {
          reply = `[Active Agent Capabilities]
Available offline commands:
- /rag <query> : Run Retrieval-Augmented Generation on local university lecture notes/PDF files.
- /python <code> : Execute local Python scripts via embedded interpreter.
- /ocr : Extract printed/handwritten text from an image natively.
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
    
    // ─── DYNAMIC INTENT ROUTING (RURHO DISPATCHER ONLY) ───
    if (personaStore.activePersonaId === 'rurho') {
      try {
        const {dispatcherService} = require('../kusmus/services/DispatcherService');
        const dispatchRes = await dispatcherService.classifyIntent(message.text);
        
        // Only switch if it's a valid Kusmus persona different from rurho
        if (dispatchRes && dispatchRes.route && dispatchRes.route !== 'rurho') {
          const validPersonas = ['onos', 'ogoro', 'oke', 'omo', 'emu', 'ejiro'];
          if (validPersonas.includes(dispatchRes.route)) {
            console.log(`[useChatSession] Dispatcher classified intent. Auto-switching to ${dispatchRes.route}`);
            await personaStore.setPersona(dispatchRes.route);
            // Re-fetch the newly loaded engine for the new persona
            engine = modelStore.engine;
          }
        }
      } catch (e) {
        console.warn('[useChatSession] Dispatcher classification failed:', e);
      }
    }

    let isFallbackDispatcher = false;
    if (!engine) {
      const targetModelId = modelStore.activeModelId || modelStore.lastUsedModelId || modelStore.models.find(m => m.isDownloaded)?.id;
      if (targetModelId) {
        const model = modelStore.models.find(m => m.id === targetModelId);
        if (model) {
          console.log('[useChatSession] Auto-loading model on message send:', model.id);
          await addSystemMessage('⏳ Loading model into memory...');
          try {
            await modelStore.selectModel(model);
            engine = modelStore.engine;
          } catch (loadErr) {
            console.warn('[useChatSession] Failed to load specialist model, trying dispatcher fallback:', loadErr);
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
        await addSystemMessage('⚠️ Specialist model not loaded. Falling back to Resident Dispatcher (Gemma 3)...');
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

    // Query Graph RAG database to find relevant context (Restricted to AgentKusmus Dispatcher)
    let enrichedText = message.text;
    if (personaStore.activePersona?.id === 'kusmus') {
      try {
        const {ragService} = require('../kusmus/services/RagService');
        const ragRes = await ragService.queryContext(message.text, 5, chatSessionStore.activeSessionId || undefined);
        if (ragRes.success && ragRes.context) {
          // Prevent native llama.rn OOM crashes by capping context length
          const safeContext = ragRes.context.length > 2500 
              ? ragRes.context.substring(0, 2500) + '\n...[context truncated to fit memory]'
              : ragRes.context;
          
          enrichedText = `[Context from indexed documents]\n${safeContext}\n\n[User Message]\n${message.text}`;
          console.log('[useChatSession] Prepended Graph RAG context successfully (length: ' + safeContext.length + ').');
        }
      } catch (ragErr) {
        console.warn('[useChatSession] Graph RAG query skipped or failed:', ragErr);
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

      // ─── TWO-STEP INTENT CLASSIFICATION ───
      let needsPython = false;
      // Only do this if persona supports Python execution
      if (engine && ['agentkusmus', 'rurho'].includes(personaStore.activePersonaId)) {
        try {
          const classifierPrompt = "Does the following user message require Python programming (e.g. graphing, math, data science, file generation, web scraping, downloading, API calls)? Reply ONLY with 'YES' or 'NO'.\nUser message: " + message.text;
          const intentParams: any = {
            messages: [{role: 'user', content: classifierPrompt}],
            n_predict: 5,
            temperature: 0.1,
          };
          const cleanIntentParams = toApiCompletionParams(intentParams);
          const intentPromise = engine.completion(cleanIntentParams, () => {});
          
          if (modelStore.context) {
            modelStore.registerCompletionPromise(intentPromise);
          }
          const intentRes = await intentPromise;
          modelStore.clearCompletionPromise();
          
          if (intentRes.text.toUpperCase().includes('YES') || intentRes.text.toUpperCase().includes('YE')) {
            needsPython = true;
            console.log('[Intent Classifier] Result: YES. Injecting Python instructions.');
          } else {
            console.log('[Intent Classifier] Result: NO.');
          }
        } catch (e) {
          console.warn('[Intent Classifier] Failed:', e);
        }
      }

      const systemMessages = resolveSystemMessages({
        pal,
        model: modelStore.activeModel,
        needsPython,
      });

      let loopCount = 0;
      const maxLoops = 3;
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
          const isPythonAction = result.text.includes('[RUN_PYTHON]') || result.text.includes('<python>');
          const activeModel = modelStore.activeModel;
          if (isPythonAction && activeModel) {
            console.log('[SkillInterceptor] Releasing LLM context before tool execution to prevent OOM...');
            const ReactNativeHapticFeedback = require('react-native-haptic-feedback').default;
            ReactNativeHapticFeedback.trigger('impactLight', {
              enableVibrateFallback: true,
              ignoreAndroidSystemSettings: false,
            });
            await modelStore.releaseContext(false);
          }

          const interception = await skillInterceptor.intercept(result.text);

          if (isPythonAction && activeModel) {
            console.log('[SkillInterceptor] Reloading LLM context after tool execution...');
            await modelStore.selectModel(activeModel);

            // Trigger success/error feedback depending on the execution outcome
            const ReactNativeHapticFeedback = require('react-native-haptic-feedback').default;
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
            const toolOutputStr = `[SYSTEM TOOL RESULT] Executed '${interception.skillName}'. Result:\n${JSON.stringify(interception.result, null, 2)}`;
            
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

            // Self-debugging: if the execution failed, instruct the model to correct the code and execute again (max 1 retry).
            if (interception.result && !interception.result.success && loopCount < 1) {
              console.warn('[useChatSession] Python script failed. Triggering self-debug retry 1/1...');
              currentInputText = `The script execution failed with error: ${interception.result.error || 'Unknown error'}. Please analyze, correct the bugs, and execute again.`;
              currentImageUris = [];
              loopCount++;
            } else if (interception.result && interception.result.success && loopCount < maxLoops - 1) {
              // Execution succeeded, feed result back so model can summarize it naturally
              currentInputText = `Tool execution succeeded. Here is the console output:\n${JSON.stringify(interception.result.data)}\nPlease summarize the result for the user naturally.`;
              currentImageUris = [];
              loopCount++;
            } else {
              // Max retries reached or loop completed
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
