import os
import shutil
import getpass

def get_size(path):
    total = 0
    if os.path.isfile(path):
        total = os.path.getsize(path)
    elif os.path.isdir(path):
        for dirpath, _, filenames in os.walk(path):
            for f in filenames:
                fp = os.path.join(dirpath, f)
                if not os.path.islink(fp):
                    total += os.path.getsize(fp)
    return total

def format_size(bytes_size):
    for unit in ['B', 'KB', 'MB', 'GB', 'TB']:
        if bytes_size < 1024.0:
            return f"{bytes_size:.2f} {unit}"
        bytes_size /= 1024.0

def force_delete(path):
    try:
        if os.path.isfile(path) or os.path.islink(path):
            os.remove(path)
        elif os.path.isdir(path):
            shutil.rmtree(path, ignore_errors=True)
        return True
    except Exception as e:
        return False

def clean_directory(directory_path):
    if not os.path.exists(directory_path):
        return 0

    print(f"Cleaning {directory_path}...")
    freed_space = 0
    
    try:
        items = os.listdir(directory_path)
    except PermissionError:
        print(f"  -> Permission denied: Cannot list contents of {directory_path}")
        return 0
    except Exception as e:
        print(f"  -> Error listing contents of {directory_path}: {e}")
        return 0
        
    for item in items:
        item_path = os.path.join(directory_path, item)
        size = get_size(item_path)
        
        if force_delete(item_path):
            freed_space += size
            
    return freed_space

def main():
    username = getpass.getuser()
    
    # Common cache and temp directories
    targets = [
        # Windows Temp
        os.path.join(os.environ.get('TEMP', f"C:\\Users\\{username}\\AppData\\Local\\Temp")),
        os.environ.get('WINDIR', 'C:\\Windows') + '\\Temp',
        
        # Gradle / Android caches
        f"C:\\Users\\{username}\\.gradle\\caches",
        f"C:\\Users\\{username}\\.gradle\\daemon",
        f"C:\\Users\\{username}\\.android\\cache",
        
        # NPM / Yarn / React Native caches
        f"C:\\Users\\{username}\\AppData\\Local\\npm-cache",
        f"C:\\Users\\{username}\\AppData\\Local\\Yarn\\Cache",
        "C:\\kusmus_AI\\node_modules\\.cache",
    ]
    
    total_freed = 0
    print("Starting system cleanup...")
    print("-" * 40)
    
    for target in targets:
        freed = clean_directory(target)
        if freed > 0:
            total_freed += freed
            print(f"  -> Freed {format_size(freed)} from {target}")
            
    print("-" * 40)
    print(f"Cleanup Complete! Total space freed: {format_size(total_freed)}")
    print("Tip: Emptying the Windows Recycle Bin can free even more space.")

if __name__ == "__main__":
    main()
