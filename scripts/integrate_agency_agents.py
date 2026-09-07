import os
import shutil
import subprocess
import tempfile
import sys

def main():
    # Target directory option: workspace or global
    print("Welcome to the Agency Agents to Antigravity Customizations Integrator!")
    print("1. Integrate as Workspace Skills (located at .agents/skills/)")
    print("2. Integrate as Global Skills (located at ~/.gemini/config/skills/)")
    
    choice = input("Select destination [1/2, default: 1]: ").strip()
    if choice == '2':
        dest_root = os.path.expanduser("~/.gemini/config/skills")
    else:
        dest_root = os.path.abspath(".agents/skills")
        
    os.makedirs(dest_root, exist_ok=True)
    
    # Clone the agency-agents repo to a temp directory
    with tempfile.TemporaryDirectory() as temp_dir:
        print("Cloning msitarzewski/agency-agents repository...")
        try:
            subprocess.run(
                ["git", "clone", "https://github.com/msitarzewski/agency-agents.git", temp_dir],
                check=True
            )
        except Exception as e:
            print(f"Error cloning repository: {e}")
            sys.exit(1)
            
        # Traverse the directories to find agency agent markdown files
        ignored_dirs = {'.git', '.github', 'scripts', 'docs', 'images', 'templates'}
        
        count = 0
        for item in os.listdir(temp_dir):
            item_path = os.path.join(temp_dir, item)
            if os.path.isdir(item_path) and item not in ignored_dirs:
                division = item
                for file_name in os.listdir(item_path):
                    if file_name.endswith('.md'):
                        file_path = os.path.join(item_path, file_name)
                        
                        # Read the content
                        with open(file_path, 'r', encoding='utf-8') as f:
                            content = f.read()
                            
                        agent_id = os.path.splitext(file_name)[0]
                        skill_name = f"agency-{division}-{agent_id}"
                        
                        skill_dir = os.path.join(dest_root, skill_name)
                        os.makedirs(skill_dir, exist_ok=True)
                        
                        dest_file = os.path.join(skill_dir, "SKILL.md")
                        with open(dest_file, 'w', encoding='utf-8') as f_out:
                            f_out.write(content)
                        count += 1
                        
        print(f"\nSuccessfully integrated {count} agency agents as skills into: {dest_root}")
        print("You can now view and trigger them using Antigravity customizations.")

if __name__ == '__main__':
    main()
