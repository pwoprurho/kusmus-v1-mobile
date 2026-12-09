# Kusmus Sovereign AI — Inference Runtime Architecture

Status: design proposal; no runtime or dependency changes in this document.

## Non-negotiable decisions

1. GGUF remains the primary user-facing model format.
2. llama.cpp/llama.rn remains the default GGUF execution backend.
3. A new backend must be optional and selected only when a model is natively compatible.
4. No conversion or backend probing is allowed on the token-generation hot path.
5. The original downloaded model is immutable; any derived artifact is separate, opt-in, and traceable to its source.
6. Only one heavyweight model runtime should be resident at a time on memory-constrained devices.
7. Backend changes are not considered performance improvements until measured on real target devices.

## Current repository findings

- The app currently pins `llama.rn@0.12.9`.
- React Native is `0.82.1`; Android NDK is `27.3.13750724`; the app targets `arm64-v8a`.
- The app already has a useful `CompletionEngine` abstraction in `src/api/completionEngines.ts`, with a thin `LocalCompletionEngine` around `LlamaContext` and remote engines.
- The model lifecycle is not yet backend-neutral: `src/store/ModelStore.ts` stores a concrete `LlamaContext` and calls `initLlama` directly. The dispatcher and RAG embedding service also create llama contexts directly.
- Android currently uses prebuilt llama.rn native artifacts (`rnllamaBuildFromSource=false`). The postinstall script also prepares OpenCL headers for source builds.
- Device selection and model memory configuration are llama.rn-specific and must remain behind the GGUF backend adapter.

## llama.rn 0.13.0-rc.13 audit

The upstream package declares React and React Native as peer dependencies using wildcard ranges, and its development toolchain includes React Native 0.82 types. This is encouraging for the app's RN 0.82.1 baseline, but it is not proof of integration compatibility.

The 0.13.0-rc.13 release is explicitly a prerelease. Its release notes include a llama.cpp sync to b12887 and fixes involving incomplete UTF-8 stop boundaries, GPU-device exclusion, model load-mode defaults, and chat-template grammar start positions.

The release also changes the native package contents and ships Android JNI libraries as a separate prebuilt artifact. The app must be checked for:
- successful artifact download during package installation;
- Android Gradle/CMake integration and ABI packaging;
- compatibility with the app's New Architecture and JSI startup;
- compatibility with the app's existing `initLlama`, completion, session, embedding, multimodal, device-probe, and release calls;
- preservation of local patches, build flags, and OpenCL configuration;
- iOS framework installation and CocoaPods integration if iOS remains a supported target.

Recommendation: test 0.13.0-rc.13 on an isolated upgrade branch or temporary CI branch first. Do not replace 0.12.9 on the active feature branch until the lockfile, Android build, iOS pod install/build, and regression tests pass. The release candidate should not be described as the stable/latest production release.

## Proposed runtime boundaries

Separate model metadata and runtime ownership from the completion API.

```ts
type ModelFormat = 'gguf' | 'litertlm' | 'unknown';

type RuntimeId = 'llama.cpp' | 'litert-lm';

interface ModelDescriptor {
  id: string;
  sourceUri: string;
  localPath: string;
  format: ModelFormat;
  architecture?: string;
  quantization?: string;
  sizeBytes: number;
  sourceRevision?: string;
  checksum?: string;
}

interface InferenceRuntime {
  readonly id: RuntimeId;
  canLoad(model: ModelDescriptor): Promise<{
    supported: boolean;
    reason?: string;
  }>;
  load(model: ModelDescriptor, options: RuntimeLoadOptions): Promise<InferenceSession>;
}

interface InferenceSession {
  complete(params: ApiCompletionParams, onToken?: (data: CompletionStreamData) => void): Promise<CompletionResult>;
  stop(): Promise<void>;
  release(): Promise<void>;
  getRuntimeInfo(): RuntimeInfo;
}
```

The exact types should be adapted to current app contracts rather than copied verbatim. The GGUF adapter owns llama.rn-specific context options, device selection, memory settings, metadata parsing, and native context lifecycle. A future LiteRT-LM adapter owns only LiteRT-LM-specific model loading and execution.

The router should select by explicit format and runtime capability:
- `.gguf` → GGUF adapter → llama.cpp/llama.rn.
- `.litertlm` → LiteRT-LM adapter only if the runtime is installed and supports the artifact.
- unknown format → reject with an actionable explanation; never guess from a model name alone.

Do not put format conversion in `complete()`, `load()` hot paths, or the chat screen. A future converter is a separate offline job that reads an original source artifact, writes a new artifact, verifies it, and leaves the original untouched.

## Migration sequence

### Phase A — safe llama.rn maintenance
1. Create an isolated upgrade test for 0.13.0-rc.13.
2. Regenerate the Yarn v1 lockfile using Yarn 1.22.22; never hand-edit it.
3. Verify native artifact download and checksums.
4. Build Android debug and release APKs; inspect packaged arm64 libraries.
5. Run typecheck and all Jest tests.
6. Test model load, unload, cancellation, streaming, chat templates, GGUF metadata, embeddings, and multimodal projector paths.
7. Keep 0.12.9 as the rollback baseline until on-device testing passes.

### Phase B — extract the GGUF backend
1. Introduce an app-owned `InferenceSession` contract.
2. Wrap the existing `LlamaContext` in a `LlamaCppSession`.
3. Move direct llama.rn context creation in ModelStore, DispatcherService, and RAG embedding service behind a GGUF runtime factory.
4. Preserve existing completion semantics and all memory/device settings.
5. Add contract tests proving that the adapter delegates completion, stop, and release correctly.
6. Keep the GGUF adapter as the default and sole production runtime during this phase.

### Phase C — optional LiteRT-LM evaluation
1. Confirm supported LiteRT-LM Android/iOS integration and device-specific backend support.
2. Evaluate only a model/artifact format supported by Google's runtime.
3. Keep it as a separately installed optional backend.
4. Compare identical prompts and output settings against the GGUF baseline.
5. Only expose it to users if it offers a measurable benefit and acceptable memory/stability.

## Benchmark acceptance criteria

Record device model, SoC, RAM, OS, app build, model checksum, model quantization, context length, thread/backend settings, and thermal state.

Measure at minimum:
- cold model-load time and warm model-load time;
- time to first token;
- prompt processing tokens/second;
- generation tokens/second;
- peak process memory and model resident memory;
- battery/thermal behaviour over repeated runs;
- crash rate and output parity on a fixed prompt suite.

Run repeated trials and report medians and spread. A backend is not a win based on a single run or a vendor benchmark on a different device.

## Immediate decision

Do not change the production dependency yet. First prove the 0.13.0-rc.13 package can build and preserve current app behaviour in isolation. Then extract the backend-neutral session boundary while keeping llama.rn as the default GGUF runtime.
