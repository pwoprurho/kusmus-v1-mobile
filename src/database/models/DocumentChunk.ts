import {Model} from '@nozbe/watermelondb';
import {field, text} from '@nozbe/watermelondb/decorators';

export default class DocumentChunk extends Model {
  static table = 'document_chunks';

  @text('document_name') documentName!: string;
  @field('chunk_index') chunkIndex!: number;
  @text('content_text') contentText!: string;
  @text('embedding_vector') embeddingVector!: string;
  @field('created_at') createdAt!: number;
}
