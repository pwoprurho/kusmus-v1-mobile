import React, {useRef} from 'react';

import {toJS, runInAction} from 'mobx';

import {chatSessionRepository} from '../repositories/ChatSessionRepository';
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
  let chatMessages = convertToChatMessages(
    currentMessages.filter(msg => msg.type !== 'image'),
    isMultimodalEnabled,
  );

  // Prune old chat history if it exceeds context limits to prevent truncation/crashes
  const maxHistoryMessages = 8; // Keep system prompts + last 8 messages (4 clean turns)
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

    if (typeof msg.content === 'string' && msg.content.length > 600) {
      return {
        ...msg,
        content: msg.content.slice(0, 600) + '\n...[prior context summarized]',
      };
    }
    return msg;
  });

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
    await addMessage(textMessage);
  };

  const handleSendPress = async (message: MessageType.PartialText) => {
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
          const result = await skillRunner.runSkill('python_interpreter', { code });
          reply = result.success ? `[Python Console Output]\n${JSON.stringify(result.data, null, 2)}` : `[Python Error]\n${result.error}`;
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

    // Guard on engine and loading status -- supports both local and remote models
    if (modelStore.isContextLoading) {
      const {Alert} = require('react-native');
      Alert.alert(
        'Model Loading',
        'The AI model is still loading into device memory. Please wait a moment before sending a message.',
      );
      return;
    }

    const engine = modelStore.engine;
    if (!engine) {
      await addSystemMessage(l10n.chat.modelNotLoaded);
      return;
    }

    const contextId = modelStore.contextId;
    if (!contextId) {
      await addSystemMessage(l10n.chat.modelNotLoaded);
      return;
    }

    // Extract imageUris from the message object
    const imageUris = message.imageUris;
    // Check if we have images in the current message
    const hasImages = imageUris && imageUris.length > 0;

    const isMultimodalEnabled = await modelStore.isMultimodalEnabled();

    // Query Graph RAG database to find relevant context
    let enrichedText = message.text;
    try {
      const {ragService} = require('../kusmus/services/RagService');
      const ragRes = await ragService.queryContext(message.text);
      if (ragRes.success && ragRes.context) {
        enrichedText = `[Context from indexed documents]\n${ragRes.context}\n\n[User Message]\n${message.text}`;
        console.log('[useChatSession] Prepended Graph RAG context successfully.');
      }
    } catch (ragErr) {
      console.warn('[useChatSession] Graph RAG query skipped or failed:', ragErr);
    }

    // Get the current session messages BEFORE adding the new user message
    // Use toJS to get a snapshot and avoid MobX reactivity issues
    const currentMessages = toJS(chatSessionStore.currentSessionMessages);

    // Create the user message with embedded images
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
      },
    };
    await addMessage(textMessage);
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

      const systemMessages = resolveSystemMessages({
        pal,
        model: modelStore.activeModel,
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
          const interception = await skillInterceptor.intercept(result.text);

          const imageUrisToUpdate = (interception.hasAction && interception.result?.plotImagePath)
            ? [interception.result.plotImagePath.startsWith('file://') ? interception.result.plotImagePath : `file://${interception.result.plotImagePath}`]
            : undefined;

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

            // Self-debugging: if the execution failed, instruct the model to correct the code and execute again.
            if (interception.result && !interception.result.success) {
              currentInputText = `The Python script execution failed with the following error: ${interception.result.error || 'Unknown error'}. Please analyze the traceback, correct the bugs in your code, and generate a new Python block to execute again.`;
            } else {
              currentInputText = 'Formulate your final response to the user based on the above tool output.';
            }
            currentImageUris = [];
            loopCount++;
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

          const errorMessage = (error as Error).message;
          if (errorMessage.includes('network')) {
            await addSystemMessage(l10n.common.networkError);
          } else {
            await addSystemMessage(`${l10n.chat.completionFailed}${errorMessage}`);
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
