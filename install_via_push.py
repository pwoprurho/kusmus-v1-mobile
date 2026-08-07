import subprocess
import os

adb_path = r"C:\Users\Administrator\AndroidSDK\platform-tools\adb.exe"
apk_path = r"C:\kusmus_AI\android\app\build\outputs\apk\release\Kusmus-AI.apk"
#apk_path = r"C:\kusmus_AI\android\app\build\outputs\apk\release\Kusmus-AI.apk"
device_dest = "/data/local/tmp/Kusmus-AI.apk"

if not os.path.exists(apk_path):
    print("Error: APK does not exist.")
else:
    print(f"Pushing APK to {device_dest}...")
    push_res = subprocess.run([adb_path, "push", apk_path, device_dest], capture_output=True, text=True, timeout=120)
    print("Push STDOUT:", push_res.stdout)
    print("Push STDERR:", push_res.stderr)
    
    print("Installing via shell pm install...")
    install_res = subprocess.run([adb_path, "shell", "pm", "install", "-r", "-d", device_dest], capture_output=True, text=True, timeout=120)
    print("Install STDOUT:")
    print(install_res.stdout)
    print("Install STDERR:")
    print(install_res.stderr)
