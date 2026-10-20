"""
KUSMUS Agenda Sentinel Python Bridge
Provides native Android device alarms, timers, and clock interface.
Supports both Chaquopy ('from java import jclass') and PyJNIus ('jnius') runtimes.
"""
import sys

def _get_jclass():
    """
    Dynamically resolves the Java class bridge (Chaquopy or PyJNIus)
    without raising IDE lint errors when inspected outside Android.
    """
    try:
        from java import jclass  # type: ignore # Chaquopy native bridge
        return jclass
    except ImportError:
        pass

    try:
        from jnius import autoclass  # type: ignore # PyJNIus bridge
        return autoclass
    except ImportError:
        pass

    return None

def _get_android_context():
    jclass = _get_jclass()
    if not jclass:
        return None
    try:
        Python = jclass('com.chaquo.python.Python')
        return Python.getPlatform().getApplication()
    except Exception:
        try:
            mActivity = jclass('org.kivy.android.PythonActivity').mActivity
            return mActivity.getApplicationContext()
        except Exception:
            return None

def set_alarm(hour: int, minutes: int = 0, message: str = "Kusmus Alarm", skip_ui: bool = False) -> str:
    """
    Sets a native Android device alarm at the specified hour (0-23) and minutes (0-59).
    """
    jclass = _get_jclass()
    context = _get_android_context()
    if not context or not jclass:
        return "Native Android context unavailable (running outside Android runtime)."

    try:
        Intent = jclass('android.content.Intent')
        AlarmClock = jclass('android.provider.AlarmClock')

        intent = Intent(AlarmClock.ACTION_SET_ALARM)
        intent.putExtra(AlarmClock.EXTRA_HOUR, int(hour))
        intent.putExtra(AlarmClock.EXTRA_MINUTES, int(minutes))
        intent.putExtra(AlarmClock.EXTRA_MESSAGE, str(message))
        intent.putExtra(AlarmClock.EXTRA_SKIP_UI, bool(skip_ui))
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        return f"Alarm successfully scheduled for {int(hour):02d}:{int(minutes):02d} with label '{message}'"
    except Exception as e:
        return f"Failed to set alarm: {str(e)}"

def set_timer(seconds: int, message: str = "Kusmus Timer", skip_ui: bool = False) -> str:
    """
    Sets a native Android device countdown timer for the specified duration in seconds.
    """
    jclass = _get_jclass()
    context = _get_android_context()
    if not context or not jclass:
        return "Native Android context unavailable (running outside Android runtime)."

    try:
        Intent = jclass('android.content.Intent')
        AlarmClock = jclass('android.provider.AlarmClock')

        intent = Intent(AlarmClock.ACTION_SET_TIMER)
        intent.putExtra(AlarmClock.EXTRA_LENGTH, int(seconds))
        intent.putExtra(AlarmClock.EXTRA_MESSAGE, str(message))
        intent.putExtra(AlarmClock.EXTRA_SKIP_UI, bool(skip_ui))
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)

        mins = int(seconds) // 60
        secs = int(seconds) % 60
        duration_str = f"{mins}m {secs}s" if mins > 0 else f"{secs}s"
        return f"Timer successfully started for {duration_str} ('{message}')"
    except Exception as e:
        return f"Failed to set timer: {str(e)}"

def show_alarms() -> str:
    """
    Opens the Android clock application displaying all configured alarms.
    """
    jclass = _get_jclass()
    context = _get_android_context()
    if not context or not jclass:
        return "Native Android context unavailable (running outside Android runtime)."

    try:
        Intent = jclass('android.content.Intent')
        AlarmClock = jclass('android.provider.AlarmClock')

        intent = Intent(AlarmClock.ACTION_SHOW_ALARMS)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        return "Clock and alarms screen opened successfully."
    except Exception as e:
        return f"Failed to open alarms: {str(e)}"

def get_next_alarm() -> str:
    """
    Queries Android's AlarmManager for the next scheduled alarm trigger time.
    """
    jclass = _get_jclass()
    context = _get_android_context()
    if not context or not jclass:
        return "Native Android context unavailable (running outside Android runtime)."

    try:
        from datetime import datetime

        Context = jclass('android.content.Context')
        alarm_manager = context.getSystemService(Context.ALARM_SERVICE)
        next_alarm = alarm_manager.getNextAlarmClock()

        if next_alarm is None:
            return "No upcoming alarms scheduled on this device."

        trigger_time_ms = next_alarm.getTriggerTime()
        dt = datetime.fromtimestamp(trigger_time_ms / 1000.0)
        now = datetime.now()
        diff = dt - now

        time_str = dt.strftime("%A, %b %d at %I:%M %p")
        if diff.total_seconds() > 0:
            total_seconds = int(diff.total_seconds())
            hours, remainder = divmod(total_seconds, 3600)
            minutes, _ = divmod(remainder, 60)
            if hours > 0:
                remaining_str = f"in {hours}h {minutes}m"
            else:
                remaining_str = f"in {minutes} minutes"
            return f"Your next alarm is scheduled for {time_str} ({remaining_str})."
        else:
            return f"Your next alarm is scheduled for {time_str}."
    except Exception as e:
        return f"Could not determine next alarm: {str(e)}"
