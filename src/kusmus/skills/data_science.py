import io
import base64
import json

def generate_data_plot(code: str):
    """
    KUSMUS V1.0 - Data Science Visualizer
    Executes matplotlib code and returns the plot as a base64 image.
    """
    try:
        import matplotlib
        matplotlib.use('Agg')  # Use headless backend
        import matplotlib.pyplot as plt
        import numpy as np
        import pandas as pd
        
        # Clear any existing plots
        plt.clf()
        
        # Execute the AI-generated code
        # We provide plt, np, and pd in the local execution context
        local_env = {"plt": plt, "np": np, "pd": pd}
        exec(code, {}, local_env)
        
        # Save the plot to a bytes buffer
        buf = io.BytesIO()
        plt.savefig(buf, format='png', bbox_inches='tight', dpi=150)
        buf.seek(0)
        
        # Encode to base64
        img_base64 = base64.b64encode(buf.read()).decode('utf-8')
        
        # Clear figure to free memory
        plt.close('all')
        
        return json.dumps({
            "success": True,
            "data": {"type": "image/png", "data": img_base64},
            "message": "Visualization generated successfully."
        })
    except Exception as e:
        return json.dumps({"success": False, "error": str(e)})