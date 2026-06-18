import { NativeModules, NativeEventEmitter, Platform } from 'react-native';
import { mediaDevices } from 'react-native-webrtc';

const { ScreenShareModule } = NativeModules;
export const screenShareEmitter = new NativeEventEmitter(ScreenShareModule);

class ScreenControlService {
  private stream: any = null;

  async startScreenShare() {
    try {
      if (Platform.OS === 'android' || Platform.OS === 'ios') {
        await ScreenShareModule.startCapture();
      }
      const stream = await (mediaDevices as any).getDisplayMedia({ video: true, audio: true });
      this.stream = stream;
      return stream;
    } catch (error) {
      console.error('Failed to start screen share', error);
      throw error;
    }
  }

  async stopScreenShare() {
    try {
      if (this.stream) {
        this.stream.getTracks().forEach((track: any) => track.stop());
        this.stream = null;
      }
      if (Platform.OS === 'android' || Platform.OS === 'ios') {
        await ScreenShareModule.stopCapture();
      }
    } catch (error) {
      console.error('Failed to stop screen share', error);
      throw error;
    }
  }
}

export const screenControlService = new ScreenControlService();