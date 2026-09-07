import {Model} from '@nozbe/watermelondb';
import {field, text} from '@nozbe/watermelondb/decorators';

export default class ContextSession extends Model {
  static table = 'context_sessions';

  @text('session_id') sessionId!: string;
  @text('raw_buffer') rawBuffer!: string;
  @text('summary') summary!: string;
  @field('timestamp') timestamp!: number;
}
