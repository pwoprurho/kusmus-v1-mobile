import os
import sys
import io
import ast
import json
import queue
import threading
import traceback
import shlex
import code as py_code
import urllib.request
import zipfile
import re
import shutil

# User packages directory for runtime pip installations
USER_PACKAGES_DIR = "/data/data/org.kusmus/files/user_packages"
if not os.path.exists(USER_PACKAGES_DIR):
    try:
        os.makedirs(USER_PACKAGES_DIR, exist_ok=True)
    except Exception:
        pass

if USER_PACKAGES_DIR not in sys.path:
    sys.path.insert(0, USER_PACKAGES_DIR)

class SecurityError(Exception):
    pass

class ASTSecurityChecker(ast.NodeVisitor):
    # Modules are permitted for import; only dangerous functions/methods are blocked
    BLOCKED_MODULES = set()

    BLOCKED_CALLS = {
        'eval', 'exec', 'compile', '__import__'
    }

    BLOCKED_ATTRIBUTES = {
        ('shutil', 'rmtree'),
        ('os', 'system'),
        ('os', 'popen'),
        ('os', 'spawn'),
        ('os', 'exec'),
        ('os', 'execl'),
        ('os', 'execle'),
        ('os', 'execlp'),
        ('os', 'execlpe'),
        ('os', 'execv'),
        ('os', 'execve'),
        ('os', 'execvp'),
        ('os', 'execvpe'),
        ('os', 'remove'),
        ('os', 'unlink'),
        ('os', 'rmdir'),
        ('subprocess', 'Popen'),
        ('subprocess', 'run'),
        ('subprocess', 'call'),
        ('subprocess', 'check_output'),
        ('subprocess', 'check_call'),
        ('pty', 'spawn'),
        ('sys', 'exit'),
    }

    def __init__(self, allow_repl_eval=False):
        self.allow_repl_eval = allow_repl_eval
        self.errors = []

    def visit_Import(self, node):
        for alias in node.names:
            base_mod = alias.name.split('.')[0]
            if base_mod in self.BLOCKED_MODULES:
                self.errors.append(f"Import of '{alias.name}' is restricted by KUSMUS sandbox.")
            # Also catch direct imports of attributes like 'import os.system'
            parts = alias.name.split('.')
            if len(parts) >= 2:
                target = (parts[0], parts[1])
                if target in self.BLOCKED_ATTRIBUTES:
                    self.errors.append(f"Import of '{alias.name}' is restricted by KUSMUS sandbox.")
        self.generic_visit(node)

    def visit_ImportFrom(self, node):
        if node.module:
            base_mod = node.module.split('.')[0]
            if base_mod in self.BLOCKED_MODULES:
                self.errors.append(f"Import from '{node.module}' is restricted by KUSMUS sandbox.")
            for alias in node.names:
                target = (base_mod, alias.name)
                if target in self.BLOCKED_ATTRIBUTES:
                    self.errors.append(f"Import of '{alias.name}' from '{node.module}' is restricted by KUSMUS sandbox.")
                elif not self.allow_repl_eval and alias.name in self.BLOCKED_CALLS:
                    self.errors.append(f"Import of '{alias.name}' from '{node.module}' is restricted.")
        self.generic_visit(node)

    def visit_Call(self, node):
        # Check direct calls like eval() or exec()
        if isinstance(node.func, ast.Name):
            if not self.allow_repl_eval and node.func.id in self.BLOCKED_CALLS:
                self.errors.append(f"Direct call to '{node.func.id}()' is restricted.")

        # Check attribute calls like os.system() or shutil.rmtree()
        if isinstance(node.func, ast.Attribute) and isinstance(node.func.value, ast.Name):
            target = (node.func.value.id, node.func.attr)
            if target in self.BLOCKED_ATTRIBUTES:
                self.errors.append(f"Call to '{target[0]}.{target[1]}()' is restricted by KUSMUS sandbox.")

        self.generic_visit(node)


def validate_code_security(code_str: str, allow_eval: bool = True) -> tuple[bool, str]:
    """
    Validates Python code against security policies using AST analysis.
    Returns (is_safe, error_message).
    """
    try:
        tree = ast.parse(code_str)
    except SyntaxError as e:
        # Syntax errors are allowed to pass to compiler/REPL to display normal syntax errors
        return True, ""

    checker = ASTSecurityChecker(allow_repl_eval=allow_eval)
    checker.visit(tree)

    if checker.errors:
        return False, "; ".join(checker.errors)
    return True, ""


