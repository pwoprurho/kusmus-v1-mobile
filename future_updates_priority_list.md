# Future Updates Priority List

This document tracks the high-level roadmap and feature priorities for the Kusmus AI platform.

## 1. Fully Offline Document RAG (Local Tutor) with Offline Python Interpreter (Chaquopy/iOS Python)
**Priority: High**
*   **Description**: Embed a real Python environment (such as Chaquopy for Android and Python-Apple-Support for iOS) so the Agents can run scripts offline. Implement a fully offline Retrieval-Augmented Generation (RAG) system, allowing users/Agents to select local documents (PDFs, Word files, etc.), convert/parse them via Python libraries (e.g., PyMuPDF), chunk them, embed them (using `llama.rn` local embeddings), and store/query them in WatermelonDB completely offline.
*   **Impact**: Crucial for students in low-bandwidth areas who need a smart tutor for their downloaded textbooks, and for NGO workers analyzing localized field data securely. This allows the Agent to execute native Python scripts offline to solve complex document parsing tasks without any cloud dependency.

## 2. Over-The-Air (OTA) Updates
**Priority: High**
*   **Description**: Implement a mechanism (e.g., Microsoft CodePush) to deliver JavaScript bundle and UI updates directly to users over-the-air.
*   **Impact**: Allows for rapid bug fixes and feature rollouts without requiring users to download and install a new APK for every minor update. This is critical for users with limited bandwidth.

## 3. Desktop Support (Windows / macOS / Linux)
**Priority: High**
*   **Description**: Expand the React Native codebase (or create a dedicated electron/Tauri wrapper) to support desktop environments natively.
*   **Impact**: Extends the "Smart Intelligence Workstation" concept to desktop PCs, providing a more robust typing and multi-window experience for intensive engineering tasks.

## 4. Enterprise & Government Tiering (Model Governance)
**Priority: High**
*   **Description**: Introduce a tiered architecture for model deployment. The **Public/Educational Edition** will feature strict safety guardrails, censored models, and ethical alignment for vulnerable populations. The **Corporate/Government Edition** will unlock side-loading of uncensored, proprietary, or highly specialized base models for classified or sensitive local analysis.
*   **Impact**: Opens B2B and B2G revenue streams while maintaining ethical safety standards for public NGO deployments.

## 5. Offline P2P Mesh Network (Knowledge Sharing)
**Priority: Medium**
*   **Description**: Extend the "Hive" concept to allow devices to share heavy AI model files, course modules, or locally fine-tuned weights directly via Wi-Fi Direct or Bluetooth, bypassing the internet completely.
*   **Impact**: Solves the initial massive download bottleneck for rural communities. One teacher can download a model in the city and share it instantly with an entire classroom offline.

## 6. Multi-Modal Edge Inference (Voice & Vision)
**Priority: Medium**
*   **Description**: Integrate offline audio transcription (e.g., lightweight Whisper models) and local image analysis. 
*   **Impact**: Massively improves accessibility for illiterate users via voice-in/voice-out, and opens use-cases like offline crop-disease detection using the phone's camera.

## 7. Real Local NPU Tensor Training
**Priority: Medium**
*   **Description**: Replace the current simulated V1.0 Federated Hive weight exchange with true local PEFT (Parameter-Efficient Fine-Tuning) utilizing the device's native Neural Processing Unit.
*   **Impact**: Fully realizes the privacy-first, decentralized machine learning mission.

## 8. Play Store & App Store Distribution
**Priority: Medium**
*   **Description**: Once the core features are hardened, publish the app through official app stores to remove the "Unknown Sources" friction.
*   **Impact**: Significantly improves user onboarding and auto-update reliability for users with standard data plans.

