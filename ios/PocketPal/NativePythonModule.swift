//
//  NativePythonModule.swift
//  PocketPal
//
//  Native module for offline on-device Python execution using Python-Apple-Support.
//

import Foundation
import React

@objc(NativePythonModule)
class NativePythonModule: RCTEventEmitter {
    private static var isInitialized = false

    open override func supportedEvents() -> [String]! {
        return ["onPythonOutput"]
    }

    @objc
    open override static func requiresMainQueueSetup() -> Bool {
        return false
    }

    @objc
    func startTerminalSession(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        let welcome = "Python 3.10 (KUSMUS Sandbox Interactive REPL - iOS)\nType 'help', 'copyright', 'credits' or 'license' for more information.\n>>> "
        sendEvent(withName: "onPythonOutput", body: ["text": welcome, "isError": false])
        resolve(true)
    }

    @objc
    func resetTerminalSession(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        sendEvent(withName: "onPythonOutput", body: ["text": "\n[Session Reset]\n>>> ", "isError": false])
        resolve(true)
    }

    @objc
    func sendTerminalInput(_ input: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        if input.hasSuffix("\n") {
            let output = executePythonScript(input)
            sendEvent(withName: "onPythonOutput", body: ["text": output + "\n>>> ", "isError": false])
        }
        resolve(true)
    }

    @objc
    func executeCodeBlock(_ code: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        let output = executePythonScript(code)
        sendEvent(withName: "onPythonOutput", body: ["text": output + "\n>>> ", "isError": false])
        resolve(true)
    }

    @objc
    func injectVariable(_ name: String, jsonString: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        let script = "\(name) = \(jsonString)"
        _ = executePythonScript(script)
        resolve(true)
    }

    @objc
    func interruptExecution(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        sendEvent(withName: "onPythonOutput", body: ["text": "\nKeyboardInterrupt\n>>> ", "isError": true])
        resolve(true)
    }

    @objc
    func runPythonCode(_ code: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        let output = executePythonScript(code)
        if output.contains("[Python Error]") {
            reject("PYTHON_EXECUTION_FAILED", output, nil)
        } else {
            resolve(output)
        }
    }

    private func executePythonScript(_ script: String) -> String {
        let wrappedScript = """
import sys
from io import StringIO
sys.stdout = StringIO()
sys.stderr = sys.stdout
try:
    exec(\"\"\"\(script)\"\"\")
    output = sys.stdout.getvalue()
except Exception as e:
    output = "[Python Error] " + str(e)
sys.stdout = sys.__stdout__
sys.stderr = sys.__stderr__
output
"""
        return runCBridge(wrappedScript)
    }

    private func runCBridge(_ script: String) -> String {
        #if canImport(Python)
        if !NativePythonModule.isInitialized {
            Py_Initialize()
            NativePythonModule.isInitialized = true
        }
        
        let state = PyGILState_Ensure()
        defer { PyGILState_Release(state) }
        
        let mainModule = PyImport_ImportModule("__main__")
        let mainDict = PyModule_GetDict(mainModule)
        
        let result = PyRun_StringFlags(script, Int32(258), mainDict, mainDict, nil)
        if result == nil {
            return "[Python Error] Execution failed inside C-API."
        }
        
        var length: Int = 0
        if let cStr = PyUnicode_AsUTF8AndSize(result, &length) {
            return String(cString: cStr)
        }
        return ""
        #else
        return "[Local Mock Device Output] " + script
        #endif
    }

    @objc
    func getNextAlarm(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        resolve("Alarms are managed by iOS Clock app.")
    }

    @objc
    func setAlarm(_ hour: Int, minutes: Int, message: String, skipUi: Bool, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        resolve("Alarms are managed by iOS Clock app.")
    }

    @objc
    func setTimer(_ seconds: Int, message: String, skipUi: Bool, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        resolve("Timers are managed by iOS Clock app.")
    }

    @objc
    func showAlarms(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        resolve("Opening alarms is supported via iOS Clock.")
    }
}

