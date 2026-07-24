import { makeAutoObservable, runInAction } from 'mobx';
import { ttsStore } from '../../store/TTSStore';

export type AudiobookState = 'idle' | 'playing' | 'paused';

class AudiobookService {
  state: AudiobookState = 'idle';
  documentText: string = '';
  documentTitle: string = '';
  chunks: string[] = [];
  currentChunkIndex: number = 0;
  
  constructor() {
    makeAutoObservable(this);
  }

  loadDocument(title: string, text: string) {
    this.documentTitle = title;
    this.documentText = text;
    this.chunks = text
      .split(/\n\s*\n/)
      .map(t => t.trim())
      .filter(t => t.length > 0);
    this.currentChunkIndex = 0;
    this.state = 'idle';
  }

  async play() {
    if (this.state === 'playing') return;
    if (this.chunks.length === 0) return;
    
    runInAction(() => {
      this.state = 'playing';
    });

    this.playLoop();
  }

  private async playLoop() {
    while (
      this.state === 'playing' &&
      this.currentChunkIndex < this.chunks.length
    ) {
      const chunk = this.chunks[this.currentChunkIndex];
      const messageId = `audiobook_chunk_${this.currentChunkIndex}`;
      
      try {
        await ttsStore.play(messageId, chunk);
        
        // Polling loop to wait until TTSStore is idle (playback finished)
        // TTSStore sets playbackState to {mode: 'idle'} when finished.
        while (this.state === 'playing' && ttsStore.playbackState.mode !== 'idle') {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (e) {
        console.error('Audiobook playback error:', e);
        this.pause();
        break;
      }
      
      runInAction(() => {
        if (this.state === 'playing') {
          this.currentChunkIndex++;
        }
      });
    }

    if (this.currentChunkIndex >= this.chunks.length) {
      runInAction(() => {
        this.state = 'idle';
        this.currentChunkIndex = 0;
      });
    }
  }

  async pause() {
    runInAction(() => {
      this.state = 'paused';
    });
    await ttsStore.stop();
  }

  async next() {
    await ttsStore.stop();
    runInAction(() => {
      if (this.currentChunkIndex < this.chunks.length - 1) {
        this.currentChunkIndex++;
      }
    });
    if (this.state === 'playing') {
      this.playLoop();
    }
  }

  async previous() {
    await ttsStore.stop();
    runInAction(() => {
      if (this.currentChunkIndex > 0) {
        this.currentChunkIndex--;
      }
    });
    if (this.state === 'playing') {
      this.playLoop();
    }
  }
}

export const audiobookService = new AudiobookService();
