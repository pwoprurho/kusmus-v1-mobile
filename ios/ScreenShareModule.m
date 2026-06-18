// Objective-C bridge for Swift ScreenShareModule
#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

// Expose the Swift class to React Native
// The Swift class is named ScreenShareModule
// RCT_EXTERN_MODULE registers the module name and the Swift class
// RCT_EXTERN_METHOD declarations map the Swift methods to JS-accessible methods

// Note: Ensure that the bridging header imports React headers (already present).

// Bridge module definition
RCT_EXTERN_MODULE(ScreenShareModule, NSObject)

// Methods
RCT_EXTERN_METHOD(startScreenShare:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(stopScreenShare:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(setBrightness:(NSNumber *)level resolve:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(startMic:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(stopMic:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(setMicMute:(NSNumber *)mute resolve:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(setSpeakerVolume:(NSNumber *)volume resolve:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)

// Optional: If you need to emit events, subclass RCTEventEmitter and implement supportedEvents.
