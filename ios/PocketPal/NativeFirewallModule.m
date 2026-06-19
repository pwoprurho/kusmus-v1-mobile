//
//  NativeFirewallModule.m
//  PocketPal
//

#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(NativeFirewallModule, NSObject)

RCT_EXTERN_METHOD(evaluatePrompt:(NSString *)prompt
                  isEnterpriseMode:(BOOL)isEnterpriseMode
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

@end
