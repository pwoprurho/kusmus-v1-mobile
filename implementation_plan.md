# Goal Description

The goal of this implementation is to transition the application into the KUSMUS V1.0 Sovereign Multi-User System, while retaining and fully implementing advanced data science capabilities. This involves stripping out legacy UI components (Pals, Models), empowering the local LLMs with autonomous agentic tool-use via the Kushub Registry, integrating voice-first interaction (Mic + Supertonic TTS/Voice Cloning), and building robust Python-based data science visualizations alongside strict on-device authentication security.

## Proposed Changes

### Phase 1: Deprecate Legacy Architecture
- **Remove Legacy UIs**: Strip out the legacy `Models` download page and `Pals` persona creation pages from the main navigation and sidebar.
- **Transition to Elite 7 & BrainHub**: Shift model management to the automated KUSMUS Sovereign Node logic and the new `BrainHub` page. The app will primarily rely on the predefined Elite 7 agentic models.
- **Migrate Model Discovery**: Move essential capabilities from the legacy Models page (like searching and fetching alternative GGUF models from Hugging Face if the desired Elite 7 model isn't sufficient) directly into the `BrainHub` interface.
- **Persona Forge Migration**: Retain persona creation capabilities by migrating them into a specialized Kushub skill (`persona_forge`), allowing the AI to dynamically generate and register new system personas on the fly via chat.

### Phase 2: Agentic Loop & Kushub Skill Integration
- **OpenClaw Tool Calling**: Update the chat orchestrator and prompt templates to support tool calling. The LLM (e.g., Llama 3.2 1B Executive) must be configured to output structured JSON to autonomously trigger tools defined in `src/kusmus/skills/registry.ts`.
- **Native System Tools**: Implement the execution bridge for native intents defined in the registry (e.g., `whatsapp_send`, `phone_call`, `sms_send`, `calendar_add`, `open_maps`).
- **Python Environment**: Connect the LLM to the python-based skills (like the Real Estate ROI calculator or Sports Modeling) so it can autonomously execute scripts, run the `tool_factory`, and return results to the chat flow.

### Phase 3: Voice-First Interaction & TTS
- **Mic Prompting**: Integrate a microphone button directly in the chat input for seamless speech-to-text prompting (leveraging local audio transcription or native OS dictation).
- **Supertonic TTS**: Automatically route agent responses through the `SupertonicEngine` for rapid, high-quality audio playback.
- **Voice Cloning Pipeline**: Expand the `clone_user_voice` skill in `RagService.ts` to allow users to generate custom voice profiles from short audio clips, making them dynamically available to the TTS engines.

### Phase 4: Data Science & Visualization via Python Bridge
Currently, the `PythonBridgeService` executes code but does not specifically handle binary or visual outputs efficiently for the chat UI.
- **Visual Outputs**: Update the Python execution wrapper to intercept `matplotlib` plots and `pdf` generations.
- When a plot is generated, the Python script will encode it as a base64 string.
- The `PythonBridgeService` will return this structured data (e.g., `{ type: 'image/png', data: 'base64...' }`) back to the chat orchestrator.
- **New Component (`VisualizationMessage.tsx`)**: Create a custom chat message component that can render base64 images or PDF previews.
- **Download Action**: Add a "Download" button to these messages that utilizes `react-native-fs` or `@react-native-camera-roll/camera-roll` to save the visualization directly to the user's Android/iOS device storage.
- Update `MessageList` to parse the new visualization message types and render the component.

### Phase 5: Enhanced Security & Authentication UI
The application is designed to be offline-first. We need to implement a strict on-device authentication system, removing reliance on cloud providers.
- **Local On-Device Authentication**: Update the `AuthService` to store and validate credentials locally (e.g., using secure enclave or encrypted local storage).
- **Update `AuthSheet.tsx`**: Redesign the authentication sheet to exclusively support local password/PIN creation and login.
- **Secure Password Creation**: Add a password strength indicator to the local registration flow (checking length, special characters, numbers).

### Phase 6: Inference Acceleration (Target: ~20 tokens/sec)
The current local inference speed (~3 t/s) needs significant improvement to support a fluid voice and agentic experience.
- **Framework Evaluation**: Evaluate integrating highly optimized mobile inference frameworks such as **MLC-LLM** (Apache TVM-based, known for extreme mobile GPU speedups), Apple's **MLX** (for iOS), or **ExecuTorch** to replace or supplement `llama.rn`.
- **Speculative Decoding**: Implement speculative decoding using an ultra-lightweight draft model to accelerate the main model's generation.
- **Quantization Tuning**: Enforce strict, highly-optimized quantization formats (e.g., IQ4_NL, Q4_K_M) and enable Q8_0 KV cache quantization to maximize memory bandwidth utilization.
- **Hardware-Specific Tuning**: Further optimize Adreno GPU (OpenCL) and Apple Silicon (Metal) thread allocation, flash attention configurations, and batch sizes.

### Phase 7: Airtight Web Browsing & Device Navigation
- **Mobile Browser & App Control**: Empower the agent to securely interact with the mobile browser and non-native applications (like WhatsApp and social media) through advanced screen sharing, screen scrolling, and keyboard control capabilities.
- **Air-Gapped Execution**: Implement the "Airtight" security protocol where the agent fetches documentation, audits it via the local curation engine, ingests it into the vector database, and immediately severs the network connection.
- **Device Navigation**: Develop native intent skills (extending `open_maps`, `knowledge_ingestion`, etc.) that allow the agent to navigate local device files, media, and settings securely, based on user-granted permissions.
### Phase 8: Screensharing, Screen Manipulation, Speaker & Mic Control
- **Research platform APIs**
  - Android: `MediaProjection`, `AudioRecord`, `AudioTrack` for screen and audio capture/playback.
  - iOS: `ReplayKit` (screen), `AVAudioEngine`/`AVAudioSession` (mic & speaker).
- **Create native bridge modules**
  - Add a Kotlin/Java module `ScreenShareModule` exposing `startScreenShare()`, `stopScreenShare()`, `startAudioCapture()`, `stopAudioCapture()`.
  - Add a Swift module `ScreenShareBridge` exposing equivalent functions via `RCTBridgeModule`.
  - Export these methods to JavaScript through `NativeModules.ScreenShare`.
- **JS wrappers**
  - Create `src/kusmus/services/ScreenControlService.ts` that wraps the native calls, returns promises, and emits events (`onScreenShareStarted`, `onScreenShareStopped`, `onAudioStarted`, `onAudioStopped`).
- **UI integration**
  - Add two new `IconButton`s in `HeaderRight.tsx` (icons: `ScreenShareIcon`, `MicIcon`).
  - Each button opens a modal confirming the action and explains permissions required.
- **Permission handling**
  - Android: request `android.permission.FOREGROUND_SERVICE` and runtime `MediaProjection` consent via system dialog.
  - iOS: request `AVAudioSessionCategoryPlayAndRecord` and `ReplayKit` user consent.
  - All permission requests must be user‑initiated (button press) and logged.
- **Agentic integration**
  - Extend `NativeIntentService` with new intent types: `screen_share_start`, `screen_share_stop`, `mic_start`, `mic_stop`.
  - Map these intents to calls in `ScreenControlService` so the LLM can invoke them via tool‑calling JSON.
- **Secure streaming**
  - Stream captured frames/audio over a local encrypted WebRTC data channel to a lightweight viewer component inside the app.
  - Implement a timeout: streaming automatically stops after 5 minutes of inactivity or when the user manually stops it.
- **Safety & fallback**
  - If permissions are denied, surface a clear UI message and provide a **Retry** button.
  - All screen‑share actions are gated behind an explicit consent modal; the agent cannot start sharing without the user confirming.
- **Testing & verification**
  - Unit tests for `ScreenControlService` mocking the native module.
  - End‑to‑end test: press the Share Screen button, verify the system dialog appears, confirm, then ensure a dummy frame is received in the viewer.
  - Audio test: start mic, record a short phrase, play it back through the speaker and verify quality.
  - Security test: ensure no background streaming occurs when the app is backgrounded.
- **Documentation**
  - Update `README.md` with a new "Screensharing & Audio Control" section describing setup steps, required OS versions, and permission notes.

---

# User Review Resolved

- **Data Science Libraries**: Enable pip install capability and include the Python standard library within the app. Pre-install core libraries `pandas`, `numpy`, `seaborn` alongside `matplotlib`.
- **Permission Fallback**: Prompt the user to grant any missing permissions when a native intent (e.g., WhatsApp send) requires them, with a clear UI dialog and retry option.
- **PDF Generation**: Use `reportlab` as the primary PDF generation library.
- **Voice Cloning Migration**: Provide both options for voice cloning storage; allow users to choose between `kokoro` and `supertonic`. The app will use the library selected by the user during setup.


> [!IMPORTANT]  
> Are there any specific Data Science libraries besides `matplotlib` that you want pre-installed for the agent? (e.g., `pandas`, `seaborn`, `numpy`).
> How should we handle the fallback if a requested Kushub tool (e.g., WhatsApp send) requires permissions that the user hasn't granted yet?

> [!WARNING]  
> For the PDF generation, do you have a preferred Python library (e.g., `reportlab` or `fpdf`), or should the agent use `matplotlib.backends.backend_pdf`?
> The voice cloning logic in `RagService.ts` currently targets the `kokoro` engine directory. Should we migrate this entirely to `supertonic`, or use `kokoro` for cloned voices and `supertonic` for default rapid responses?

## Verification Plan

### Automated Tests
- Add unit tests for the tool-calling parser to ensure it correctly extracts JSON from the LLM's text stream.
- Add unit tests for `VisualizationMessage.tsx` ensuring the download button triggers the filesystem save.
- Add unit tests for the password strength validator in the Auth components.

### Manual Verification
- **Agentic Execution**: Ask the agent to "Calculate the ROI for a 50M Naira property in Lagos" and verify it triggers the `calculate_real_estate_roi` skill rather than just generating text.
- **Voice Interaction**: Use the mic to prompt the AI, and verify the AI responds verbally using the Supertonic TTS engine.
- **Visualizations**: Ask the agent to "plot a sine wave" and verify the chart renders in chat and successfully downloads to the device's gallery.
- **Authentication**: Lock the app, open the Auth Sheet, attempt to unlock or create a local profile with a weak password (should fail), and then a strong password (should succeed) entirely offline.
