import urllib.request
import os
import time

url = "https://dl.google.com/android/repository/android-ndk-r27d-windows.zip"
file_path = r"C:\Users\Administrator\android-sdk\.temp\android-ndk-r27d-windows.zip"
chunk_size = 1024 * 1024 * 5 # 5MB chunks

req = urllib.request.Request(url, method='HEAD')
try:
    with urllib.request.urlopen(req, timeout=10) as response:
        total_size = int(response.headers.get('Content-Length', 0))
except Exception as e:
    print(f"Failed to get file size: {e}")
    total_size = 850000000 # fallback if HEAD fails

print(f"Total expected size: {total_size / (1024*1024):.1f} MB")

downloaded = 0
if os.path.exists(file_path):
    downloaded = os.path.getsize(file_path)

print(f"Starting from {downloaded / (1024*1024):.1f} MB")

while downloaded < total_size or total_size == 850000000:
    end = min(downloaded + chunk_size - 1, total_size - 1) if total_size != 850000000 else downloaded + chunk_size - 1
    req = urllib.request.Request(url)
    req.add_header('Range', f'bytes={downloaded}-{end}')
    
    try:
        print(f"Downloading {downloaded / (1024*1024):.1f} MB to {end / (1024*1024):.1f} MB...")
        with urllib.request.urlopen(req, timeout=20) as response:
            chunk = response.read()
            if not chunk:
                if response.status in [416, 200]: # Range not satisfiable or full file sent
                    break
            with open(file_path, 'ab') as f:
                f.write(chunk)
            downloaded += len(chunk)
            
            # If server ignored range and gave full file
            if response.status == 200:
                print("Server ignored Range header, got 200 OK.")
                break
                
    except urllib.error.HTTPError as e:
        if e.code == 416: # Range Not Satisfiable (we reached the end)
            print("Reached end of file (416).")
            break
        print(f"HTTP Error: {e.code}. Retrying...")
        time.sleep(1)
    except Exception as e:
        print(f"Error: {e}. Retrying...")
        time.sleep(1)

print("Download loop finished. Verifying extraction can proceed...")
