package org.kusmus

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.chaquo.python.Python
import com.chaquo.python.android.AndroidPlatform

class NativePythonModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String {
        return "NativePythonModule"
    }

    @ReactMethod
    fun runPythonCode(code: String, promise: Promise) {
        Thread {
            try {
                // Ensure Python runtime is initialized on this device
                if (!Python.isStarted()) {
                    Python.start(AndroidPlatform(reactApplicationContext))
                }
                val py = Python.getInstance()

                val sys = py.getModule("sys")
                val io = py.getModule("io")

                // Redirect stdout and stderr to capture the output of print() statements
                val stdout = io.callAttr("StringIO")
                val oldStdout = sys.get("stdout")
                val oldStderr = sys.get("stderr")
                sys.put("stdout", stdout)
                sys.put("stderr", stdout)

                try {
                    val builtins = py.getModule("builtins")
                    val globals = builtins.callAttr("dict")
                    
                    // Execute code block in local context to avoid frame errors
                    builtins.callAttr("exec", code, globals)

                    val output = stdout.callAttr("getvalue").toString()
                    promise.resolve(output)
                } finally {
                    // Restore original stdout/stderr to avoid memory leak or console issues
                    sys.put("stdout", oldStdout)
                    sys.put("stderr", oldStderr)
                }
            } catch (e: Exception) {
                promise.reject("PYTHON_EXECUTION_FAILED", e.message)
            }
        }.start()
    }
}
