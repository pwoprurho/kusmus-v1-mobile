import {PermissionsAndroid, Platform} from 'react-native';
const AudioRecord = require('@fugood/react-native-audio-pcm-stream').default as {
  init: (options: { sampleRate: number; channels: number; bitsPerSample: number; audioSource?: number; bufferSize?: number; wavFile: string }) => Promise<void>;
  start: () => void;
  stop: () => Promise<string>;
  on: (event: 'data', callback: (data: string) => void) => unknown;
};
import {Buffer} from 'safe-buffer';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {initWhisper, WhisperContext} from 'whisper.rn';

const SAMPLE_RATE = 16000;
const MAX_RECORDING_SECONDS = 60;
const MAX_AUDIO_BYTES = SAMPLE_RATE * 2 * MAX_RECORDING_SECONDS;
const MODEL_PATH = `${RNFS.DocumentDirectoryPath}/models/preset/ggerganov/whisper.cpp/ggml-tiny.bin`;

let whisperContextPromise: Promise<WhisperContext> | null = null;
let recordingChunks: string[] = [];
let recordingBytes = 0;
let recordingActive = false;
let recordingLimitReached = false;

async function requestMicrophonePermission(): Promise<void> {
  if (Platform.OS !== 'android') {
    throw new Error('Offline Whisper voice input is currently enabled on Android only.');
  }
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    {
      title: 'Microphone permission',
      message: 'Kusmus needs microphone access to transcribe your speech on this device.',
      buttonPositive: 'Allow',
      buttonNegative: 'Cancel',
    },
  );
  if (result !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new Error('Microphone permission was not granted.');
  }
}

async function getWhisperContext(): Promise<WhisperContext> {
  if (!whisperContextPromise) {
    whisperContextPromise = (async () => {
      if (!(await RNFS.exists(MODEL_PATH))) {
        throw new Error(
          'The offline Whisper model is not installed. Please ensure ggml-tiny.bin is available in the app model directory.',
        );
      }
      return initWhisper({
        filePath: `file://${MODEL_PATH}`,
        useGpu: false,
        nThreads: 2,
      });
    })().catch(error => {
      whisperContextPromise = null;
      throw error;
    });
  }
  return whisperContextPromise;
}

function createWavBase64(pcmChunks: string[]): string {
  const pcmBuffers = pcmChunks.map(chunk => Buffer.from(chunk, 'base64'));
  const pcm = Buffer.concat(pcmBuffers);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]).toString('base64');
}

export const speechToTextService = {
  async startRecording(): Promise<void> {
    if (recordingActive) return;
    await requestMicrophonePermission();
    recordingChunks = [];
    recordingBytes = 0;
    recordingLimitReached = false;

    await AudioRecord.init({
      sampleRate: SAMPLE_RATE,
      channels: 1,
      bitsPerSample: 16,
      audioSource: 6,
      bufferSize: 4096,
      wavFile: `${RNFS.CachesDirectoryPath}/kusmus-live-capture.wav`,
    });
    AudioRecord.on('data', (chunk: string) => {
      if (!recordingActive || recordingBytes >= MAX_AUDIO_BYTES) return;
      const bytes = Buffer.from(chunk, 'base64').length;
      if (recordingBytes + bytes > MAX_AUDIO_BYTES) {
        recordingLimitReached = true;
        return;
      }
      recordingChunks.push(chunk);
      recordingBytes += bytes;
    });
    recordingActive = true;
    AudioRecord.start();
  },

  async stopAndTranscribe(): Promise<string> {
    if (!recordingActive) {
      throw new Error('There is no active recording.');
    }
    recordingActive = false;
    await AudioRecord.stop();

    const chunks = recordingChunks;
    const limitReached = recordingLimitReached;
    recordingChunks = [];
    recordingBytes = 0;
    recordingLimitReached = false;
    if (limitReached) {
      throw new Error('Recording reached the 60-second limit. Please try a shorter voice prompt.');
    }
    if (chunks.length === 0) {
      throw new Error('No audio was captured. Please try again.');
    }

    const wavBase64 = createWavBase64(chunks);
    const wavPath = `${RNFS.CachesDirectoryPath}/kusmus-voice-${Date.now()}.wav`;
    await RNFS.writeFile(wavPath, wavBase64, 'base64');

    try {
      const context = await getWhisperContext();
      const {promise} = context.transcribe(`file://${wavPath}`, {
        language: 'auto',
        maxThreads: 2,
      });
      const result = await promise;
      const transcription = result.result.trim();
      if (!transcription) {
        throw new Error('Whisper could not detect any speech. Please try speaking more clearly.');
      }
      return transcription;
    } finally {
      const context = await whisperContextPromise?.catch(() => null);
      if (context) {
        await context.release().catch(() => undefined);
        whisperContextPromise = null;
      }
      await RNFS.unlink(wavPath).catch(() => undefined);
    }
  },

  async cancelRecording(): Promise<void> {
    if (!recordingActive) return;
    recordingActive = false;
    recordingChunks = [];
    recordingBytes = 0;
    await AudioRecord.stop().catch(() => undefined);
  },
};
