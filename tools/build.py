"""Build GitHub Pages and/or one self-contained HTML with Python 3.10+."""
import argparse
import base64
import gzip
import html
import json
from pathlib import Path
import shutil
import tempfile

from .site import (CREDITS, ENTRY, IMPORT, ROOT, SCRIPTS, VERSION, WEB, IMAGES,
                   asset_bytes, data_url, inventory, page_text, resolve_import, runtime_files)

DIST = ROOT / "dist"
SITE = DIST / "site"
OFFLINE = DIST / "Babylon5-2262.html"


def read(name):
    return (WEB / name).read_text(encoding="utf-8")


def replace(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Expected exactly one copy of {old!r}")
    return text.replace(old, new)


def site(standalone):
    # Deploy exactly the file exercised by the browser tests, even when
    # earlier builds left extra files in dist/site.
    with tempfile.TemporaryDirectory(dir=DIST) as staging:
        new = Path(staging) / "site"
        new.mkdir()
        shutil.copyfile(standalone, new / "index.html")
        if SITE.exists():
            if SITE.resolve() != SITE or not SITE.is_dir():
                raise ValueError(f"Unexpected build destination: {SITE}")
            SITE.rename(Path(staging) / "previous")
        new.rename(SITE)
    print(f"Pages: {SITE / 'index.html'}")


def module(name):
    # data: modules have no base URL. Use the same resolved module identity
    # for every import, including imports made by Three.js add-ons.
    if name == "src/resources.js":
        source = (ROOT / "tools/embedded.js").read_text(encoding="utf-8")
    else:
        source = read(name)
    if "import.meta" in source:
        raise ValueError(f"URL-dependent module needs an offline loader: {name}")
    source = IMPORT.sub(lambda m: m[1] + "'b5/" + resolve_import(name, m[3]) + "'", source)
    return data_url((source + "\n//# sourceURL=b5/" + name).encode(), "text/javascript")


def offline(target, assets):
    files = runtime_files()
    target.parent.mkdir(parents=True, exist_ok=True)
    text = replace(page_text("index.html", assets, True), "</title>", " | Standalone</title>")
    css = page_text("style.css", assets, True)
    text = replace(text, '<link rel="stylesheet" href="style.css">', "<style>" + css + "</style>")
    for name in SCRIPTS:
        text = replace(text, f'<script src="./{name}"></script>', "<script>" + read(name) + "</script>")
    start = text.index('<details class="credits">')
    end = text.index("</details>", start)
    credit = "\n".join(read(name) for name in CREDITS)
    text = text[:start] + '<details class="credits"><summary>Credits and licenses</summary><pre>' + html.escape(credit) + "</pre>" + text[end:]
    modules = {"b5/" + name: module(name) for name in files if name.endswith(".js") and name not in SCRIPTS}
    head, tail = text.split(f'<script type="module" src="./{ENTRY}"></script>')
    with tempfile.TemporaryDirectory(dir=DIST) as staging:
        path = Path(staging) / OFFLINE.name
        with path.open("w", encoding="utf-8", newline="\n") as output:
            output.write(head + '<script type="importmap">' + json.dumps({"imports": modules}) + "</script>\n")
            # Decode in chunks so the user can fly while the destroyer loads.
            for name in assets:
                # Title and radio graphics are in the markup. Model maps were
                # packed into the GLB once, with neutral maps for missing layers.
                if name in IMAGES:
                    continue
                if name.startswith(("textures/starfury/", "textures/agamemnon/")):
                    if "models/" + name.split("/")[1] + ".glb" in assets:
                        continue
                data = asset_bytes(name, assets)
                if name.endswith(".glb"):
                    data = gzip.compress(data, compresslevel=6, mtime=0)
                block = 384 * 1024
                for i in range(0, len(data), block):
                    output.write(f'<script type="application/octet-stream" data-asset="{name}">')
                    output.write(base64.b64encode(data[i:i+block]).decode("ascii"))
                    output.write("</script>\n")
            output.write("""<script type="module">
try {
 if (!globalThis.DecompressionStream || !HTMLScriptElement.supports?.('importmap'))
  throw Error('Open this file in a current browser with WebGL 2 support.')
 await import('b5/src/main.js')
} catch (error) {
 window.b5Opening?.fail()
 const message=document.getElementById('prompt')
 if(!message.textContent.includes('WebGL 2 unavailable'))message.textContent='Startup failed. '+error.message.slice(0,150)
 console.error(error)
}
</script>""" + tail)
        path.replace(target)
    print(f"Offline: {target.stat().st_size:,} bytes in {target}")


def build(target):
    if DIST.resolve() != DIST:
        raise ValueError("dist must be a local directory")
    assets = inventory(local=target == "local", stubs=target == "stubs")
    print(f"Babylon 5 v{VERSION} | {len(assets)} assets")
    out = OFFLINE
    if target in ("local", "stubs"):
        out = DIST / target / OFFLINE.name
    offline(out, assets)
    if target in ("site", "all"):
        site(out)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", choices=["site", "offline", "all", "local", "stubs"], default="site", nargs="?")
    build(parser.parse_args().target)
