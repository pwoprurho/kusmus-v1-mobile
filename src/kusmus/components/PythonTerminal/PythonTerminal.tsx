import React, {useEffect, useRef, useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {WebView, WebViewMessageEvent} from 'react-native-webview';
import {pythonBridgeService} from '../../services/PythonBridgeService';
import {ONYX, VOLT, TEXT, GLASS, RADIUS, SPACING} from '../../theme/colors';

interface PythonTerminalProps {
  initialCode?: string;
  onSessionReady?: () => void;
}

export const PythonTerminal: React.FC<PythonTerminalProps> = ({
  initialCode,
  onSessionReady,
}) => {
  const webViewRef = useRef<WebView>(null);
  const [isReady, setIsReady] = useState(false);
  const [sessionActive, setSessionActive] = useState(false);

  // HTML content featuring an offline-first terminal emulator with ANSI color rendering & interactive input
  const terminalHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body, html {
      width: 100%;
      height: 100%;
      background-color: #0B0E14;
      color: #E6EDF3;
      font-family: 'Courier New', Courier, monospace;
      font-size: 13px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    #terminal-container {
      flex: 1;
      padding: 10px;
      overflow-y: auto;
      overflow-x: hidden;
      word-break: break-all;
      white-space: pre-wrap;
      line-height: 1.4;
    }
    .ansi-red { color: #FF4D6D; }
    .ansi-green { color: #00FF66; }
    .ansi-yellow { color: #FFD166; }
    .ansi-blue { color: #118AB2; }
    .ansi-cyan { color: #06D6A0; }
    .ansi-bold { font-weight: bold; }
    .prompt { color: #00FF66; font-weight: bold; }
    .input-line {
      display: flex;
      align-items: center;
      margin-top: 4px;
    }
    .cmd-input {
      flex: 1;
      background: transparent;
      border: none;
      outline: none;
      color: #FFFFFF;
      font-family: inherit;
      font-size: 13px;
      margin-left: 6px;
      caret-color: #00FF66;
    }
    #cursor {
      display: inline-block;
      width: 8px;
      height: 14px;
      background: #00FF66;
      vertical-align: middle;
      animation: blink 1s infinite;
    }
    @keyframes blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
  </style>
</head>
<body>
  <div id="terminal-container">
    <div id="output"></div>
    <div class="input-line">
      <span id="prompt-label" class="prompt">&gt;&gt;&gt; </span>
      <input id="cmd-input" class="cmd-input" type="text" autocorrect="off" autocapitalize="none" spellcheck="false" autocomplete="off" />
    </div>
  </div>

  <script>
    const outputEl = document.getElementById('output');
    const inputEl = document.getElementById('cmd-input');
    const promptLabel = document.getElementById('prompt-label');
    const container = document.getElementById('terminal-container');
    
    let history = [];
    let historyIdx = -1;

    function post(msg) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify(msg));
      }
    }

    function scrollBottom() {
      container.scrollTop = container.scrollHeight;
    }

    function ansiToHtml(text) {
      if (!text) return '';
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\x1b\[31m/g, '<span class="ansi-red">')
        .replace(/\x1b\[32m/g, '<span class="ansi-green">')
        .replace(/\x1b\[33m/g, '<span class="ansi-yellow">')
        .replace(/\x1b\[34m/g, '<span class="ansi-blue">')
        .replace(/\x1b\[36m/g, '<span class="ansi-cyan">')
        .replace(/\x1b\[1m/g, '<span class="ansi-bold">')
        .replace(/\x1b\[0m/g, '</span>');
    }

    window.writeToTerminal = function(text, isError) {
      if (!text) return;
      const span = document.createElement('span');
      if (isError) {
        span.className = 'ansi-red';
      }
      span.innerHTML = ansiToHtml(text);
      outputEl.appendChild(span);
      scrollBottom();
    };

    window.clearTerminal = function() {
      outputEl.innerHTML = '';
      scrollBottom();
    };

    window.setPrompt = function(p) {
      promptLabel.innerText = p;
    };

    inputEl.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        const cmd = inputEl.value;
        const currentPrompt = promptLabel.innerText;
        window.writeToTerminal(currentPrompt + cmd + '\\n', false);
        
        if (cmd.trim()) {
          history.push(cmd);
          historyIdx = history.length;
        }

        post({ type: 'input', data: cmd + '\\n' });
        inputEl.value = '';
        scrollBottom();
      } else if (e.key === 'ArrowUp') {
        if (historyIdx > 0) {
          historyIdx--;
          inputEl.value = history[historyIdx] || '';
        }
      } else if (e.key === 'ArrowDown') {
        if (historyIdx < history.length - 1) {
          historyIdx++;
          inputEl.value = history[historyIdx] || '';
        } else {
          historyIdx = history.length;
        }
        inputEl.value = '';
      }
    });

    document.addEventListener('click', function() {
      inputEl.focus();
    });

    // Robust bridge handshake: poll until window.ReactNativeWebView is ready
    function notifyReady() {
      inputEl.focus();
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
      } else {
        setTimeout(notifyReady, 50);
      }
    }

    if (document.readyState === 'complete') {
      notifyReady();
    } else {
      window.addEventListener('load', notifyReady);
    }
  </script>
</body>
</html>
  `;

  const isReadyRef = useRef<boolean>(false);
  const messageQueueRef = useRef<Array<{text: string; isError: boolean}>>([]);

  // Start or bind session
  const initSession = useCallback(async () => {
    setSessionActive(true);
    await pythonBridgeService.startTerminalSession();
    if (onSessionReady) {
      onSessionReady();
    }
  }, [onSessionReady]);

  // Output streaming listener from native & JS
  useEffect(() => {
    const unsubscribe = pythonBridgeService.addOutputListener(event => {
      if (isReadyRef.current && webViewRef.current) {
        const escaped = JSON.stringify(event.text);
        const script = `window.writeToTerminal && window.writeToTerminal(${escaped}, ${event.isError}); true;`;
        webViewRef.current.injectJavaScript(script);
      } else {
        messageQueueRef.current.push(event);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'ready') {
        isReadyRef.current = true;
        setIsReady(true);
        initSession();

        // Drain any messages queued before WebView was ready
        if (messageQueueRef.current.length > 0 && webViewRef.current) {
          messageQueueRef.current.forEach(item => {
            const escaped = JSON.stringify(item.text);
            const script = `window.writeToTerminal && window.writeToTerminal(${escaped}, ${item.isError}); true;`;
            webViewRef.current?.injectJavaScript(script);
          });
          messageQueueRef.current = [];
        }

        if (initialCode) {
          pythonBridgeService.executeCodeBlock(initialCode);
        }
      } else if (msg.type === 'input') {
        pythonBridgeService.sendTerminalInput(msg.data);
      }
    } catch (e) {
      console.warn('[PythonTerminal] Failed to parse message from WebView:', e);
    }
  };

  const handleInterrupt = async () => {
    await pythonBridgeService.interruptExecution();
  };

  const handleClear = () => {
    if (webViewRef.current) {
      webViewRef.current.injectJavaScript('window.clearTerminal();');
    }
  };

  const handleReset = async () => {
    handleClear();
    await pythonBridgeService.resetTerminalSession();
  };

  const handleSendSnippet = (snippet: string) => {
    pythonBridgeService.sendTerminalInput(snippet + '\n');
  };

  return (
    <View style={styles.container}>
      {/* Quick Action Toolbar */}
      <View style={styles.toolbar}>
        <View style={styles.sessionStatus}>
          <View style={[styles.statusDot, sessionActive && styles.statusDotActive]} />
          <Text style={styles.statusLabel}>
            {sessionActive ? 'REPL ACTIVE' : 'CONNECTING...'}
          </Text>
        </View>

        <View style={styles.toolButtons}>
          <TouchableOpacity
            activeOpacity={0.7}
            style={[styles.btn, styles.btnInterrupt]}
            onPress={handleInterrupt}>
            <Text style={styles.btnInterruptText}>^C (INTERRUPT)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.btn}
            onPress={handleClear}>
            <Text style={styles.btnText}>CLEAR</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.btn}
            onPress={handleReset}>
            <Text style={styles.btnText}>RESET</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Snippet Bar */}
      <View style={styles.snippetBar}>
        <TouchableOpacity
          style={styles.snippetChip}
          onPress={() => handleSendSnippet('import sys; print(sys.version)')}>
          <Text style={styles.snippetText}>sys.version</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.snippetChip}
          onPress={() => handleSendSnippet('import numpy as np; print(np.__version__)')}>
          <Text style={styles.snippetText}>numpy</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.snippetChip}
          onPress={() => handleSendSnippet('pip list')}>
          <Text style={styles.snippetText}>pip list</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.snippetChip}
          onPress={() => handleSendSnippet('help()')}>
          <Text style={styles.snippetText}>help()</Text>
        </TouchableOpacity>
      </View>

      {/* Embedded Terminal WebView */}
      <View style={styles.webWrapper}>
        <WebView
          ref={webViewRef as any}
          originWhitelist={['*']}
          source={{html: terminalHtml}}
          style={styles.webView}
          onMessage={handleMessage}
          onLoadEnd={() => {
            if (!isReadyRef.current) {
              isReadyRef.current = true;
              setIsReady(true);
              initSession();
            }
          }}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          scrollEnabled={false}
          bounces={false}
          keyboardDisplayRequiresUserAction={false}
        />
        {!isReady && (
          <View style={styles.loaderOverlay}>
            <ActivityIndicator color={VOLT.primary} size="large" />
            <Text style={styles.loaderText}>INITIALIZING TERMINAL ENGINE...</Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ONYX.surface,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: GLASS.borderSubtle,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 8,
    backgroundColor: ONYX.surfaceElevated,
    borderBottomWidth: 1,
    borderBottomColor: GLASS.borderSubtle,
  },
  sessionStatus: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FF4D6D',
    marginRight: 6,
  },
  statusDotActive: {
    backgroundColor: VOLT.primary,
  },
  statusLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: TEXT.secondary,
    letterSpacing: 1,
  },
  toolButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  btnText: {
    fontSize: 10,
    fontWeight: '600',
    color: TEXT.primary,
  },
  btnInterrupt: {
    backgroundColor: 'rgba(255, 77, 109, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 77, 109, 0.4)',
  },
  btnInterruptText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FF4D6D',
  },
  snippetBar: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: GLASS.borderSubtle,
  },
  snippetChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(0, 255, 102, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 102, 0.25)',
  },
  snippetText: {
    fontSize: 10,
    fontFamily: 'monospace',
    color: VOLT.primary,
  },
  webWrapper: {
    flex: 1,
    position: 'relative',
  },
  webView: {
    flex: 1,
    backgroundColor: '#0B0E14',
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0B0E14',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loaderText: {
    fontSize: 11,
    fontWeight: '700',
    color: VOLT.primary,
    letterSpacing: 1.2,
  },
});
