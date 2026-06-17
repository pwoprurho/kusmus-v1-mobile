import json
import os
import re

def create_custom_tool(tool_name: str, requirements: str, category: str = "Custom"):
    """
    KUSMUS V1.0 - Kushub Tool Factory
    Dynamically generates a new Python tool and saves it to the local Kushub directory.
    """
    try:
        # Convert tool name to a safe snake_case function/file name
        safe_name = re.sub(r'[^a-zA-Z0-9_]', '_', tool_name.lower())
        safe_name = re.sub(r'_+', '_', safe_name).strip('_')
        
        # Create a boilerplate Python script for the new tool
        python_code = f'''import json

def {safe_name}(**kwargs):
    """
    {tool_name} ({category})
    Requirements: {requirements}
    """
    try:
        # TODO: Implement the generated logic here
        
        return json.dumps({{
            "success": True, 
            "message": "Executed {tool_name} successfully.",
            "data": kwargs
        }})
    except Exception as e:
        return json.dumps({{"success": False, "error": str(e)}})
'''

        # Determine the skills directory
        skills_dir = os.path.dirname(os.path.abspath(__file__))
        file_path = os.path.join(skills_dir, f"{safe_name}.py")
        
        # Write the new Python tool
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(python_code)
            
        summary = f"Successfully generated tool '{tool_name}' ({safe_name}.py). The scaffold has been added to the Kushub skills directory."
        
        return json.dumps({
            "success": True, 
            "message": summary
        })
        
    except Exception as e:
        return json.dumps({"success": False, "error": str(e)})