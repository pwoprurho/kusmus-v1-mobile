import os
import subprocess
import time
import sys
import glob

ADB = r"C:\Users\Administrator\android-sdk\platform-tools\adb.exe"
CHUNK_SIZE = 100 * 1024 * 1024  # 100MB

def push_large_file(file_path, dest_dir):
    filename = os.path.basename(file_path)
    file_size = os.path.getsize(file_path)
    print(f"Pushing {filename} ({file_size / 1024 / 1024:.2f} MB)")
    
    parts = []
    with open(file_path, "rb") as f:
        part_num = 0
        while True:
            chunk = f.read(CHUNK_SIZE)
            if not chunk:
                break
            part_name = f"{filename}.part{part_num:03d}"
            part_path = os.path.join(os.path.dirname(file_path), part_name)
            
            # Create local chunk
            with open(part_path, "wb") as pf:
                pf.write(chunk)
            
            # Push chunk
            remote_part = f"{dest_dir}/{part_name}"
            success = False
            for retry in range(5):
                print(f"Pushing {part_name} (Attempt {retry+1})...")
                res = subprocess.run([ADB, "push", part_path, remote_part], capture_output=True, text=True)
                if res.returncode == 0:
                    success = True
                    break
                else:
                    print(f"Failed to push {part_name}: {res.stderr}")
                    time.sleep(2)
            
            # Cleanup local chunk
            os.remove(part_path)
            
            if not success:
                print(f"Failed to push {part_name} after 5 retries. Aborting.")
                sys.exit(1)
                
            parts.append(remote_part)
            part_num += 1
            
    print("All parts pushed successfully. Merging on device...")
    
    # Merge parts on device
    remote_final = f"{dest_dir}/{filename}"
    cat_command = f"cat {' '.join(parts)} > {remote_final}"
    res = subprocess.run([ADB, "shell", cat_command], capture_output=True, text=True)
    if res.returncode != 0:
        print(f"Failed to merge parts: {res.stderr}")
        sys.exit(1)
        
    print("Merge successful. Cleaning up remote parts...")
    rm_command = f"rm {' '.join(parts)}"
    subprocess.run([ADB, "shell", rm_command])
    print("Done!")

if __name__ == "__main__":
    push_large_file(r"D:\models\Gemma-4-E2B-Uncensored-HauhauCS-Aggressive-IQ3_M.gguf", "/sdcard/Download")
