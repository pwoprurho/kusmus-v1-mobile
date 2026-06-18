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
  items?: SchemaProperty | {type: string};
}

// ─── Skill Definitions ───────────────────────────────────

export const KUSHUB_SKILLS: KushubSkill[] = [
  {
    id: 'real-estate-roi',
    name: 'Real Estate ROI Calculator',
    category: 'Finance',
    description:
      'Calculate return on investment for Nigerian real estate properties. Factors in location premium, rental yield, and capital appreciation.',
    icon: '🏠',
    version: '1.0.0',
    source: 'kushub/skills/real_estate_roi.py',
    isInstalled: false,
    schema: {
      name: 'calculate_real_estate_roi',
      description: 'Calculate ROI for a real estate investment in Nigeria',
      parameters: {
        type: 'object',
        properties: {
          purchase_price: {
            type: 'number',
            description: 'Purchase price in Naira (₦)',
            minimum: 0,
          },
          location: {
            type: 'string',
            description: 'Property location',
            enum: [
              'Lagos-Island',
              'Lagos-Mainland',
              'Abuja-CBD',
              'Abuja-Suburb',
              'Port-Harcourt',
              'Ibadan',
              'Other',
            ],
          },
          property_type: {
            type: 'string',
            description: 'Type of property',
            enum: ['Apartment', 'Duplex', 'Bungalow', 'Commercial', 'Land'],
          },
          monthly_rent: {
            type: 'number',
            description: 'Expected monthly rental income (₦)',
            minimum: 0,
          },
          holding_period_years: {
            type: 'number',
            description: 'Investment holding period in years',
            minimum: 1,
            maximum: 30,
            default: 5,
          },
          renovation_cost: {
            type: 'number',
            description: 'Estimated renovation cost (₦)',
            default: 0,
          },
        },
        required: [
          'purchase_price',
          'location',
          'property_type',
          'monthly_rent',
        ],
      },
      returns: {
        type: 'object',
        description:
          'ROI breakdown with annual yield, capital gains, and total return',
      },
    },
  },
  {
    id: 'sports-modeling',
    name: 'Sports Prediction Model',
    category: 'Analytics',
    description:
      'Statistical modeling for football (soccer) match outcomes. Uses historical performance data and Elo ratings.',
    icon: '⚽',
    version: '1.0.0',
    source: 'kushub/skills/sports_modeling.py',
    isInstalled: false,
    schema: {
      name: 'predict_match_outcome',
      description: 'Predict the outcome of a football match',
      parameters: {
        type: 'object',
        properties: {
          home_team: {
            type: 'string',
            description: 'Home team name',
          },
          away_team: {
            type: 'string',
            description: 'Away team name',
          },
          league: {
            type: 'string',
            description: 'League or competition',
            enum: [
              'NPFL',
              'EPL',
              'La-Liga',
              'Serie-A',
              'Bundesliga',
              'Ligue-1',
              'Champions-League',
              'Other',
            ],
          },
          home_form: {
            type: 'string',
            description: 'Last 5 results (W/D/L)',
            default: 'WWDLW',
          },
          away_form: {
            type: 'string',
            description: 'Last 5 results (W/D/L)',
            default: 'WDWLL',
          },
        },
        required: ['home_team', 'away_team', 'league'],
      },
      returns: {
        type: 'object',
        description: 'Match prediction with win/draw/loss probabilities',
      },
    },
  },
  {
    id: 'brand-logic',
    name: 'Brand Strategy Engine',
    category: 'Marketing',
    description:
      'Generate multi-platform brand content strategies with audience analysis and competitive positioning.',
    icon: '🎯',
    version: '1.0.0',
    source: 'kushub/skills/brand_logic.py',
    isInstalled: false,
    schema: {
      name: 'generate_brand_strategy',
      description: 'Create a brand content strategy for multiple platforms',
      parameters: {
        type: 'object',
        properties: {
          brand_name: {
            type: 'string',
            description: 'Brand or business name',
          },
          industry: {
            type: 'string',
            description: 'Industry vertical',
          },
          target_audience: {
            type: 'string',
            description: 'Primary target audience description',
          },
          platforms: {
            type: 'string',
            description: 'Target platforms (comma-separated)',
            default: 'LinkedIn,Facebook,TikTok',
          },
          tone: {
            type: 'string',
            description: 'Desired brand tone',
            enum: [
              'Professional',
              'Casual',
              'Bold',
              'Inspirational',
              'Humorous',
            ],
            default: 'Professional',
          },
          region: {
            type: 'string',
            description: 'Primary market region',
            default: 'Nigeria',
          },
        },
        required: ['brand_name', 'industry', 'target_audience'],
      },
      returns: {
        type: 'object',
        description: 'Platform-specific content strategy with post templates',
      },
    },
  },
  // ─── Native Intent Stubs ────────────────────────────────
  {
    id: 'whatsapp_send',
    name: 'WhatsApp Message',
    category: 'Native',
    description: 'Send a WhatsApp message to a specific number.',
    icon: '💬',
    version: '1.0.0',
    source: 'native/intent',
    isInstalled: true,
    schema: {
      name: 'whatsapp_send',
      description: 'Send a WhatsApp message',
      parameters: {
        type: 'object',
        properties: {
          number: {
            type: 'string',
            description:
              'Phone number in international format (e.g. 234803...) ',
          },
          text: {type: 'string', description: 'Message content'},
        },
        required: ['number', 'text'],
      },
      returns: {type: 'boolean', description: 'Success status'},
    },
  },
  {
    id: 'phone_call',
    name: 'Phone Dialer',
    category: 'Native',
    description: 'Initiate a phone call to a number.',
    icon: '📞',
    version: '1.0.0',
    source: 'native/intent',
    isInstalled: true,
    schema: {
      name: 'phone_call',
      description: 'Call a phone number',
      parameters: {
        type: 'object',
        properties: {
          number: {type: 'string', description: 'Phone number'},
        },
        required: ['number'],
      },
      returns: {type: 'boolean', description: 'Success status'},
    },
  },
  {
    id: 'sms_send',
    name: 'SMS Messenger',
    category: 'Native',
    description: 'Send a standard SMS text message.',
    icon: '📱',
    version: '1.0.0',
    source: 'native/intent',
    isInstalled: true,
    schema: {
      name: 'sms_send',
      description: 'Send an SMS',
      parameters: {
        type: 'object',
        properties: {
          number: {type: 'string', description: 'Recipient phone number'},
          text: {type: 'string', description: 'Text message content'},
        },
        required: ['number', 'text'],
      },
      returns: {type: 'boolean', description: 'Success status'},
    },
  },
  {
    id: 'open_maps',
    name: 'Navigation / Maps',
    category: 'Native',
    description: 'Open a location in the device maps application.',
    icon: '🗺️',
    version: '1.0.0',
    source: 'native/intent',
    isInstalled: true,
    schema: {
      name: 'open_maps',
      description: 'Open maps for a location or query',
      parameters: {
        type: 'object',
        properties: {
          address: {type: 'string', description: 'Address or landmark name'},
        },
        required: ['address'],
      },
      returns: {type: 'boolean', description: 'Success status'},
    },
  },
  {
    id: 'calendar_add',
    name: 'Calendar Event',
    category: 'Native',
    description: 'Add a new event to the device calendar.',
    icon: '📅',
    version: '1.0.0',
    source: 'native/intent',
    isInstalled: true,
    schema: {
      name: 'calendar_add',
      description: 'Add event to calendar',
      parameters: {
        type: 'object',
        properties: {
          title: {type: 'string', description: 'Event title'},
          notes: {type: 'string', description: 'Event description'},
          location: {type: 'string', description: 'Event location'},
          startDate: {type: 'string', description: 'Start date (ISO 8601)'},
        },
        required: ['title'],
      },
      returns: {type: 'boolean', description: 'Success status'},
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
    id: 'knowledge_ingestion',
    name: 'Sovereign Knowledge Scraper',
    category: 'Intelligence',
    description:
      'Recursively scrapes folders to learn from documentation. Automatically updates the Python environment via pip if missing dependencies are detected.',
    icon: '📚',
    version: '1.0.0',
    source: 'native/ingestion',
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
    source: 'native/rag',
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
    source: 'native/ocr',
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
    id: 'data_science_plot',
    name: 'Data Science Visualizer',
    category: 'Analytics',
    description: 'Generate data visualizations and plots using matplotlib and return them as interactive images.',
    icon: '📊',
    version: '1.0.0',
    source: 'kusmus/data_science',
    isInstalled: true,
    schema: {
      name: 'generate_data_plot',
      description: 'Execute Python data science code to generate a matplotlib plot',
      parameters: {
        type: 'object',
        properties: {
          code: {
            type: 'string',
            description: 'The matplotlib python code to execute. Use the plt object to create the plot.',
          },
        },
        required: ['code'],
      },
      returns: {
        type: 'object',
        description: 'Base64 encoded image data',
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
    id: 'persona_forge',
    name: 'Persona Forge',
    category: 'Intelligence',
    description:
      'Create and register a custom system persona dynamically. Defines a specific role, world context, tone, and system prompt for specialized agentic interactions (replaces legacy Pals).',
    icon: '🎭',
    version: '1.0.0',
    source: 'kusmus/persona',
    isInstalled: true,
    schema: {
      name: 'create_custom_persona',
      description: 'Generate and register a new AI persona with a custom system prompt and traits',
      parameters: {
        type: 'object',
        properties: {
          persona_name: {
            type: 'string',
            description: 'Name of the new persona',
          },
          role: {
            type: 'string',
            description: 'The specific role or profession of the persona (e.g., Financial Advisor, Python Expert)',
          },
          world_context: {
            type: 'string',
            description: 'The world or environment the persona operates in',
            default: 'Contemporary Professional',
          },
          tone: {
            type: 'string',
            description: 'The conversational tone (e.g., Professional, Humorous, Academic)',
          },
          system_prompt: {
            type: 'string',
            description: 'The full base system prompt to govern the persona\'s behavior',
          },
        },
        required: ['persona_name', 'role', 'system_prompt'],
      },
      returns: {
        type: 'object',
        description: 'Status of the persona creation and registration',
      },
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
