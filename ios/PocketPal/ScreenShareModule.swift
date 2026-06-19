import Foundation
import ReplayKit
import React

@objc(ScreenShareModule)
class ScreenShareModule: RCTEventEmitter {

    override static func moduleName() -> String! {
        return "ScreenShareModule"
    }

    override func supportedEvents() -> [String]! {
        return ["onCaptureStarted", "onCaptureStopped"]
    }

    @objc
    func startCapture(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        if #available(iOS 12.0, *) {
            let recorder = RPScreenRecorder.shared()
            if recorder.isRecording {
                resolve(true)
                return
            }
            recorder.startCapture(handler: { (sampleBuffer, bufferType, error) in
            }) { (error) in
                if let error = error {
                    reject("E_CAPTURE_FAILED", "Screen capture failed to start", error)
                } else {
                    self.sendEvent(withName: "onCaptureStarted", body: nil)
                    resolve(true)
                }
            }
        } else {
            reject("E_UNSUPPORTED_IOS", "Screen capture is only supported on iOS 12.0 and above", nil)
        }
    }

    @objc
    func stopCapture(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        self.sendEvent(withName: "onCaptureStopped", body: nil)
        resolve(true)
    }
    
    @objc
    func startMic(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        resolve(true)
    }

    @objc
    func stopMic(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        resolve(true)
    }

    @objc
    func setMicMute(_ mute: Bool, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        resolve(true)
    }

    @objc
    func setSpeakerVolume(_ level: Double, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        resolve(true)
    }

    @objc
    func setBrightness(_ level: Double, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        DispatchQueue.main.async {
            UIScreen.main.brightness = CGFloat(level)
            resolve(true)
        }
    }
    
    @objc
    override static func requiresMainQueueSetup() -> Bool {
        return true
    }
}