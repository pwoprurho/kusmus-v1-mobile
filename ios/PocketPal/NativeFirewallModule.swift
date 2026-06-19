//
//  NativeFirewallModule.swift
//  PocketPal
//

import Foundation
import React

@objc(NativeFirewallModule)
class NativeFirewallModule: NSObject, RCTBridgeModule {

    private let obfuscatedBlocklist = [
        "Y2xhc3NpZmllZA==",
        "bnVjbGVhciBjb2Rlcw==",
        "Y29uZmlkZW50aWFsIHdlYXBvbg==",
        "dG9wIHNlY3JldCBnb3Zlcm5tZW50"
    ]

    static func moduleName() -> String! {
        return "NativeFirewallModule"
    }

    static func requiresMainQueueSetup() -> Bool {
        return false
    }

    @objc
    func evaluatePrompt(_ prompt: String, isEnterpriseMode: Bool, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        if isEnterpriseMode {
            // Enterprise/Government mode bypasses security redaction
            resolve([
                "allowed": true,
                "redactedPrompt": prompt
            ])
            return
        }

        let lowerPrompt = prompt.lowercased()
        for encodedWord in obfuscatedBlocklist {
            if let decodedData = Data(base64Encoded: encodedWord),
               let blockedWord = String(data: decodedData, encoding: .utf8) {
                let trimmedWord = blockedWord.trimmingCharacters(in: .whitespacesAndNewlines)
                if lowerPrompt.contains(trimmedWord) {
                    resolve([
                        "allowed": false,
                        "reason": "Prompt contains restricted terminology under Public Mode policy."
                    ])
                    return
                }
            }
        }

        resolve([
            "allowed": true,
            "redactedPrompt": prompt
        ])
    }
}
