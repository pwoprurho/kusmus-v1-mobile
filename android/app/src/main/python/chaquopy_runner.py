import sys
import io
import traceback

# Prevent Matplotlib from attempting to open a GUI window on Android/iOS
try:
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
except ImportError:
    plt = None

def run_code(code_string, globals_dict=None, locals_dict=None):
    """
    Executes a block of Python code, capturing stdout/stderr and matplotlib plots.
    Returns a dictionary of execution metadata.
    """
    if globals_dict is None:
        globals_dict = {}
    if locals_dict is None:
        locals_dict = {}

    # Setup capturing buffers
    stdout_buffer = io.StringIO()
    stderr_buffer = io.StringIO()
    old_stdout = sys.stdout
    old_stderr = sys.stderr
    sys.stdout = stdout_buffer
    sys.stderr = stderr_buffer

    success = True
    error_msg = None
    images = []

    try:
        # Clear existing plots before running code
        if plt:
            plt.clf()
            plt.close('all')

        # Execute code in captured context
        exec(code_string, globals_dict, locals_dict)

        # Check if matplotlib generated any figures
        if plt:
            for fig_num in plt.get_fignums():
                fig = plt.figure(fig_num)
                buf = io.BytesIO()
                fig.savefig(buf, format='png', bbox_inches='tight')
                buf.seek(0)
                import base64
                img_b64 = base64.b64encode(buf.read()).decode('utf-8')
                images.append(img_b64)
                buf.close()

    except Exception as e:
        success = False
        error_msg = traceback.format_exc()
        sys.stderr.write(error_msg)
    finally:
        # Restore streams
        sys.stdout = old_stdout
        sys.stderr = old_stderr

    return {
        "success": success,
        "output": stdout_buffer.getvalue(),
        "error": stderr_buffer.getvalue() if not success else "",
        "images": images
    }
