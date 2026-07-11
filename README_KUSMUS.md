# KUSMUS V1.0 — The Sovereign AI Platform

**KUSMUS** (Knowledge-Unified Sovereign Multi-User System) is a hybrid agentic AI platform designed for privacy-first, high-performance intelligence. It combines a mobile-first interface with a powerful, self-improving **Sovereign Node** backend.

---

## 1. Core Architecture

KUSMUS operates on a **Decentralized Agentic Loop**:

- **PocketPal Mobile (Frontend)**: A React Native application managing the UI, local state (MobX), and hardware-level intents (WhatsApp, Maps, etc.).
- **Sovereign Node (Backend)**: A high-performance Python environment (Flask/FastAPI) that handles heavy computation, dynamic code execution, and linguistic curation.
- **Kushub Registry**: An OpenClaw-compliant schema system that defines the AI's skills and tool-calling capabilities.

---

## 2. The Elite 7 Model Registry

The "Brain" of KUSMUS consists of seven specialized AI models, each fine-tuned for a distinct corporate or creative role:

1. **Executive (Llama 3.2 1B)**: Intent routing and native tool-use.
2. **Speedster (SmolLM2 1.7B)**: Ultra-fast summarization.
3. **Strategist (Llama 3.2 3B)**: Business and market analysis.
4. **Analyst (Phi-4 Mini)**: Math, logic, and code generation.
5. **Creative (Gemma 4 E4B)**: Nigerian context and multi-tone branding.
6. **Conversational (Ministral 3B)**: Natural dialogue and empathy.
7. **Corporate (IBM Granite 3.0)**: Structured data and compliance.

---

## 3. Autonomous Learning Loop (The "Kus_org" Logic)

KUSMUS is designed to improve itself without human intervention through four primary ingestion channels:

### A. Linguistic Sovereignty

Using the **Linguistic Learning Engine**, the AI audits raw audio/caption pairs. It identifies mismatches and curates a "Gold Standard" dataset (saved to `TTS_GOLD.csv`) to fine-tune its own TTS voices.

### B. Knowledge Ingestion (Scraping)

The **Sovereign Knowledge Scraper** recursively walks through local folders, ingesting `.md`, `.txt`, and `.py` files into a local **Qdrant Vector Database**.

### C. Airtight Web Research

The **Web Researcher** performs "Single-Purpose Research Sprints." It fetches online documentation, audits it via the curation engine, and severing the internet connection immediately after ingestion to remain "airtight."

### D. Environmental Evolution

The Python environment is **self-healing**. When the AI "learns" a new script from its vault that requires a missing library, it autonomously executes `pip install` to upgrade its own capabilities.

---

## 4. Federated Hive & Proprietary Harvesting

KUSMUS utilizes the **GSP Protocol** (Global Sovereignty Protocol) for federated intelligence:

- **Hive Sync**: Nodes exchange mathematical weight updates (not raw data) to improve the global model.
- **Hive Harvester**: A proprietary KUSMUS service that captures every weight update from the Hive and stores it in the **Proprietary Vault** for the future training of the "Kusmus Omni-AI."

---

## 5. Technical Stack

- **Mobile**: React Native, MobX, axios, react-native-fs.
- **Backend**: Python 3.13, Flask, FastAPI, Uvicorn.
- **Memory**: Qdrant (Vector DB), SQLAlchemy (Metadata).
- **AI Infrastructure**: google-generativeai (Gemini), GGUF (Local Llama.cpp).
- **Communication**: WebSockets (Real-time), REST API (Stateless).

---

## 6. Project Directory Map

- `/pocketpal-ai`: The mobile application codebase.
- `/Kusmus`: The Sovereign Node backend and skill runners.
- `/Kus_org`: The linguistic curation and synthetic data factory.
- `/AgentKusmus`: The real-time agentic bridge for voice/video.

---

## 7. Recent Achievements & Iterations

The platform has recently completed several critical product iterations to refine user onboarding and interface controls:

- **Consolidated RAG Document Ingestion**: Removed RAG file uploads from the Kushub Skills screen, delegating all document uploads exclusively to the chat interface's `+` (attachment) menu to streamline RAG memory indexing.
- **Dynamic Prompt Suggestions**: Replaced the utility command bar buttons at the top of the chat input with scrollable prompt suggestions (e.g., system health check, offline RAG mechanics, local model capabilities).
- **Interactive Onboarding Tutorial**: Introduced a premium step-by-step interactive onboarding tutorial flow for first-time users. Users are guided through selecting a Pal/Brain Hub model, uploading an offline document via the chat's `+` button, and enabling sovereign device companions.
- **Build & Dependency Compatibility**: Resolved build challenges across both platforms, including patching `react-native-code-push` for compatibility with React Native 0.82 (replacing `ChoreographerCompat` with `android.view.Choreographer.FrameCallback`), adjusting Swift Sendable concurrency protocols on iOS, and migrating Chaquopy Python requirements from compiled C-extension `PyMuPDF` to pure-Python `pypdf`.

---

_“Intelligence is not a concordance; it is a Sovereign Asset.”_
© 2026 KUSMUS Organisation. All Rights Reserved.