class StdinPipe(io.TextIOBase):
    """
    Thread-safe stdin buffer supporting interactive input() and read operations.
    """
    def __init__(self):
        super().__init__()
        self._queue = queue.Queue()
        self._buffer = ""
        self._lock = threading.Lock()

    def write_input(self, text: str):
        self._queue.put(text)

    def readable(self):
        return True

    def readline(self, size=-1):
        with self._lock:
            # If buffer has a newline, return up to it
            while "\n" not in self._buffer:
                try:
                    chunk = self._queue.get(timeout=120)
                    self._buffer += chunk
                except queue.Empty:
                    return ""

            newline_pos = self._buffer.find("\n")
            line = self._buffer[:newline_pos + 1]
            self._buffer = self._buffer[newline_pos + 1:]
            return line

    def read(self, size=-1):
        with self._lock:
            if not self._buffer:
                try:
                    self._buffer = self._queue.get(timeout=120)
                except queue.Empty:
                    return ""
            if size == -1 or size >= len(self._buffer):
                res = self._buffer
                self._buffer = ""
                return res
            else:
                res = self._buffer[:size]
                self._buffer = self._buffer[size:]
                return res


class OutputCallbackPipe(io.TextIOBase):
    """
    Redirects stdout/stderr to a streaming callback function or Java object.
    """
    def __init__(self, callback, is_stderr=False):
        super().__init__()
        self.callback = callback
        self.is_stderr = is_stderr

    def writable(self):
        return True

    def write(self, s):
        if self.callback and s is not None:
            text = str(s)
            if text:
                try:
                    if hasattr(self.callback, 'emit'):
                        self.callback.emit(text, self.is_stderr)
                    elif callable(self.callback):
                        self.callback(text, self.is_stderr)
                except Exception:
                    pass
        return len(s) if s else 0

    def flush(self):
        pass


