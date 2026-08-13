import os
from PIL import Image

src_img_path = r"C:\Users\Administrator\.gemini\antigravity-ide\brain\129af127-d257-4832-988e-37aa6162128d\media__1786204595689.png"
base_res_path = r"C:\kusmus_AI\android\app\src\main\res"

sizes = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192
}

try:
    with Image.open(src_img_path) as img:
        # ensure it's RGBA
        img = img.convert("RGBA")
        
        for folder, size in sizes.items():
            resized_img = img.resize((size, size), Image.Resampling.LANCZOS)
            target_folder = os.path.join(base_res_path, folder)
            if not os.path.exists(target_folder):
                os.makedirs(target_folder)
                
            launcher_path = os.path.join(target_folder, "ic_launcher.png")
            round_launcher_path = os.path.join(target_folder, "ic_launcher_round.png")
            
            resized_img.save(launcher_path, format="PNG")
            resized_img.save(round_launcher_path, format="PNG")
            print(f"Saved {size}x{size} to {folder}")
            
    print("All icons generated successfully.")
except Exception as e:
    print(f"Error: {e}")
