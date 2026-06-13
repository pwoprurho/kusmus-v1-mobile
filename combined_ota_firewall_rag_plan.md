# Combined Implementation Steps: RAG, OTA, & Governance Firewall

This document details the step-by-step implementation checklist to deliver the top priorities for Kusmus AI: Fully Offline Document RAG, Over-The-Air (OTA) Updates, and the Enterprise/Government Governance Firewall.

---

## Phase 1: Fully Offline Document RAG (Local Tutor)

- [ ] **Step 1: Install Document Picker and Text Extractors**
  - Install `react-native-document-picker` for file selection.
  - Implement a native bridge for PDF text parsing (using Apple PDFKit on iOS and Android's native `PdfRenderer` or `PdfBox-Android` helper).
- [ ] **Step 2: Database Schema (WatermelonDB)**
  - Add `document_chunks` table to local SQLite via WatermelonDB.
  - Fields: `id`, `document_name`, `chunk_index`, `content_text`, `embedding_vector` (serialized float array).
- [ ] **Step 3: Text Chunking Utility**
  - Implement a sliding window chunking algorithm (e.g., 500 characters with 100-character overlap) in JS/TS.
- [ ] **Step 4: Local Embedding Generation (`llama.rn`)**
  - Feed chunks into the `llama.rn` local context initialized with a lightweight embeddings model (e.g., `all-MiniLM-L6-v2.gguf`).
  - Generate and store vectors in the database.
- [ ] **Step 5: Semantic Retrieval Engine**
  - Implement cosine-similarity search in JS/TS over the local database table to retrieve the top 3 matching chunks for any user prompt.
  - Prepend these chunks to the LLM prompt.

---

## Phase 2: Over-The-Air (OTA) Updates

- [ ] **Step 1: Integrate CodePush Dependency**
  - Add `react-native-code-push` package to `package.json`.
- [ ] **Step 2: Configure Android Native Files**
  - Update `android/app/build.gradle` and `MainApplication.kt` to delegate bundle loading to CodePush.
- [ ] **Step 3: Configure iOS Native Files**
  - Update `AppDelegate.swift` to load the main bundle via CodePush in release configuration.
- [ ] **Step 4: JavaScript Wrap**
  - Wrap the root element in `App.tsx` with CodePush HOC for silent background synchronization on app resume.

---

## Phase 3: Cryptographically Secure Governance Firewall

- [ ] **Step 1: Create Native Firewall Core**
  - Create `NativeFirewallModule.kt` (Android) and `NativeFirewallModule.swift` (iOS).
- [ ] **Step 2: Obfuscation & Dynamic Keys**
  - Retrieve dynamic decryption keys from Keystore/Keychain using App Attest / SafetyNet integrity checks.
  - Store safety blocklists as AES-256 encrypted assets inside the binary.
- [ ] **Step 3: Intercept & Redact**
  - Hook into the outgoing chat dispatch pipeline. Run prompt evaluation in native code and return blocked status or redacted query before it reaches `llama.rn`.
  - Block prompt if it contains prohibited topics when in "Public" mode; bypass evaluation when in authenticated "Enterprise/Government" mode.
