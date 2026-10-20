/**
 * KUSMUS V1.0 — Kushub Skills Registry
 * OpenClaw-compliant JSON schema wrappers for Kushub Python scripts.
 */

export interface KushubSkill {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  version: string;
  source: string; // repo path
  schema: KusHubSchema;
  isInstalled: boolean;
}

export interface KusHubSchema {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, SchemaProperty>;
    required: string[];
  };
  returns: {
    type: string;
    description: string;
  };
}

interface SchemaProperty {
  type: string;
  description: string;
  enum?: string[];
  default?: any;
  minimum?: number;
  maximum?: number;
  items?: {type: string};
}

// ─── Skill Definitions ───────────────────────────────────

export const KUSHUB_SKILLS: KushubSkill[] = [
  {
    id: 'python_interpreter',
    name: 'Python Interpreter',
    category: 'Native',
    description: 'Execute dynamic Python code blocks locally via Chaquopy.',
    icon: '🐍',
    version: '1.0.0',
    source: 'native/python',
    isInstalled: true,
    schema: {
      name: 'python_interpreter',
      description: 'Execute dynamic Python code',
      parameters: {
        type: 'object',
        properties: {
          code: {type: 'string', description: 'Python code to execute'},
        },
        required: ['code'],
      },
      returns: {type: 'object', description: 'Execution output, errors, and images'},
    },
  },
  {
    id: 'lookie_vision',
    name: 'Lookie Vision & Camera OCR',
    category: 'Vision',
    description: 'Capture real-time camera frames or snapshots for VLM scene analysis and optical character recognition (OCR).',
    icon: '👁️',
    version: '1.0.0',
    source: 'native/camera',
    isInstalled: true,
    schema: {
      name: 'lookie_vision',
      description: 'Analyze live camera feed or run OCR text extraction',
      parameters: {
        type: 'object',
        properties: {
          mode: {
            type: 'string',
            enum: ['ocr', 'describe', 'stream'],
            description: 'Vision mode: ocr (text extraction), describe (scene description), or stream (continuous feed)',
          },
          prompt: {
            type: 'string',
            description: 'Custom question or instruction for the vision model',
          },
        },
        required: ['mode'],
      },
      returns: {
        type: 'object',
        description: 'Extracted text or scene description result',
      },
    },
  },
  {
    id: 'linguistic_learning',
    name: 'Linguistic Learning Engine',
    category: 'Intelligence',
    description:
      'Autonomous linguistic data curation. Audits audio/caption pairs to build high-fidelity TTS datasets using Kus_org logic.',
    icon: '🗣️',
    version: '1.0.0',
    source: 'kus_org/curation',
    isInstalled: true,
    schema: {
      name: 'linguistic_learning',
      description: 'Start a linguistic curation batch for a specific language',
      parameters: {
        type: 'object',
        properties: {
          language: {
            type: 'string',
            description: 'Language ID (e.g. en-NG, pcm, yo)',
            enum: ['en-NG', 'pcm', 'yo', 'ha', 'ig'],
          },
          batch_size: {
            type: 'number',
            description: 'Number of samples to audit in this batch',
            default: 10,
          },
        },
        required: ['language'],
      },
      returns: {
        type: 'object',
        description: 'Status of the curation batch',
      },
    },
  },
  {
    id: 'kusmus_omni',
    name: 'KUSMUS Omni-Tool',
    category: 'System',
    description:
      'Proprietary AI capability layer. Integrates multi-modal tools including Python, Batch, MCP, and hardware communication (Bluetooth, WiFi, Satellite).',
    icon: '🔋',
    version: '2.0.0 (Concept)',
    source: 'proprietary/omni',
    isInstalled: true,
    schema: {
      name: 'kusmus_omni_execute',
      description: 'Execute a command using one of the Omni-Tool protocols',
      parameters: {
        type: 'object',
        properties: {
          protocol: {
            type: 'string',
            enum: [
              'python',
              'batch',
              'mcp',
              'api',
              'websockets',
              'bluetooth',
              'wifi',
              'satellite',
            ],
            description: 'The communication or execution protocol to use',
          },
          command: {
            type: 'string',
            description: 'The specific command or data package to transmit',
          },
          params: {
            type: 'object',
            description: 'Additional parameters for the specific protocol',
          },
        },
        required: ['protocol', 'command'],
      },
      returns: {
        type: 'object',
        description: 'Result of the omni-tool execution',
      },
    },
  },
  {
    id: 'web_search',
    name: 'Web Search API',
    category: 'Research',
    description: 'Searches the web using Python (e.g. duckduckgo_search) to return relevant links and snippets.',
    icon: '🔍',
    version: '1.0.0',
    source: 'native/python',
    isInstalled: true,
    schema: {
      name: 'web_search',
      description: 'Search the web for real-time information.',
      parameters: {
        type: 'object',
        properties: {
          query: {type: 'string', description: 'The search query'},
          num_results: {type: 'number', description: 'Number of results to return (default 5)', default: 5},
        },
        required: ['query'],
      },
      returns: {type: 'object', description: 'Array of search results with titles, links, and snippets'},
    },
  },
  {
    id: 'web_scraper',
    name: 'Web Scraper',
    category: 'Research',
    description: 'Extracts structured text data from a specific URL using Python requests and BeautifulSoup.',
    icon: '📄',
    version: '1.0.0',
    source: 'native/python',
    isInstalled: true,
    schema: {
      name: 'web_scraper',
      description: 'Scrape readable text from a URL',
      parameters: {
        type: 'object',
        properties: {
          url: {type: 'string', description: 'The URL to scrape'},
        },
        required: ['url'],
      },
      returns: {type: 'string', description: 'The scraped text content'},
    },
  },
  {
    id: 'web_crawler',
    name: 'Web Crawler',
    category: 'Research',
    description: 'Crawls a domain to map out interconnected links and extract a structured site map.',
    icon: '🕸️',
    version: '1.0.0',
    source: 'native/python',
    isInstalled: true,
    schema: {
      name: 'web_crawler',
      description: 'Crawl a domain to find internal links and page titles.',
      parameters: {
        type: 'object',
        properties: {
          start_url: {type: 'string', description: 'The starting URL of the domain to crawl'},
          max_depth: {type: 'number', description: 'Maximum link depth to crawl', default: 2},
        },
        required: ['start_url'],
      },
      returns: {type: 'object', description: 'Structured map of discovered links'},
    },
  },
  {
    id: 'website_cloner',
    name: 'Website Cloner & Offline Mirror',
    category: 'Research',
    description: 'Recursively clones and mirrors website files (HTML, CSS stylesheets, JavaScript, images, and fonts) locally for offline browsing and analysis.',
    icon: '💾',
    version: '1.0.0',
    source: 'native/python',
    isInstalled: true,
    schema: {
      name: 'website_cloner',
      description: 'Clone and mirror website files locally for offline viewing',
      parameters: {
        type: 'object',
        properties: {
          url: {type: 'string', description: 'The website URL to clone/mirror'},
          max_pages: {type: 'number', description: 'Maximum internal pages to mirror (default 3)', default: 3},
          download_assets: {type: 'boolean', description: 'Whether to download images, CSS, and JS files', default: true},
        },
        required: ['url'],
      },
      returns: {type: 'object', description: 'Mirroring summary including local path to index.html, pages cloned, and assets saved'},
    },
  },
  {
    id: 'website_extractor',
    name: 'Website Information Extractor',
    category: 'Research',
    description: 'Extracts targeted data, articles, structured tables, contact details, or key information from a website or web page.',
    icon: '📊',
    version: '1.0.0',
    source: 'native/python',
    isInstalled: true,
    schema: {
      name: 'website_extractor',
      description: 'Extract specified structured information or clean content from a website',
      parameters: {
        type: 'object',
        properties: {
          url: {type: 'string', description: 'The URL to extract information from'},
          query: {type: 'string', description: 'Target information, field names, or specific question to extract (optional)'},
          format: {
            type: 'string',
            enum: ['markdown', 'json', 'text'],
            description: 'Output format: markdown, json, or text (default markdown)',
            default: 'markdown',
          },
        },
        required: ['url'],
      },
      returns: {type: 'object', description: 'Extracted content, headings, structured fields, or clean markdown'},
    },
  },
  {
    id: 'knowledge_ingestion',
    name: 'Sovereign Knowledge Scraper',
    category: 'Intelligence',
    description:
      'Recursively scrapes folders to learn from documentation. Automatically updates the Python environment via pip if missing dependencies are detected.',
    icon: '📚',
    version: '1.0.0',
    source: 'kusmus/ingestion',
    isInstalled: true,
    schema: {
      name: 'ingest_knowledge_folder',
      description:
        'Scrape a local folder to ingest documentation and update environment',
      parameters: {
        type: 'object',
        properties: {
          folder_path: {
            type: 'string',
            description: 'The absolute path to the folder to scrape',
          },
          auto_install: {
            type: 'boolean',
            description:
              'Whether to automatically run pip install for missing libraries',
            default: true,
          },
        },
        required: ['folder_path'],
      },
      returns: {
        type: 'object',
        description: 'Summary of learned files and environmental updates',
      },
    },
  },
  {
    id: 'web_research',
    name: 'Airtight Web Researcher',
    category: 'Intelligence',
    description:
      'Perform a single-purpose research sprint on the internet. Fetches documentation, audits it via Kus_org, and ingests it into local vault. Airtight security—connection is severed immediately after.',
    icon: '🌐',
    version: '1.0.0',
    source: 'kusmus/research',
    isInstalled: true,
    schema: {
      name: 'research_web_topic',
      description: 'Search and learn from specific web documentation',
      parameters: {
        type: 'object',
        properties: {
          topic: {
            type: 'string',
            description: 'The topic or technology to learn about',
          },
          target_urls: {
            type: 'array',
            items: {type: 'string'},
            description: 'Specific documentation URLs to learn from',
          },
        },
        required: ['topic'],
      },
      returns: {
        type: 'object',
        description: 'Summary of the research sprint and learned concepts',
      },
    },
  },
  {
    id: 'tool_factory',
    name: 'Kushub Tool Factory',
    category: 'Intelligence',
    description:
      'Autonomous tool creation engine. Uses Qwen/Analyst to write, test, and register new Python-based skills into the Kushub Registry.',
    icon: '🛠️',
    version: '1.0.0',
    source: 'kusmus/factory',
    isInstalled: true,
    schema: {
      name: 'create_custom_tool',
      description:
        'Generate and register a new Python tool based on user requirements',
      parameters: {
        type: 'object',
        properties: {
          tool_name: {
            type: 'string',
            description: 'Human-readable name for the new tool',
          },
          requirements: {
            type: 'string',
            description: 'Detailed description of what the tool should do',
          },
          category: {
            type: 'string',
            description: 'The category to place the tool in',
            default: 'Custom',
          },
        },
        required: ['tool_name', 'requirements'],
      },
      returns: {
        type: 'object',
        description: 'Status of the tool creation and registration',
      },
    },
  },
  {
    id: 'pdf_rag_ingest',
    name: 'Sovereign PDF RAG Reader',
    category: 'Intelligence',
    description:
      'Point to a local folder or upload a PDF to extract knowledge chunks and execute RAG search for the SLM model.',
    icon: '📄',
    version: '1.0.0',
    source: 'kusmus/rag',
    isInstalled: true,
    schema: {
      name: 'pdf_rag_ingest',
      description: 'Ingest PDF documents from a folder or file path and query them',
      parameters: {
        type: 'object',
        properties: {
          folder_path: {
            type: 'string',
            description: 'Absolute path to folder containing PDFs',
          },
          file_uri: {
            type: 'string',
            description: 'Direct file URI of uploaded PDF',
          },
          query: {
            type: 'string',
            description: 'The search query or student question',
          },
        },
        required: ['query'],
      },
      returns: {
        type: 'object',
        description: 'Relevant search context retrieved from the PDFs',
      },
    },
  },
  {
    id: 'image_ocr_extract',
    name: 'Sovereign Image OCR Reader',
    category: 'Intelligence',
    description:
      'Extract printed or handwritten text from uploaded images/screenshots and feed it to the specialist.',
    icon: '📷',
    version: '1.0.0',
    source: 'kusmus/ocr',
    isInstalled: true,
    schema: {
      name: 'image_ocr_extract',
      description: 'Run OCR extraction on an image file path',
      parameters: {
        type: 'object',
        properties: {
          image_uri: {
            type: 'string',
            description: 'The local URI or path to the image file',
          },
        },
        required: ['image_uri'],
      },
      returns: {
        type: 'object',
        description: 'Extracted raw text content',
      },
    },
  },
  {
    id: 'voice_cloning_profile',
    name: 'Sovereign Voice Cloner',
    category: 'Intelligence',
    description:
      'Clone reference voice style vectors from short audio clips to customize the TTS engine voice profile.',
    icon: '🗣️',
    version: '1.0.0',
    source: 'kusmus/cloner',
    isInstalled: true,
    schema: {
      name: 'clone_user_voice',
      description: 'Load an audio reference file and generate a voice cloning profile',
      parameters: {
        type: 'object',
        properties: {
          audio_uri: {
            type: 'string',
            description: 'Path to user recorded audio file (WAV format)',
          },
          voice_name: {
            type: 'string',
            description: 'Desired display name for the cloned voice',
          },
        },
        required: ['audio_uri', 'voice_name'],
      },
      returns: {
        type: 'object',
        description: 'Status of cloning profile output',
      },
    },
  },
  {
    id: 'moslab',
    name: 'Mobile Science Laboratory',
    category: 'Intelligence',
    description:
      'Improvise hands-on science labs using common household items and smartphone sensors. Generates ELI5 science blueprints.',
    icon: '🔬',
    version: '1.0.0',
    source: 'kusmus/moslab',
    isInstalled: true,
    schema: {
      name: 'get_moslab_experiment',
      description: 'Generate or guide a science experiment based on a scientific topic',
      parameters: {
        type: 'object',
        properties: {
          topic: {
            type: 'string',
            description: 'The science topic/principle (e.g. Gravity, Friction, Magnetism, Sound, Capillarity)',
          },
        },
        required: ['topic'],
      },
      returns: {
        type: 'object',
        description: 'Complete experiment blueprint and sensor instructions',
      },
    },
  },
  {
    id: 'agenda_calendar',
    name: 'Agenda Sentinel (Calendar)',
    category: 'System',
    description: 'Query, list, create, or delete events on the native device calendar and get daily agenda briefings.',
    icon: '📅',
    version: '1.0.0',
    source: 'native/calendar',
    isInstalled: true,
    schema: {
      name: 'agenda_calendar',
      description: 'Interact with device calendar: list events, create new appointments/meetings, delete events, or request a schedule briefing',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list', 'create', 'delete', 'briefing'],
            description: 'Action to perform: list, create, delete, or briefing',
            default: 'list',
          },
          title: {type: 'string', description: 'Event title / summary'},
          startDate: {type: 'string', description: 'Event start time in ISO 8601 format (e.g. 2026-10-21T09:00:00.000Z)'},
          endDate: {type: 'string', description: 'Event end time in ISO 8601 format'},
          location: {type: 'string', description: 'Physical or virtual location'},
          notes: {type: 'string', description: 'Notes or agenda details'},
          eventId: {type: 'string', description: 'Unique ID of calendar event to delete'},
        },
        required: ['action'],
      },
      returns: {type: 'string', description: 'Result or formatted list of calendar events'},
    },
  },
  {
    id: 'device_alarm',
    name: 'Device Alarm & Timer',
    category: 'System',
    description: 'Set device wake-up alarms, start countdown timers, or display clock alarms.',
    icon: '⏰',
    version: '1.0.0',
    source: 'native/alarm',
    isInstalled: true,
    schema: {
      name: 'device_alarm',
      description: 'Check next scheduled alarm, view alarms, schedule a wake-up alarm, or start a countdown timer on the device',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['get_next_alarm', 'show_alarms', 'set_alarm', 'set_timer'],
            description: 'Action: get_next_alarm (to query when next alarm is due), show_alarms, set_alarm, or set_timer',
            default: 'get_next_alarm',
          },
          hour: {type: 'number', minimum: 0, maximum: 23, description: 'Hour of the alarm (0-23 in 24h format)'},
          minutes: {type: 'number', minimum: 0, maximum: 59, description: 'Minute of the alarm (0-59)'},
          message: {type: 'string', description: 'Label or reminder note for the alarm/timer'},
          seconds: {type: 'number', description: 'Duration in seconds for countdown timer'},
          skipUi: {type: 'boolean', description: 'Set true to schedule without opening clock UI'},
        },
        required: ['action'],
      },
      returns: {type: 'string', description: 'Confirmation message'},
    },
  },
];

/**
 * Get a skill by ID.
 */
export function getSkillById(id: string): KushubSkill | undefined {
  return KUSHUB_SKILLS.find(s => s.id === id);
}

/**
 * Get skills by category.
 */
export function getSkillsByCategory(category: string): KushubSkill[] {
  return KUSHUB_SKILLS.filter(s => s.category === category);
}

/**
 * Get all unique categories.
 */
export function getSkillCategories(): string[] {
  return [...new Set(KUSHUB_SKILLS.map(s => s.category))];
}
