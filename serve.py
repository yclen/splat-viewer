"""Local server for the viewer.

Like `python -m http.server`, but tells the browser to re-check files on every
load (so code changes show up on a normal refresh) and only listens on this
computer, not the whole network.

Usage: python serve.py [port] [--open]
  --open  open the viewer in the browser once the server is up

It refuses to start if anything already answers on the port. On Windows, a server
on 127.0.0.1 and another on all addresses (like `python -m http.server`) can both
bind the same port without an error, and then the 127.0.0.1 one silently gets
every request to localhost - so binding alone can't be trusted to detect a clash.
"""
import http.server
import os
import socket
import sys
import urllib.request
import webbrowser

args = [a for a in sys.argv[1:] if not a.startswith("--")]
PORT = int(args[0]) if args else 8317
OPEN = "--open" in sys.argv
URL = f"http://localhost:{PORT}"


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


class ExclusiveServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = False

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):  # Windows only
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def port_in_use():
    for host in ("127.0.0.1", "::1"):
        try:
            with socket.create_connection((host, PORT), timeout=0.5):
                return True
        except OSError:
            pass
    return False


def viewer_already_running():
    try:
        with urllib.request.urlopen(URL, timeout=2) as r:
            return b"<title>Splat Viewer</title>" in r.read(4096)
    except OSError:
        return False


os.chdir(os.path.dirname(os.path.abspath(__file__)))
try:
    if port_in_use():
        raise OSError("port in use")
    server = ExclusiveServer(("127.0.0.1", PORT), NoCacheHandler)
except OSError:
    if viewer_already_running():
        print(f"The viewer is already running at {URL}")
        if OPEN:
            webbrowser.open(URL)
        sys.exit(0)
    print(f"Port {PORT} is being used by another program, so the viewer can't start.")
    print(f"Close that program, or pick another port: python serve.py <port>")
    sys.exit(1)

print(f"Serving the splat viewer at {URL} (close this window to stop)")
if OPEN:
    webbrowser.open(URL)
server.serve_forever()
