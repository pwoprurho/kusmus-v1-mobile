import { NativeModules } from 'react-native';
import { mediaDevices, RTCPeerConnection, MediaStream } from 'react-native-webrtc';

/**
 * Service that wraps native screen-share, microphone and speaker intents.
 * Uses react-native-webrtc for cross-platform secure screen/mic streaming,
 * falling back to the custom NativeModules.ScreenShareModule for hardware controls.
 */
class ScreenControlService {
  private nativeModule = NativeModules.ScreenShareModule;
  private localStream: MediaStream | null = null;
  private peerConnection: RTCPeerConnection | null = null;

  /** Start screen sharing via WebRTC */
  async startScreenShare(): Promise<boolean> {
    try {
      // 1. Call the native module startCapture to gain permission / start capture session
      if (this.nativeModule && typeof this.nativeModule.startCapture === 'function') {
        await this.nativeModule.startCapture();
      }

      // Setup RTCPeerConnection for secure data channel
      this.peerConnection = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });

      // Capture the screen stream
      const stream = await (mediaDevices as any).getDisplayMedia({
        video: true,
        audio: true
      });

      this.localStream = stream;
      
      // Add the tracks to the peer connection
      stream.getTracks().forEach((track) => {
        this.peerConnection?.addTrack(track, stream);
      });

      console.log('[ScreenControl] WebRTC stream started successfully');
      return true;
    } catch (e) {
      console.warn('[ScreenControl] Failed to start WebRTC screen share', e);
      return false;
    }
  }

  /** Stop screen sharing */
  async stopScreenShare(): Promise<boolean> {
    try {
      if (this.nativeModule && typeof this.nativeModule.stopCapture === 'function') {
        await this.nativeModule.stopCapture();
      }

      if (this.localStream) {
        this.localStream.getTracks().forEach(track => track.stop());
        this.localStream.release();
        this.localStream = null;
      }
      
      if (this.peerConnection) {
        this.peerConnection.close();
        this.peerConnection = null;
      }

      console.log('[ScreenControl] WebRTC stream stopped');
      return true;
    } catch (e) {
      console.warn('[ScreenControl] Error stopping screen share', e);
      return false;
    }
  }

  /** Set screen brightness (0-1) via Native Module */
  async setBrightness(level: number): Promise<boolean> {
    return this.invokeNative('setBrightness', Math.max(0, Math.min(1, level)));
  }

  /** Mute / unmute microphone via WebRTC stream if active, else Native Module */
  async setMicMute(mute: boolean): Promise<boolean> {
    if (this.localStream) {
      const audioTracks = this.localStream.getAudioTracks();
      audioTracks.forEach(track => {
        track.enabled = !mute;
      });
      return true;
    }
    return this.invokeNative('setMicMute', mute);
  }

  /** Start microphone capture */
  async startMic(): Promise<boolean> {
    // Standard mic capture fallback
    return this.invokeNative('startMic');
  }

  /** Stop microphone capture */
  async stopMic(): Promise<boolean> {
    return this.invokeNative('stopMic');
  }

  /** Adjust speaker volume (0-100) */
  async setSpeakerVolume(level: number): Promise<boolean> {
    const clamped = Math.max(0, Math.min(100, level));
    return this.invokeNative('setSpeakerVolume', clamped);
  }

  /** Internal helper to call a native method safely */
  private async invokeNative(method: string, ...args: any[]): Promise<boolean> {
    if (this.nativeModule && typeof this.nativeModule[method] === 'function') {
      try {
        const result = await this.nativeModule[method](...args);
        return !!result;
      } catch (e) {
        console.warn(`[ScreenControl] ${method} error`, e);
        return false;
      }
    }
    console.warn('[ScreenControl] Native module not available for', method);
    return false;
  }
}

export const screenControlService = new ScreenControlService();
