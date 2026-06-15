//
//  NativePythonModule.m
//  PocketPal
//
//  Objective-C bridge exporter for NativePythonModule Swift class.
//

#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(NativePythonModule, NSObject)

RCT_EXTERN_METHOD(runPythonCode:(NSString *)code
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

@end
