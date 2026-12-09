import {
  getToolIdsForPersona,
  getToolPromptCatalog,
} from '../registry';

describe('specialist-scoped local tools', () => {
  it('keeps ordinary conversation free of tool catalogue overhead', () => {
    expect(getToolIdsForPersona('omo')).toEqual([]);
    expect(getToolPromptCatalog('omo')).toBe('');
  });

  it('gives the Python specialist only relevant installed tools', () => {
    const tools = getToolIdsForPersona('rurho');
    expect(tools).toContain('python_interpreter');
    expect(tools).toContain('web_scraper');
    expect(tools).not.toContain('web_search');
    expect(tools).not.toContain('web_research');
    expect(getToolPromptCatalog('rurho')).toContain('python_interpreter');
    expect(getToolPromptCatalog('rurho')).not.toContain('web_research');
  });

  it('routes document retrieval through local RAG tools', () => {
    expect(getToolIdsForPersona('oke')).toEqual([
      'pdf_rag_ingest',
      'knowledge_ingestion',
    ]);
  });

  it('keeps vision and science tools within their own specialists', () => {
    expect(getToolIdsForPersona('mudi')).toEqual([
      'lookie_vision',
      'image_ocr_extract',
    ]);
    expect(getToolIdsForPersona('ejiro')).toEqual(['moslab']);
    expect(getToolIdsForPersona('mudi')).not.toContain('python_interpreter');
  });

  it('returns no tools for unknown persona identifiers', () => {
    expect(getToolIdsForPersona('unknown-persona')).toEqual([]);
  });
});
