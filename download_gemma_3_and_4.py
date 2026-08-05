import os
import subprocess

def get_token():
    env_path = r"C:\kusmus_AI\.env"
    if not os.path.exists(env_path):
        print("Warning: .env file not found. Downloads will proceed without authorization.")
        return None
    with open(env_path, 'r') as f:
        for line in f:
            if line.strip().startswith("HF_ACCESS_TOKEN="):
                return line.strip().split("=", 1)[1]
    print("Warning: HF_ACCESS_TOKEN not found in .env. Downloads will proceed without authorization.")
    return None

def download_file(url, dest_path, name, token):
    print(f"\n=======================================================")
    print(f"Downloading {name}...")
    print(f"Target: {dest_path}")
    print(f"=======================================================")
    
    if os.path.exists(dest_path):
        print(f"File already exists. Skipping.")
        return

    cmd = ["curl.exe", "-L"]
    if token:
        cmd += ["-H", f"Authorization: Bearer {token}"]
    cmd += ["-o", dest_path, url]

    subprocess.run(cmd)

def main():
    token = get_token()
    target_dir = r"D:\models"
    os.makedirs(target_dir, exist_ok=True)

    # 1. Gemma 3 1B IT (Dispatcher)
    gemma3_url = "https://hf-mirror.com/bartowski/google_gemma-3-1b-it-GGUF/resolve/main/google_gemma-3-1b-it-Q4_K_M.gguf"
    gemma3_dest = os.path.join(target_dir, "google_gemma-3-1b-it-Q4_K_M.gguf")
    download_file(gemma3_url, gemma3_dest, "Gemma 3 1B (Dispatcher)", token)

    # 2. Gemma 4 2B Uncensored (Vision Model)
    gemma4_url = "https://hf-mirror.com/HauhauCS/Gemma-4-E2B-Uncensored-HauhauCS-Aggressive/resolve/main/Gemma-4-E2B-Uncensored-HauhauCS-Aggressive-IQ3_M.gguf"
    gemma4_dest = os.path.join(target_dir, "Gemma-4-E2B-Uncensored-HauhauCS-Aggressive-IQ3_M.gguf")
    download_file(gemma4_url, gemma4_dest, "Gemma 4 2B Uncensored (Vision)", token)

    # 3. Gemma 4 mmproj (Vision Projection component)
    mmproj_url = "https://hf-mirror.com/HauhauCS/Gemma-4-E2B-Uncensored-HauhauCS-Aggressive/resolve/main/mmproj-Gemma-4-E2B-Uncensored-HauhauCS-Aggressive-f16.gguf"
    mmproj_dest = os.path.join(target_dir, "mmproj-Gemma-4-E2B-Uncensored-HauhauCS-Aggressive-f16.gguf")
    download_file(mmproj_url, mmproj_dest, "Gemma 4 Vision mmproj", token)

if __name__ == "__main__":
    main()
