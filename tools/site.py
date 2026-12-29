"""One asset inventory for development, CI and the self-contained Pages file."""
import base64
import json
from pathlib import Path, PurePosixPath
import posixpath
import re

from .assets.glb import pack

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
LOCAL = ROOT / "private/assets"
VERSION = re.search(r'data-build="([0-9.]+)"', (WEB / "index.html").read_text(encoding="utf-8"))[1]
SCRIPTS = ("src/ui/preferences.js", "src/ui/opening.js")
ENTRY = "src/main.js"
CREDITS = ("ATTRIBUTION.txt", "vendor/three/LICENSE.txt")
IMPORT = re.compile(r"""(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.\.?/[\w./-]+\.js)\2""")
IMAGES = ("textures/title/title-sky.webp", "textures/title/title-letters.webp",
          "textures/title/title-gold.webp", "textures/title/babylon5.svg",
          "textures/night-comms.webp", "textures/night-scramble.webp")
# No scans, raw archives or unrelated files are discovered by the packer.
KINDS = {"models": {".glb", ".bin"}, "textures": {".jpg", ".webp", ".png", ".svg"},
         "sounds": {".mp3", ".ogg", ".wav", ".json"}, "music": {".mp3", ".ogg", ".wav"}}


def inventory(local=False, stubs=False):
    root = WEB / "assets"
    groups = json.loads((root / "catalog.json").read_text(encoding="utf-8"))
    credits = (WEB / "ATTRIBUTION.txt").read_text(encoding="utf-8")
    headings = {p.splitlines()[0] for p in credits.split("\n\n") if p.strip()}
    catalog = set()
    for author, files in groups.items():
        if author != "Original" and (not author or author not in headings):
            raise ValueError(f"Missing attribution in web/ATTRIBUTION.txt: {author}")
        for name in files:
            p = PurePosixPath(name)
            if (not re.fullmatch(r"[a-zA-Z0-9_./-]+", name) or ".." in p.parts
                    or p.suffix not in KINDS.get(p.parts[0], ()) or name in catalog):
                raise ValueError(f"Invalid or repeated asset: {name}")
            catalog.add(name)
    # Require a credit decision for each new file, including ones unused by the app.
    for path in root.rglob("*"):
        if path.is_symlink():
            raise ValueError(f"Linked asset: {path}")
        if path.is_file() and path != root / "catalog.json" and path.name != "README.md":
            if path.relative_to(root).as_posix() not in catalog:
                raise ValueError(f"Uncatalogued asset: {path}")
    found = {}
    for name in sorted(catalog):
        path = root / name
        if local and not path.is_file():
            path = LOCAL / name
        if path.is_symlink() or path.resolve() != path:
            raise ValueError(f"Linked asset: {name}")
        if not stubs and path.is_file() and path.stat().st_size:
            found[name] = path
    return found


def resolve_import(parent, specifier):
    return posixpath.normpath(posixpath.join(posixpath.dirname(parent), specifier))


def runtime_files():
    files = {"index.html", "style.css", *SCRIPTS, *CREDITS}
    pending = [ENTRY]
    while pending:
        name = pending.pop()
        if name in files:
            continue
        if not name.startswith(("src/", "vendor/three/")):
            raise ValueError(f"Unexpected module path: {name}")
        files.add(name)
        path = WEB / name
        if path.resolve() != path or not path.is_file() or not path.stat().st_size:
            raise ValueError(f"Missing, empty or linked module: {name}")
        for match in IMPORT.finditer(path.read_text(encoding="utf-8")):
            pending.append(resolve_import(name, match[3]))
    return sorted(files)


def data_url(data, mime):
    return f"data:{mime};base64," + base64.b64encode(data).decode("ascii")


def asset_bytes(name, assets):
    return pack(assets[name], assets) if name.endswith(".glb") else assets[name].read_bytes()


def image_url(name, assets, embedded):
    if name in assets:
        if not embedded:
            return "assets/" + name
        mime = "image/svg+xml" if name.endswith(".svg") else "image/webp"
        return data_url(assets[name].read_bytes(), mime)
    # Scalable placeholders keep the menu emblem decodable and the title legible.
    label, size = {"title-gold.webp": ("5", 680), "title-letters.webp": ("BABYLON", 126),
                   "babylon5.svg": ("B5", 365)}.get(PurePosixPath(name).name, ("", 1))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 567">'
           f'<text x="500" y="{285 + int(size*.33)}" text-anchor="middle" fill="#f5cf87" '
           f'font-family="sans-serif" font-size="{size}" font-weight="bold">{label}</text></svg>')
    return data_url(svg.encode(), "image/svg+xml")


def page_text(name, assets, embedded=False):
    text = (WEB / name).read_text(encoding="utf-8")
    if name == "index.html":
        fragments = (ROOT / "tools/episode.html").read_text(encoding="utf-8")
        parts = re.split(r"<!-- episode:(\w+) -->", fragments)
        for key, body in zip(parts[1::2], parts[2::2]):
            text = text.replace(f"<!-- episode:{key} -->", body.strip())
        manifest = json.dumps(sorted(assets))
        text = text.replace("</head>", f'<script id="assets" type="application/json">{manifest}</script>\n</head>')
    for image in IMAGES:
        key = "assets/" + image
        if key in text:
            text = text.replace(key, image_url(image, assets, embedded))
    return text
