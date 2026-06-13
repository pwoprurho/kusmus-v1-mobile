//
//  NativeOCRModule.swift
//  PocketPal
//
//  Native module for offline Vision OCR
//

import Foundation
import React
import Vision

@objc(NativeOCRModule)
class NativeOCRModule: NSObject, RCTBridgeModule {

    @objc
    static func moduleName() -> String! {
        return "NativeOCRModule"
    }

    @objc
    static func requiresMainQueueSetup() -> Bool {
        return false
    }

    @objc
    func recognizeText(_ imageUri: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        // Mock offline Vision OCR text recognition
        let filename = imageUri.components(separatedBy: "/").last ?? "image.png"
        let resultText = "[OCR Scan Result from \(filename)]\n" +
                "Theorem 3.1: Let G be a connected local network of SLMs.\n" +
                "The consensus time is bounded by O(D) where D is the diameter of the network.\n" +
                "Energy constraints limit individual node computations."
        resolve(resultText)
    }
}
