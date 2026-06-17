# PocketPal AI - Codebase Deep Scan Report

## Overview
PocketPal AI is a React Native application focused on providing private, on-device AI inference capabilities. It allows users to download and run Large Language Models (LLMs) completely offline, utilizing local hardware acceleration (Metal on iOS, OpenCL/NNAPI on Android).

## File-by-File Analysis

### 1. APIs & Networking
- **`src/api/hf.ts`**: Handles interactions with the Hugging Face Hub. Includes functionality to fetch paginated model lists, download GGUF specs, and grab files recursively. It intelligently transforms upstream HF API structures into the app's internal format.
- **`src/api/openai.ts`**: Implements an OpenAI-compatible client for connecting to remote servers (like `llama.cpp`, `LM Studio`, or `Ollama`). It leverages `XMLHttpRequest` to properly handle Server-Sent Events (SSE) for streaming chat completions, bypassing React Native's `fetch` API limitations with streams.
- **`src/api/benchmark.ts` & `src/api/feedback.ts`**: Handle submitting performance telemetry, user feedback, and content/model-load error reports. They enforce secure API communication using Firebase App Check (`X-Firebase-AppCheck`) to ensure only unmodified, official store builds can submit data.
- **`src/api/sseParser.ts`**: A stateful SSE string parser utilized by the OpenAI remote streaming handler.

### 2. Text-to-Speech (TTS) System
The app supports robust, local Text-to-Speech via ONNX models.
- **`src/services/tts/constants.ts`**: Defines configuration, disk sizes, and remote URLs for three TTS engines: Supertonic (~265 MB), Kokoro (~170 MB), and Kitten (~57 MB).
- **`src/services/tts/engines/supertonic/index.ts`**: Implements the Supertonic TTS engine. Handles downloading the 5-file ONNX pipeline and lazily instantiates the engine via `@pocketpalai/react-native-speech`.
- **`src/services/tts/engines/kokoro/index.ts`**: Manages the Kokoro FP16 TTS variant. Includes a multi-phase download (core files followed by per-voice embedding bins).
- **`src/services/tts/engines/kitten/index.ts`**: Implements the ultra-lightweight Kitten engine (15M StyleTTS2) for older devices.

### 3. Inference & Engine Abstraction
- **`src/api/completionEngines.ts`**: Defines a common `CompletionEngine` interface and provides two seamless implementations:
  - `LocalCompletionEngine`: A thin wrapper around `llama.rn` for local on-device generation.
  - `OpenAICompletionEngine`: Wraps the `streamChatCompletion` function for remote model inference.
- **`ios/PocketPal/AppIntents/LlamaInferenceEngine.swift`**: A Swift actor providing a bridge to `llama.cpp` specifically for iOS App Intents. This incredible feature allows users to run PocketPal inference directly from Apple Shortcuts! It includes session caching, memory footprint management, and extracts model settings natively from React Native's `AsyncStorage`.

### 4. Advanced Capabilities (RAG & Multimodal)
- **`src/kusmus/services/RagService.ts`**: A standout feature enabling **Retrieval-Augmented Generation entirely offline**. 
  - Parses PDFs and extracts text using ASCII fallback logic.
  - Chunks text and computes high-dimensional embeddings utilizing the active local LLM via `modelStore.context!.embedding()`.
  - Stores document chunks and embeddings locally in WatermelonDB.
  - Executes fast cosine similarity searches for semantic querying.
  - *Bonus:* Contains experimental OCR image extraction and Voice Cloning logic (generating Kokoro style vectors from audio).

### 5. Utilities & Configuration
- **`src/utils/index.ts`**: Core utility functions. Handles complex logic for formatting chat messages (grouping, timestamping), calculating deep model properties (identifying vision vs projection models), checking file integrity (by comparing expected HF sizes with local file sizes to within a 0.1% tolerance margin), and deep merging settings.
- **`src/locales/en.json`**: A massive localization dictionary that maps out the app's entire feature ecosystem. It details warnings (memory swapping, strict multimodality requirements), settings (Metal vs. OpenCL, mmap/mlock optimizations), and parameter granularities (Mirostat, DRY multiplier, XTC sampling).
- **`fastlane/metadata/android/en-US/full_description.txt` & `docs/getting_started.md`**: Store listings and user documentation establishing the app's core identity—absolute privacy, zero telemetry, offline-first execution, and full user ownership of the AI model.

## Summary Conclusion
PocketPal AI operates as a highly sophisticated, mobile-optimized interface for `llama.cpp`. It goes miles beyond a simple chat interface by incorporating modular Text-To-Speech engines, entirely on-device document embeddings (RAG), dynamic projection routing for multimodal/vision operations, and deep integration with iOS native frameworks (Shortcuts via Swift Intents). It represents a significant engineering achievement for local AI processing on resource-constrained devices.