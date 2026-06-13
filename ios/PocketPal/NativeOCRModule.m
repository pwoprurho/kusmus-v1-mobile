//
//  NativeOCRModule.m
//  PocketPal
//
//  Objective-C bridge for NativeOCRModule
//

#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(NativeOCRModule, NSObject)

RCT_EXTERN_METHOD(recognizeText:(NSString *)imageUri
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

@end
