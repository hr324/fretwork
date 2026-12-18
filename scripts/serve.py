"""Dependency-free fallback for laptops with Python 3 but no Node.js."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import sys
import threading
import webbrowser

ROOT = Path(__file__).resolve().parent.parent / "dist"
URL = "http://127.0.0.1:4173"


def main():
    """Bind to loopback before opening the browser, and serve only built files."""
    if not (ROOT / "index.html").is_file():
        raise SystemExit("Built application missing. Run npm ci and npm run build.")
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 4173),
                                     partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
    except OSError as exc:
        raise SystemExit(f"Cannot start server: {exc}. If Fretwork is already running, open {URL}.")
    print(f"Fretwork is running at {URL}. Press Ctrl+C to stop.", flush=True)
    if "--open" in sys.argv:
        threading.Thread(target=webbrowser.open, args=(URL,), daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
