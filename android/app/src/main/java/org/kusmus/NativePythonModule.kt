package org.kusmus

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.chaquo.python.Python
import com.chaquo.python.PyObject
import com.chaquo.python.android.AndroidPlatform
import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.provider.AlarmClock
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.Future

class PythonOutputEmitter(private val reactContext: ReactApplicationContext) {
    fun emit(text: String, isError: Boolean) {
        try {
            val params = Arguments.createMap().apply {
                putString("text", text)
                putBoolean("isError", isError)
            }
            reactContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                ?.emit("onPythonOutput", params)
        } catch (_: Exception) {
            // Ignore emission errors if context is shutting down
        }
    }
}

class NativePythonModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val executor = Executors.newSingleThreadExecutor()
    private var activeTask: Future<*>? = null
    private var activeSession: PyObject? = null
    private val outputEmitter = PythonOutputEmitter(reactContext)

    override fun getName(): String {
        return "NativePythonModule"
    }

    private fun ensurePythonStarted(): Python {
        if (!Python.isStarted()) {
            Python.start(AndroidPlatform(reactApplicationContext))
        }
        return Python.getInstance()
    }

    private fun getSession(reset: Boolean = false): PyObject {
        val py = ensurePythonStarted()
        val replModule = py.getModule("terminal_repl")
        if (reset || activeSession == null) {
            activeSession = if (reset) {
                replModule.callAttr("reset_session", outputEmitter)
            } else {
                replModule.callAttr("get_or_create_session", outputEmitter)
            }
        }
        return activeSession!!
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for RN NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for RN NativeEventEmitter
    }

    @ReactMethod
    fun startTerminalSession(promise: Promise) {
        executor.execute {
            try {
                val session = getSession(reset = false)
                val welcome = "Python 3.10 (KUSMUS Sandbox Interactive REPL)\nType 'help', 'copyright', 'credits' or 'license' for more information.\n>>> "
                outputEmitter.emit(welcome, false)
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("SESSION_START_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun resetTerminalSession(promise: Promise) {
        executor.execute {
            try {
                getSession(reset = true)
                outputEmitter.emit("\n[Session Reset]\n>>> ", false)
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("SESSION_RESET_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun sendTerminalInput(input: String, promise: Promise) {
        activeTask = executor.submit {
            try {
                val session = getSession()
                
                // If the input ends with a newline, check if it's push_line or stdin feeding
                if (input.endsWith("\n")) {
                    val line = input.removeSuffix("\n")
                    val more = session.callAttr("push_line", line).toBoolean()
                    val prompt = if (more) "... " else ">>> "
                    outputEmitter.emit(prompt, false)
                } else {
                    // Feed to stdin pipe
                    session.callAttr("write_stdin", input)
                }
                promise.resolve(true)
            } catch (e: Exception) {
                outputEmitter.emit("\nError: ${e.message}\n>>> ", true)
                promise.resolve(false)
            }
        }
    }

    @ReactMethod
    fun executeCodeBlock(code: String, promise: Promise) {
        activeTask = executor.submit {
            try {
                val session = getSession()
                val success = session.callAttr("execute_block", code).toBoolean()
                outputEmitter.emit("\n>>> ", false)
                promise.resolve(success)
            } catch (e: Exception) {
                outputEmitter.emit("\nError: ${e.message}\n>>> ", true)
                promise.reject("EXECUTION_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun injectVariable(name: String, jsonString: String, promise: Promise) {
        executor.execute {
            try {
                val session = getSession()
                val ok = session.callAttr("inject_variable", name, jsonString).toBoolean()
                promise.resolve(ok)
            } catch (e: Exception) {
                promise.reject("INJECT_VARIABLE_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun interruptExecution(promise: Promise) {
        try {
            activeTask?.cancel(true)
            outputEmitter.emit("\nKeyboardInterrupt\n>>> ", true)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("INTERRUPT_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun runPythonCode(code: String, promise: Promise) {
        executor.execute {
            try {
                val py = ensurePythonStarted()
                val sys = py.getModule("sys")
                val io = py.getModule("io")

                val stdout = io.callAttr("StringIO")
                val oldStdout = sys.get("stdout")
                val oldStderr = sys.get("stderr")
                sys.put("stdout", stdout)
                sys.put("stderr", stdout)

                try {
                    val repl = py.getModule("terminal_repl")
                    val validateResult = repl.callAttr("validate_code_security", code, true)
                    val isSafe = validateResult.asList()[0].toBoolean()
                    if (!isSafe) {
                        val errMsg = validateResult.asList()[1].toString()
                        promise.reject("SECURITY_VIOLATION", errMsg)
                        return@execute
                    }

                    val builtins = py.getModule("builtins")
                    val globals = builtins.callAttr("dict")
                    builtins.callAttr("exec", code, globals)

                    val output = stdout.callAttr("getvalue").toString()
                    promise.resolve(output)
                } finally {
                    sys.put("stdout", oldStdout)
                    sys.put("stderr", oldStderr)
                }
            } catch (e: Exception) {
                promise.reject("PYTHON_EXECUTION_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun getNextAlarm(promise: Promise) {
        try {
            val alarmManager = reactApplicationContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
            if (alarmManager == null) {
                promise.resolve("No alarm service available on this device.")
                return
            }
            val nextAlarm = alarmManager.nextAlarmClock
            if (nextAlarm == null) {
                promise.resolve("No upcoming alarms scheduled on this device.")
                return
            }
            val triggerTimeMs = nextAlarm.triggerTime
            val diffMs = triggerTimeMs - System.currentTimeMillis()
            val sdf = SimpleDateFormat("EEEE, MMM d 'at' h:mm a", Locale.getDefault())
            val timeStr = sdf.format(Date(triggerTimeMs))

            if (diffMs > 0) {
                val totalSeconds = diffMs / 1000
                val hours = totalSeconds / 3600
                val minutes = (totalSeconds % 3600) / 60
                val remainingStr = if (hours > 0) "in ${hours}h ${minutes}m" else "in $minutes minutes"
                promise.resolve("Your next alarm is scheduled for $timeStr ($remainingStr).")
            } else {
                promise.resolve("Your next alarm is scheduled for $timeStr.")
            }
        } catch (e: Exception) {
            promise.resolve("Could not determine next alarm: ${e.message}")
        }
    }

    @ReactMethod
    fun setAlarm(hour: Int, minutes: Int, message: String, skipUi: Boolean, promise: Promise) {
        try {
            val intent = Intent(AlarmClock.ACTION_SET_ALARM).apply {
                putExtra(AlarmClock.EXTRA_HOUR, hour)
                putExtra(AlarmClock.EXTRA_MINUTES, minutes)
                putExtra(AlarmClock.EXTRA_MESSAGE, message)
                putExtra(AlarmClock.EXTRA_SKIP_UI, skipUi)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactApplicationContext.startActivity(intent)
            promise.resolve("Alarm successfully scheduled for %02d:%02d with label '%s'".format(hour, minutes, message))
        } catch (e: Exception) {
            promise.reject("SET_ALARM_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun setTimer(seconds: Int, message: String, skipUi: Boolean, promise: Promise) {
        try {
            val intent = Intent(AlarmClock.ACTION_SET_TIMER).apply {
                putExtra(AlarmClock.EXTRA_LENGTH, seconds)
                putExtra(AlarmClock.EXTRA_MESSAGE, message)
                putExtra(AlarmClock.EXTRA_SKIP_UI, skipUi)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactApplicationContext.startActivity(intent)
            val mins = seconds / 60
            val secs = seconds % 60
            val durationStr = if (mins > 0) "${mins}m ${secs}s" else "${secs}s"
            promise.resolve("Timer successfully started for $durationStr ('$message')")
        } catch (e: Exception) {
            promise.reject("SET_TIMER_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun showAlarms(promise: Promise) {
        try {
            val intent = Intent(AlarmClock.ACTION_SHOW_ALARMS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactApplicationContext.startActivity(intent)
            promise.resolve("Clock and alarms screen opened successfully.")
        } catch (e: Exception) {
            promise.reject("SHOW_ALARMS_FAILED", e.message, e)
        }
    }
}

