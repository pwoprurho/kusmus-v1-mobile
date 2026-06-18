# Fix Plan for Screen Capture and Related Issues

## Overview
This document outlines a concrete step‑by‑step plan to resolve the remaining problems in the **PocketPal** codebase, focusing on the screen‑capture feature, native module integration, permission handling, UI flow, testing, and documentation.

---

## Issues Summary
| # | Issue | Area | Impact |
|---|-------|------|--------|
| 1 | Placeholder methods in `ScreenControlService.ts` | TypeScript service layer | No actual screen capture functionality. |
| 2 | Missing Android native module implementation (`ScreenShareModule.kt`) | Kotlin/Java bridge | Calls from JS never reach native code. |
| 3 | Missing iOS native module (ReplayKit) | Swift/Obj‑C bridge | iOS builds lack screen‑capture capability. |
| 4 | Permission declarations (Android `AndroidManifest.xml`, iOS `Info.plist`) | Platform config | OS will block capture, leading to crashes/failure. |
| 5 | No UI trigger for screen sharing | React Native UI | Users cannot start/stop sharing. |
| 6 | No tests for the new native modules/UI flow | Jest/Detox | Regression risk, no CI verification. |
| 7 | README/documentation does not cover screen‑share setup | Project docs | New developers miss required steps. |
| 8 | Potential lint/TS warnings after changes | Linter/TS compiler | CI could fail on warnings. |

---

## Implementation Steps
### 1️⃣ Implement `ScreenControlService` methods
1. Replace placeholder `startScreenShare` and `stopScreenShare` with concrete calls to `react-native-webrtc`:
   ```ts
   import { mediaDevices } from 'react-native-webrtc';
   ...
   async startScreenShare() {
     const stream = await mediaDevices.getDisplayMedia({ video: true, audio: true });
     // Store stream, emit event, hook into UI
   }
   async stopScreenShare() {
     // Stop all tracks and clean up
   }
   ```
2. Export the service as a singleton for easy import.

### 2️⃣ Android Native Module (`ScreenShareModule.kt`)
1. **Create a ReactPackage** (`ScreenSharePackage.kt`) that registers `ScreenShareModule`.
2. In `ScreenShareModule.kt`:
   - Implement `@ReactMethod fun startCapture(promise: Promise)` using `MediaProjectionManager` to request a capture intent.
   - Implement `@ReactMethod fun stopCapture(promise: Promise)` to release the `VirtualDisplay`.
   - Use a `ResultReceiver`/callback to send the captured `Surface` back to JavaScript via `EventEmitter`.
3. Add the package to `MainApplication.java` (`new ScreenSharePackage()`).
4. Update Gradle (`minSdkVersion >= 21`).

### 3️⃣ iOS Native Module (ReplayKit)
1. Add `ScreenShareModule.swift` conforming to `RCTBridgeModule`.
2. Implement `startCapture` using `RPScreenRecorder.shared().startCapture(handler:completionHandler:)`.
3. Implement `stopCapture` using `RPScreenRecorder.shared().stopCapture(handler:)`.
4. Expose events for `onCaptureStarted` / `onCaptureStopped`.
5. Add the module to the `Podfile` and run `pod install`.

### 4️⃣ Permissions
- **Android (`android/app/src/main/AndroidManifest.xml`):**
  ```xml
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE"/>
  <uses-permission android:name="android.permission.RECORD_AUDIO"/>
  <uses-permission android:name="android.permission.CAPTURE_VIDEO_OUTPUT"/> <!-- for MediaProjection -->
  ```
- **iOS (`Info.plist`):**
  ```xml
  <key>NSCameraUsageDescription</key><string>Screen sharing requires camera access.</string>
  <key>NSMicrophoneUsageDescription</key><string>Screen sharing records audio.</string>
  <key>NSAppleMusicUsageDescription</key><string>Needed for ReplayKit.</string>
  ```
- Add runtime permission request code in a new helper (`PermissionsHelper.ts`).

### 5️⃣ UI Integration
1. Create a **ScreenShareButton** component (`src/components/ScreenShareButton.tsx`).
2. Hook it to `ScreenControlService.startScreenShare` / `stopScreenShare`.
3. Show visual feedback (e.g., a red border, toast) while sharing.
4. Add the button to the main app screen (e.g., HomeScreen).

### 6️⃣ Testing
- **Unit tests** (`__tests__/ScreenControlService.test.ts`):
  - Mock `react-native-webrtc` and native module (`NativeModules.ScreenShareModule`).
  - Verify that `startScreenShare` resolves to a stream and `stopScreenShare` cleans up.
- **Integration/Detox tests**:
  - Simulate button tap, check that native bridge methods are called.
  - Mock Android/iOS permission dialogs to auto‑grant.
- Update Jest config to include the new mocks (similar to existing `jest/setup.ts`).

### 7️⃣ Documentation
- Add a **“Screen Capture Setup”** section in `README.md` covering:
  - Android Manifest changes.
  - iOS `Info.plist` entries.
  - How to run the app on each platform.
  - UI usage instructions.
- Document the exported JS API (`ScreenControlService`) and expected lifecycle.

### 8️⃣ Lint & TypeScript Validation
- Run `npm run lint` after changes; fix any unused imports or type errors.
- Ensure `tsc --noEmit` passes cleanly.

---

## Timeline (Estimated Effort)
| Day | Tasks |
|-----|-------|
| **Day 1** | Implement `ScreenControlService` and add UI button (frontend). |
| **Day 2** | Android native module (`ScreenShareModule.kt` + package) and permission updates. |
| **Day 3** | iOS native module (`ScreenShareModule.swift`) and permission updates. |
| **Day 4** | Write unit & Detox tests, add Jest mocks. |
| **Day 5** | Update README, run full lint/TS validation, final QA. |
| **Day 6** | Bug‑fix buffer, merge to `main` branch. |

---

## Verification & Acceptance Criteria
1. **Functional** – Pressing the “Start Sharing” button opens the system screen‑capture UI and returns a live video stream that can be displayed in a `<RTCView>` component.
2. **Platform** – Works on Android 8+ and iOS 12+ with required permissions granted automatically.
3. **Tests** – All Jest tests pass (`npm test`), and Detox e2e suite reports 0 failures.
4. **Build** – `npx tsc --noEmit` shows no errors; `npm run lint` shows 0 warnings.
5. **Documentation** – README contains clear setup steps; new API is documented.
6. **Code Review** – No leftover placeholder code, all imports used, and CI passes.

---

*Prepared for immediate implementation.*
