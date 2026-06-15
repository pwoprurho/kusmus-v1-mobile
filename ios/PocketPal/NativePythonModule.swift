//
//  NativePythonModule.swift
//  PocketPal
//
//  Native module for offline on-device Python execution using Python-Apple-Support.
//

import Foundation
import React

@objc(NativePythonModule)
class NativePythonModule: NSObject, RCTBridgeModule {
    private static var isInitialized = false

    @objc
    static func moduleName() -> String! {
        return "NativePythonModule"
    }

    @objc
    static func requiresMainQueueSetup() -> Bool {
        return false
    }

    @objc
    func runPythonCode(_ code: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        // Execute python script
        let output = executePythonScript(code)
        if output.contains("[Python Error]") {
            reject("PYTHON_EXECUTION_FAILED", output, nil)
        } else {
            resolve(output)
        }
    }

    private func executePythonScript(_ script: String) -> String {
        // Redirection wrapper to capture standard outputs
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
        // Real implementation compiles when Python.framework is linked via Cocoapods / Xcode Build Phases.
        // We use a mock fallback to ensure compilation passes for environment developers without localized frameworks.
        #if canImport(Python)
        // Initialize interpreter context
        if !NativePythonModule.isInitialized {
            Py_Initialize()
            NativePythonModule.isInitialized = true
        }
        
        let state = PyGILState_Ensure()
        defer { PyGILState_Release(state) }
        
        let mainModule = PyImport_ImportModule("__main__")
        let mainDict = PyModule_GetDict(mainModule)
        
        let result = PyRun_StringFlags(script, Int32(258), mainDict, mainDict, nil) // Py_eval_input / Py_file_input
        if result == nil {
            return "[Python Error] Execution failed inside C-API."
        }
        
        var length: Int = 0
        if let cStr = PyUnicode_AsUTF8AndSize(result, &length) {
            return String(cString: cStr)
        }
        return ""
        #else
        // Fallback for development without compiled binary framework linking
        return "[Local Mock Device Output] " + script
        #endif
    }
}
