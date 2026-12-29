"""Serve the selected simulator edition on a build-specific loopback URL."""
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import Lock
import argparse
import json
import os
import re
import socket
import webbrowser

from tools.site import WEB, VERSION, asset_bytes, inventory, page_text, runtime_files


def settings_path():
    root = os.environ.get("LOCALAPPDATA") or os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config"
    return Path(root) / "Babylon5-2262" / "settings.json"


class Settings:
    """Shared by launcher builds, independently of their folders and ports."""
    def __init__(self, path):
        self.path = Path(path)
        self.lock = Lock()
        html = page_text("index.html", {})
        panel = html.split('<section id="settings">', 1)[1].split("</section>", 1)[0]
        self.names = set(re.findall(r'<(?:input|select)\b[^>]*\bid="(\w+)"', panel))

    def clean(self, data):
        if not isinstance(data, dict):
            raise ValueError("Expected settings object")
        # The browser checks each control's range or option list as well.
        return {k: v for k, v in data.items() if k in self.names and
                isinstance(v, str) and re.fullmatch(r"[a-zA-Z0-9.-]{1,24}", v)}

    def read(self):
        try:
            values = json.loads(self.path.read_text(encoding="utf-8-sig"))
        except FileNotFoundError:
            return {}
        if not isinstance(values, dict):
            raise ValueError("Invalid settings file")
        return values

    def update(self, changes):
        if not changes or self.clean(changes) != changes:
            raise ValueError("Invalid settings")
        # Merge deltas so an older tab cannot reset unrelated or newer options.
        with self.lock:
            data = self.read()
            data.update(changes)
            self.path.parent.mkdir(parents=True, exist_ok=True)
            tmp = NamedTemporaryFile(dir=self.path.parent, mode="w", encoding="utf-8", delete=False)
            try:
                with tmp:
                    json.dump(data, tmp, sort_keys=True, indent=2)
                os.replace(tmp.name, self.path)
            finally:
                Path(tmp.name).unlink(missing_ok=True)


def build_path(files, assets):
    digest = sha256()
    for name in files:
        digest.update(name.encode() + b"\x00")
        if name == "index.html":
            digest.update(page_text(name, assets).encode())
            continue
        path = assets[name[7:]] if name.startswith("assets/") else WEB / name
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
    return "/b5-v" + VERSION + "-" + digest.hexdigest()[:12] + "/"


class StationServer(ThreadingHTTPServer):
    # The Windows HTTPServer defaults can let two launchers share 8226.
    # Acquire it exclusively or use an OS-assigned port for this process.
    allow_reuse_address = False
    allow_reuse_port = False
    # An HTTP/1.0 launch fetches the module graph and title plates in a burst.
    # Leave room for concurrent connections while earlier requests start.
    request_queue_size = 64

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


class StationHandler(SimpleHTTPRequestHandler):
    def local_host(self):
        return self.headers.get("Host") in ("127.0.0.1:%d" % self.server.server_port,
                                            "localhost:%d" % self.server.server_port)

    def do_POST(self):
        if not self.server.settings or self.path != self.server.prefix + "settings":
            return self.send_error(404)
        if (not self.local_host() or self.headers.get("Origin") != "http://" + self.headers["Host"]
                or self.headers.get_content_type() != "application/json"):
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 8192:
                return self.send_error(400)
            self.server.settings.update(json.loads(self.rfile.read(size)))
        except (ValueError, RecursionError):
            return self.send_error(400)
        except OSError:
            return self.send_error(500)
        self.send_response(204)
        self.end_headers()

    def preferences(self):
        # Supply settings in the startup script, before the intro and WebGL.
        if not self.local_host():
            return self.send_error(403)
        store = self.server.settings
        try:
            state = store.clean(store.read())
        except (ValueError, OSError, RecursionError):
            state = None
        data = ("window.b5LauncherSettings=" + json.dumps(state) + ";\n").encode()
        data += (Path(self.directory) / "src/ui/preferences.js").read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript; charset=utf-8")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        return BytesIO(data)

    def handle(self):
        # Reloading the tab can cancel the background destroyer transfer.
        try:
            super().handle()
        except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
            self.close_connection = True

    def edition_file(self, name):
        if name in ("index.html", "style.css"):
            data = page_text(name, self.server.assets).encode()
        else:
            data = asset_bytes(name[7:], self.server.assets)
        mime = self.guess_type(name)
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.end_headers()
        return BytesIO(data)

    def send_head(self):
        # A query on index.html alone would leave all the ES module URLs unchanged.
        path = self.path.split("?", 1)[0]
        if path in ("/", "/index.html"):
            self.send_response(302)
            self.send_header("Location", self.server.prefix)
            self.end_headers()
            return None
        if path.startswith(self.server.prefix):
            self.path = "/" + self.path[len(self.server.prefix):]
            name = self.path[1:] or "index.html"
            if name not in self.server.files:
                return self.send_error(404)
            if name in ("index.html", "style.css") or name.startswith("assets/"):
                return self.edition_file(name)
            if self.server.settings and self.path == "/src/ui/preferences.js":
                return self.preferences()
        elif path.startswith("/b5-v"):
            self.send_response(302)
            self.send_header("Location", self.server.prefix)
            self.end_headers()
            return None
        else:
            return self.send_error(404)
        del self.headers["If-Modified-Since"]
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        if fmt.startswith('"%s"') and len(args) > 1 and str(args[1]).startswith(("2", "3")):
            return
        super().log_message(fmt, *args)


def create_server(preferred_port=8226, *, profile_path=None, public=False):
    assets = inventory(local=not public)
    files = runtime_files() + ["assets/" + name for name in assets]
    prefix = build_path(files, assets)
    handler = partial(StationHandler, directory=str(WEB))
    try:
        server = StationServer(("127.0.0.1", preferred_port), handler)
    except OSError:
        server = StationServer(("127.0.0.1", 0), handler)
    server.prefix = prefix
    server.files = frozenset(files)
    server.assets = assets
    server.episode = all(name in assets for name in (
        "models/primus.bin", "models/gquan.bin", "textures/night-comms.webp",
        "textures/night-scramble.webp", "sounds/night-signals.json", "sounds/night.mp3"))
    # Preview tools and tests use isolated browser storage unless given a path.
    server.settings = Settings(profile_path) if profile_path else None
    return server


def main():
    parser = argparse.ArgumentParser(description="Launch the local Babylon 5 simulation.")
    parser.add_argument("--no-browser", action="store_true", help="Print the address without opening a tab")
    parser.add_argument("--port", type=int, default=8226, help="Reuse a previous port to migrate browser settings")
    parser.add_argument("--public", action="store_true", help="Use only assets from web/assets")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("Port must be between 0 and 65535")
    with create_server(args.port, profile_path=settings_path(), public=args.public) as server:
        url = "http://127.0.0.1:%d%s" % (server.server_port, server.prefix)
        print(url, flush=True)
        print("Babylon 5 v" + VERSION, " |  Files in", WEB)
        print(f"Assets: {len(server.assets)} available. Missing resources use built-in substitutes.")
        print("Settings:", server.settings.path)
        if args.port and server.server_port != args.port:
            print("Port %d is already in use. Old tabs may show a different copy." % args.port)
        print("Use the tab marked v" + VERSION + ". Press F2 for the camera menu.")
        print("Close this window to stop this copy.", flush=True)
        if not args.no_browser:
            webbrowser.open(url, new=2)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