class TerminalSession:
    """
    Interactive Python REPL session with AST sandboxing, variable injection,
    and streaming I/O.
    """
    def __init__(self, output_callback=None):
        self.output_callback = output_callback
        self.stdin_pipe = StdinPipe()
        self.stdout_pipe = OutputCallbackPipe(output_callback, is_stderr=False)
        self.stderr_pipe = OutputCallbackPipe(output_callback, is_stderr=True)

        self.globals_dict = {
            '__name__': '__main__',
            '__doc__': None,
            '__package__': None,
        }
        self.console = py_code.InteractiveConsole(locals=self.globals_dict)

        self.lock = threading.Lock()
        self._active_thread = None

    def set_output_callback(self, callback):
        self.output_callback = callback
        self.stdout_pipe.callback = callback
        self.stderr_pipe.callback = callback

    def emit(self, text: str, is_error: bool = False):
        if self.output_callback:
            try:
                if hasattr(self.output_callback, 'emit'):
                    self.output_callback.emit(str(text), is_error)
                elif callable(self.output_callback):
                    self.output_callback(str(text), is_error)
            except Exception:
                pass

    def inject_variable(self, name: str, json_str: str) -> bool:
        """
        Injects a JSON-serializable variable directly into the session globals.
        """
        try:
            val = json.loads(json_str)
            with self.lock:
                self.globals_dict[name] = val
            return True
        except Exception as e:
            self.emit(f"Failed to inject variable '{name}': {e}\n", is_error=True)
            return False

    def _execute_pip(self, cmd_line: str):
        """
        Executes a pip command dynamically inside the Chaquopy environment.
        Packages are installed to USER_PACKAGES_DIR and immediately made available on sys.path.
        Uses direct pure-Python wheel extraction to completely eliminate _in_process.py subprocess errors.
        """
        parts = shlex.split(cmd_line.strip())
        if parts and parts[0] in ('pip', 'pip3'):
            parts = parts[1:]

        if not parts:
            self.emit("Usage: pip <command> [options] (e.g. pip install <package>, pip list, pip uninstall <package>)\n")
            return

        command = parts[0].lower()
        args = parts[1:]

        # Handle 'pip list'
        if command == 'list':
            self.emit(f"\x1b[1m{'Package':<32} {'Version':<16} {'Source'}\x1b[0m\n")
            self.emit("-" * 64 + "\n")
            seen = set()
            if os.path.exists(USER_PACKAGES_DIR):
                for entry in sorted(os.listdir(USER_PACKAGES_DIR)):
                    if entry.endswith('.dist-info'):
                        folder_base = entry[:-len('.dist-info')]
                        seg = folder_base.split('-')
                        if len(seg) >= 2:
                            p_name = '-'.join(seg[:-1])
                            p_ver = seg[-1]
                            seen.add(p_name.lower())
                            self.emit(f"{p_name:<32} {p_ver:<16} [user_packages]\n")
            for mod_name in sorted(['flask', 'jinja2', 'werkzeug', 'markupsafe', 'itsdangerous', 'click', 'numpy', 'scipy', 'sympy', 'pip']):
                if mod_name.lower() not in seen:
                    try:
                        m = __import__(mod_name)
                        v = getattr(m, '__version__', 'bundled')
                        self.emit(f"{mod_name:<32} {v:<16} [pre-bundled]\n")
                    except Exception:
                        pass
            return

        # Handle 'pip uninstall <pkg>'
        if command in ('uninstall', 'remove'):
            targets = [a for a in args if not a.startswith('-') and a.lower() != '-y']
            if not targets:
                self.emit("Usage: pip uninstall <package_name>\n")
                return
            for pkg in targets:
                clean = pkg.strip().lower()
                normalized = clean.replace('-', '_')
                removed = False
                if os.path.exists(USER_PACKAGES_DIR):
                    for entry in os.listdir(USER_PACKAGES_DIR):
                        entry_lower = entry.lower()
                        if (
                            entry_lower == clean
                            or entry_lower == normalized
                            or entry_lower.startswith(normalized + '-')
                            or entry_lower.startswith(clean + '-')
                        ):
                            full_path = os.path.join(USER_PACKAGES_DIR, entry)
                            try:
                                if os.path.isdir(full_path):
                                    shutil.rmtree(full_path)
                                else:
                                    os.remove(full_path)
                                removed = True
                            except Exception as rm_err:
                                self.emit(f"Could not remove {entry}: {rm_err}\n", is_error=True)
                if removed:
                    self.emit(f"\x1b[32mSuccessfully uninstalled {clean}\x1b[0m\n")
                else:
                    self.emit(f"\x1b[33mPackage '{clean}' not found in user packages.\x1b[0m\n")
            import importlib
            importlib.invalidate_caches()
            return

        # Handle 'pip install'
        if command == 'install':
            target_pkgs = [a for a in args if not a.startswith('-')]
            if target_pkgs:
                self.emit(f"\x1b[36m[Kusmus Engine] Installing pure-python package(s): {', '.join(target_pkgs)}...\x1b[0m\n")
                all_ok = True
                for pkg in target_pkgs:
                    success = self._install_wheel_package(pkg)
                    if not success:
                        all_ok = False

                if USER_PACKAGES_DIR not in sys.path:
                    sys.path.insert(0, USER_PACKAGES_DIR)
                import importlib
                importlib.invalidate_caches()

                if all_ok:
                    self.emit(f"\x1b[32m✔ All package requirements satisfied.\x1b[0m\n")
                    return
                else:
                    self.emit(f"\x1b[33m[Kusmus Engine] Attempting binary pip fallback...\x1b[0m\n")

            # Fallback to standard pip CLI with strict binary-only flag to prevent _in_process.py
            pip_args = [
                'install',
                '--target', USER_PACKAGES_DIR,
                '--no-user',
                '--only-binary=:all:',
                '--no-build-isolation',
                '--extra-index-url', 'https://chaquo.com/pypi-13.1',
            ]
            has_target = any(a == '--target' or a.startswith('--target=') for a in args)
            if not has_target:
                pip_args.extend(args)
            else:
                pip_args = ['install', '--only-binary=:all:', '--no-build-isolation'] + args

            try:
                try:
                    from pip._internal.cli.main import main as pip_main
                except ImportError:
                    import pip
                    pip_main = pip.main

                exit_code = pip_main(pip_args)
                if exit_code == 0:
                    self.emit(f"\x1b[32m[Kusmus Engine] Successfully executed pip {' '.join(parts)}\x1b[0m\n")
                    if USER_PACKAGES_DIR not in sys.path:
                        sys.path.insert(0, USER_PACKAGES_DIR)
                    import importlib
                    importlib.invalidate_caches()
                else:
                    self.emit(f"\x1b[33m[Kusmus Engine] pip returned status code: {exit_code}\x1b[0m\n", is_error=True)
            except Exception as e:
                self.emit(f"\x1b[31m[Kusmus Engine] Pip error: {e}\x1b[0m\n", is_error=True)
            return

        self.emit(f"Unknown or unsupported pip command: '{command}'. Supported commands: install, list, uninstall\n")

    def _install_wheel_package(self, pkg_spec: str, visited=None) -> bool:
        """
        Downloads and extracts a pure-Python wheel (.whl) directly from PyPI.
        Completely bypasses pip's PEP 517 subprocess execution (_in_process.py).
        """
        if visited is None:
            visited = set()

        clean_name = re.split(r'[<>=!~]', pkg_spec.strip())[0].strip().lower()
        if not clean_name or clean_name in visited:
            return True
        visited.add(clean_name)

        # Check if already installed
        if os.path.exists(USER_PACKAGES_DIR):
            normalized = clean_name.replace('-', '_')
            matches = [
                d for d in os.listdir(USER_PACKAGES_DIR)
                if (d.lower().startswith(normalized + '-') or d.lower().startswith(clean_name + '-')) and d.endswith('.dist-info')
            ]
            if matches:
                self.emit(f"Requirement already satisfied: {clean_name}\n")
                return True

        self.emit(f"Fetching metadata for '{clean_name}' from PyPI...\n")
        try:
            url = f"https://pypi.org/pypi/{clean_name}/json"
            req = urllib.request.Request(url, headers={'User-Agent': 'Kusmus-Android/1.0'})
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(resp.read().decode('utf-8'))

            releases = data.get('urls', [])
            wheel_url = None
            wheel_filename = None

            # Priority 1: py3-none-any or py2.py3-none-any (universal pure-python wheel)
            for r in releases:
                fn = r.get('filename', '')
                if r.get('packagetype') == 'bdist_wheel' and ('none-any.whl' in fn or 'py3-none-any' in fn):
                    wheel_url = r.get('url')
                    wheel_filename = fn
                    break

            # Priority 2: any wheel available
            if not wheel_url:
                for r in releases:
                    fn = r.get('filename', '')
                    if r.get('packagetype') == 'bdist_wheel':
                        wheel_url = r.get('url')
                        wheel_filename = fn
                        break

            if not wheel_url:
                self.emit(f"\x1b[31m[Kusmus Engine] No pre-built wheel found for '{clean_name}'.\x1b[0m\n", is_error=True)
                return False

            self.emit(f"Downloading {wheel_filename}...\n")
            dl_req = urllib.request.Request(wheel_url, headers={'User-Agent': 'Kusmus-Android/1.0'})
            with urllib.request.urlopen(dl_req, timeout=90) as dl_resp:
                wheel_bytes = dl_resp.read()

            self.emit(f"Extracting to user packages...\n")
            with zipfile.ZipFile(io.BytesIO(wheel_bytes)) as zf:
                zf.extractall(USER_PACKAGES_DIR)

                metadata_files = [m for m in zf.namelist() if m.endswith('.dist-info/METADATA')]
                dependencies = []
                if metadata_files:
                    meta_content = zf.read(metadata_files[0]).decode('utf-8', errors='ignore')
                    for line in meta_content.splitlines():
                        if line.startswith('Requires-Dist:'):
                            req_str = line.replace('Requires-Dist:', '').strip()
                            if ';' in req_str:
                                req_part, marker_part = req_str.split(';', 1)
                                if 'extra ==' in marker_part or 'extra==' in marker_part:
                                    continue
                                dep_name = req_part.strip()
                            else:
                                dep_name = req_str.strip()
                            if dep_name:
                                dependencies.append(dep_name)

            self.emit(f"\x1b[32m✔ Successfully installed {clean_name}\x1b[0m\n")

            # Recursively install dependencies
            for dep in dependencies:
                dep_clean = re.split(r'[<>=!~]', dep)[0].strip()
                if dep_clean and dep_clean.lower() not in visited:
                    self._install_wheel_package(dep_clean, visited)

            return True
        except Exception as e:
            self.emit(f"\x1b[31m[Kusmus Engine] Failed to install '{clean_name}': {e}\x1b[0m\n", is_error=True)
            return False

    def push_line(self, line: str) -> bool:
        """
        Pushes a line (or block) into the interactive console.
        Automatically handles:
        - 'pip' CLI commands (pip install, pip list)
        - pasted multi-line code or multi-statement lines
        Returns True if more input is needed (...), False if complete (>>>).
        """
        stripped = line.strip()

        # Intercept shell/pip commands: 'pip install ...', 'pip3 install ...'
        if stripped.startswith('pip ') or stripped == 'pip' or stripped.startswith('pip3 ') or stripped == 'pip3':
            old_stdin = sys.stdin
            old_stdout = sys.stdout
            old_stderr = sys.stderr
            sys.stdin = self.stdin_pipe
            sys.stdout = self.stdout_pipe
            sys.stderr = self.stderr_pipe
            try:
                with self.lock:
                    self._execute_pip(stripped)
            finally:
                sys.stdin = old_stdin
                sys.stdout = old_stdout
                sys.stderr = old_stderr
            return False

        with self.lock:
            # Check security policy
            is_safe, err = validate_code_security(line, allow_eval=True)
            if not is_safe:
                self.emit(f"\x1b[31m[Sandbox Security Alert] {err}\x1b[0m\n", is_error=True)
                return False

            old_stdin = sys.stdin
            old_stdout = sys.stdout
            old_stderr = sys.stderr

            sys.stdin = self.stdin_pipe
            sys.stdout = self.stdout_pipe
            sys.stderr = self.stderr_pipe

            try:
                # If the line contains internal newlines (e.g. pasted block)
                # or multiple statements, handle via execute_block
                if "\n" in line.strip():
                    compiled = compile(line, "<kusmus_terminal>", "exec")
                    exec(compiled, self.globals_dict)
                    return False

                # Otherwise let the interactive console handle single lines and multiline indentation (...)
                try:
                    more = self.console.push(line)
                    return more
                except SyntaxError as syn_err:
                    # If caused by multiple statements on a single line (e.g., semicolon-separated statements)
                    if "multiple statements" in str(syn_err):
                        compiled = compile(line, "<kusmus_terminal>", "exec")
                        exec(compiled, self.globals_dict)
                        return False
                    raise syn_err
            except Exception:
                self.emit(traceback.format_exc(), is_error=True)
                return False
            finally:
                sys.stdin = old_stdin
                sys.stdout = old_stdout
                sys.stderr = old_stderr

    def execute_block(self, code_str: str) -> bool:
        """
        Executes a block of code within the session context with streaming I/O.
        """
        with self.lock:
            is_safe, err = validate_code_security(code_str, allow_eval=True)
            if not is_safe:
                self.emit(f"\x1b[31m[Sandbox Security Alert] {err}\x1b[0m\n", is_error=True)
                return False

            old_stdin = sys.stdin
            old_stdout = sys.stdout
            old_stderr = sys.stderr

            sys.stdin = self.stdin_pipe
            sys.stdout = self.stdout_pipe
            sys.stderr = self.stderr_pipe

            try:
                compiled = compile(code_str, "<kusmus_terminal>", "exec")
                exec(compiled, self.globals_dict)
                return True
            except Exception:
                self.emit(traceback.format_exc(), is_error=True)
                return False
            finally:
                sys.stdin = old_stdin
                sys.stdout = old_stdout
                sys.stderr = old_stderr

    def write_stdin(self, text: str):
        self.stdin_pipe.write_input(text)


# Global active session singleton
_current_session = None

def get_or_create_session(callback=None):
    global _current_session
    if _current_session is None:
        _current_session = TerminalSession(output_callback=callback)
    elif callback is not None:
        _current_session.set_output_callback(callback)
    return _current_session

def reset_session(callback=None):
    global _current_session
    _current_session = TerminalSession(output_callback=callback)
    return _current_session
