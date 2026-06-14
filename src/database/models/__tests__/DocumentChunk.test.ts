import DocumentChunk from '../DocumentChunk';

describe('DocumentChunk Model', () => {
  it('should define correct table name', () => {
    expect(DocumentChunk.table).toBe('document_chunks');
  });
});
