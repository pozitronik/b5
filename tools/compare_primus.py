"""Build a private offline comparison of the Primus hulls.

Use python -m tools.compare_primus [path/to/alternative.zip].
Only the first, full-resolution Centauri mesh is taken from either pack.
"""
import argparse
import base64
import gzip
import hashlib
import html
import io
import json
from pathlib import Path
import re
import struct
import zipfile

from .build import DIST, data_url, read, replace
from .primus_view import module_map
from .site import ROOT, VERSION, inventory

SOURCE = Path(__file__).with_name("primus_compare")
REFS = ROOT / "private/refs"
RELEASES = ROOT / "private/releases"
PAINT = "b5/src/battle/nightPaint.js"
LIVERY = "b5/src/battle/nightLivery.js"
# Only reuse the known simulator paint modules from each archived release.
ARCHIVES = {
    "5.31": ("Procedural", b"B5P1", {
        LIVERY: "8bcc1d39a70e36000b82b70fbcb9cf63ba6980b515fb6ab9185bbd8fb1cd3d08",
        PAINT: "b80138a81925744509f7b58fa2ee2db3377ed03b05e5f7f939f75a23acb5f686",
    }),
    "5.30": ("Tyrel Lohr", b"", {
        LIVERY: "e5e01ff0e2e9c92a6068a2700b8f5320e3caf8c818c0e663625919648e38e27f",
        PAINT: "e628a04a656e67a57eff2ac986eada93d2c4c41d30a3ea15f7734b692caf7d8d",
    }),
}


def compressed(data):
    return data_url(gzip.compress(data, compresslevel=6, mtime=0), "application/octet-stream")


def hull_record(data, header):
    """Select the indexed hull and its per-vertex fields, excluding all other assets."""
    offset = len(header)
    if not data.startswith(header):
        raise ValueError("Regenerate the current pack with python -m tools.assets.battle --geometry-only")
    vertices, triangles = struct.unpack_from("<II", data, offset)
    end = offset + ((32 + vertices * 10 + 3) & ~3) + triangles * 12
    if header:
        end += vertices
    if vertices < 3 or triangles < 1 or end > len(data):
        raise ValueError("Missing full resolution Primus")
    return compressed(data[offset:end])


def current():
    pack = inventory(local=True).get("models/primus.bin")
    if pack:
        raw = gzip.decompress(pack.read_bytes())
    else:
        from .assets.primus import model
        from .assets.prints import store, RayMeshIntersector
        buf = io.BytesIO()
        buf.write(b"B5P2")
        hull = model()
        store(buf, hull, RayMeshIntersector(hull))
        raw = buf.getvalue()
    return {"name": "Simulator v" + VERSION, "data": hull_record(raw, b"B5P2"), "paint": PAINT, "finish": True}


def previous(files, path, version):
    label, header, modules = ARCHIVES[version]
    page = path.read_bytes()
    chunks = re.findall(rb'<script type="application/octet-stream" data-asset="night.bin">([^<]+)', page)
    packed = b"".join(base64.b64decode(chunk) for chunk in chunks)
    imports = json.loads(re.search(rb'<script type="importmap">(.*?)</script>', page, re.S)[1])["imports"]
    for name, expected in modules.items():
        source = base64.b64decode(imports[name].split(",", 1)[1])
        if hashlib.sha256(source).hexdigest() != expected:
            raise ValueError(f"Unexpected v{version} material module in the local archive")
        source = source.replace(LIVERY.encode(), (version + "-livery").encode())
        files[version + ("-livery" if name == LIVERY else "-paint")] = data_url(source, "text/javascript")
    return {"name": label + " · v" + version, "data": hull_record(gzip.decompress(packed), header),
            "paint": version + "-paint", "finish": bool(header)}


def find_pack():
    """The alternative can keep its original ZIP name after downloading."""
    for folder in (REFS / "primus", REFS):
        for path in sorted(folder.glob("*.zip")):
            if not zipfile.is_zipfile(path):
                continue
            with zipfile.ZipFile(path) as archive:
                if any(Path(n).name.lower() == "primus_standard.stl" for n in archive.namelist()):
                    return path
    return next((p for p in (REFS / "primus").glob("*") if p.suffix.lower() in (".stl", ".obj", ".glb")), None)


def build(extra=None):
    files = module_map("src/battle/nightPaint.js")
    files.update(module_map("vendor/three/GLTFLoader.js"))
    files["primus/scene"] = data_url((SOURCE / "scene.js").read_bytes(), "text/javascript")
    models = [current()]
    for version in ARCHIVES:
        path = RELEASES / f"Babylon5-2262-v{version}.html"
        if path.is_file():
            models.append(previous(files, path, version))
    # Retain the original A / B order for the newly painted comparison.
    compare_releases = not extra and len(models) > 1
    if compare_releases:
        models[0], models[1] = models[1], models[0]
    extra = extra or find_pack()
    if not extra and len(models) < 2:
        extra = next(REFS.glob("centauri-primus-battlecruiser*.zip"), None)
    page = (SOURCE / "index.html").read_text(encoding="utf-8")
    values = {
        "STYLE": (SOURCE / "view.css").read_text(encoding="utf-8"),
        "WORKER": (SOURCE / "import.js").read_text(encoding="utf-8"),
        "VIEWER": (SOURCE / "view.js").read_text(encoding="utf-8"),
        "IMPORTS": json.dumps({"imports": files}),
        "SHIPS": json.dumps(models),
        "THREE": html.escape(read("vendor/three/LICENSE.txt")),
        "EXTRA": "null",
    }
    if extra:
        if extra.suffix.lower() not in (".stl", ".obj", ".glb", ".zip"):
            raise ValueError("Choose an STL, OBJ, GLB or ZIP file")
        values["EXTRA"] = json.dumps({"name": extra.name, "menuOnly": compare_releases,
                                     "url": data_url(extra.read_bytes(),
                                     "application/octet-stream")}).replace("<", r"\u003c")
    for key, value in values.items():
        page = replace(page, "<!-- " + key + " -->", value)
    result = DIST / "local/Compare-Primus.html"
    result.parent.mkdir(parents=True, exist_ok=True)
    result.write_text(page, encoding="utf-8", newline="\n")
    print("Included", ", ".join(s["name"] for s in models), "and " + extra.name if extra else "")
    print(result, f"({result.stat().st_size:,} bytes)")
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", nargs="?", type=Path)
    build(parser.parse_args().model)
