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

def generate_pdf_report(title: str, content: str):
    """
    KUSMUS V1.0 - PDF Export Service
    Generates a PDF report using reportlab and returns it as a base64 string.
    """
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen import canvas
        import textwrap
        
        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=letter)
        width, height = letter
        
        c.setFont("Helvetica-Bold", 16)
        c.drawString(72, height - 72, title)
        
        c.setFont("Helvetica", 12)
        textobject = c.beginText()
        textobject.setTextOrigin(72, height - 100)
        
        # Basic text wrapping
        lines = content.split('\n')
        for line in lines:
            wrapped = textwrap.wrap(line, width=80)
            for w_line in wrapped:
                textobject.textLine(w_line)
            if not wrapped:
                textobject.textLine("") # Handle empty lines
                
        c.drawText(textobject)
        c.showPage()
        c.save()
        
        buf.seek(0)
        pdf_base64 = base64.b64encode(buf.read()).decode('utf-8')
        
        return json.dumps({
            "success": True,
            "data": {"type": "application/pdf", "data": pdf_base64},
            "message": "PDF generated successfully."
        })
    except ImportError:
        return json.dumps({"success": False, "error": "reportlab is not installed."})
    except Exception as e:
        return json.dumps({"success": False, "error": str(e)})