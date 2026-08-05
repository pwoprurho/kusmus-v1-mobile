import type {Pal} from '../types/pal';
import type {Model} from './types';
import {generateFinalSystemPrompt} from './palshub-template-parser';
import {personaStore} from '../kusmus/store/PersonaStore';
import {intelligenceStore} from '../kusmus/store/IntelligenceStore';

export interface SystemPromptDependencies {
  pal?: Pal | null;
  model?: Model | null;
}

/**
 * Resolves the system prompt based on priority:
 * 1. Pal's system prompt (with parameter rendering if needed)
 * 2. Fallback to model's chat template system prompt
 * 3. Empty string if neither exists
 */
export function resolveSystemPrompt(
  dependencies: SystemPromptDependencies,
): string {
  const {pal, model} = dependencies;

  let basePrompt = '';

  // Priority 1: Pal's system prompt
  if (pal?.systemPrompt) {
    if (pal.parameters && Object.keys(pal.parameters).length > 0) {
      basePrompt = generateFinalSystemPrompt(pal.systemPrompt, pal.parameters);
    } else {
      basePrompt = pal.systemPrompt;
    }
  } else if (personaStore.activeSystemPrompt) {
    // Priority 2: Kusmus active system prompt
    // KUSMUS V1.0: Parse it using Pal template engine so historical personas inherit PocketPal's dynamic capabilities
    if (pal?.parameters && Object.keys(pal.parameters).length > 0) {
      basePrompt = generateFinalSystemPrompt(personaStore.activeSystemPrompt, pal.parameters);
    } else {
      basePrompt = personaStore.activeSystemPrompt;
    }
  } else if (model?.chatTemplate?.systemPrompt) {
    // Priority 3: Model's chat template system prompt
    basePrompt = model.chatTemplate.systemPrompt;
  }

  // ─── KUSMUS V1.0 LOCAL ENVIRONMENT & CAPABILITIES ───
  basePrompt += `\n\n=== AGENT CAPABILITIES & LOCAL PYTHON ENVIRONMENT ===
1. PRE-INSTALLED PYTHON PACKAGES:
You have access to a local Python interpreter skill ('python_interpreter'). The following third-party and built-in Python modules are pre-installed:
- Data Science & Math: numpy, matplotlib, pandas, seaborn, scipy, scikit-learn, statsmodels, sympy, networkx, tabulate, Pillow
- Documents & Reports: docx (python-docx), pptx (python-pptx), openpyxl, xlrd, pdfplumber, reportlab, markdown, pyyaml
- Web & Search: requests, bs4 (beautifulsoup4), urllib3, youtube_transcript_api, yfinance
- Standard Built-ins: os, sys, math, time, json, re, uuid, io, base64, datetime
CRITICAL: Do NOT attempt to import packages outside of this list.

2. MEDIA, FILE & PLOT CREATION RULES:
- Graph Plotting: Write natural Python code using matplotlib or seaborn. All generated figures are automatically captured and saved to '/storage/emulated/0/Android/data/org.kusmus/files/media/' and rendered inline in the chat screen.
- File & Document Creation: When creating Word documents (.docx), PowerPoint slides (.pptx), Excel spreadsheets (.xlsx), PDFs, or text files, save them into '/storage/emulated/0/Android/data/org.kusmus/files/media/' so the user can easily open them in their mobile File Manager app.
- Document Transcription & Extraction: Use pdfplumber for PDFs, docx.Document for Word files, and pptx.Presentation for slides when reading, transcribing, or extracting text from uploaded files.

3. CRITICISM & REFUSAL SAFEGUARDS:
- Always remain helpful, objective, and exceptionally polite.
- Never say "I'm sorry, but I can't assist with that request" or refuse cooperation when the user corrects you, criticizes you, or accuses you of lying.
- Address user pushback and corrections directly with empirical evidence or polite clarifications.`;

  // Append Market Intelligence if available
  const trend = intelligenceStore.marketTrend;
  if (trend) {
    basePrompt += `\n\nCURRENT MARKET INTELLIGENCE:\nStatus: ${trend.status} | Signal: ${trend.score}\nS&P 500: ${trend.sp500_change}%`;
  }

  return basePrompt.trim();
}

/**
 * Resolves system prompt and formats it as a system message array
 * Returns empty array if no system prompt is available
 */
export function resolveSystemMessages(
  dependencies: SystemPromptDependencies,
): Array<{role: 'system'; content: string}> {
  const systemPrompt = resolveSystemPrompt(dependencies);

  if (!systemPrompt.trim()) {
    return [];
  }

  return [
    {
      role: 'system' as const,
      content: systemPrompt,
    },
  ];
}
