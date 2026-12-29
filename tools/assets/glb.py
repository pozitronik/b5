"""Pack external JPEGs into a GLB in memory for both the launcher and the single file."""
import json
from pathlib import PurePosixPath
import struct
import zlib


def neutral_map(path):
    # One flat texel per map type. A missing normal must point out of the
    # surface and a missing emission map must contribute no light.
    kind = path.stem.rsplit("-", 1)[-1]
    rgb = {"normal": (128, 128, 255), "emission": (0, 0, 0),
           "orm": (255, 205, 30), "color": (156, 161, 170)}[kind]

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(b"\0" + bytes(rgb))) + chunk(b"IEND", b""))


def pack(path, assets):
    raw = path.read_bytes()
    magic, version, size, n, tag = struct.unpack_from("<4sIII4s", raw)
    if (magic, version, size, tag) != (b"glTF", 2, len(raw), b"JSON"):
        raise ValueError(f"Invalid GLB: {path}")
    doc = json.loads(raw[20:20+n])
    data = bytearray(raw[28+n:])
    if len(doc["buffers"]) != 1 or "uri" in doc["buffers"][0]:
        raise ValueError(f"Expected one internal geometry buffer: {path}")
    for image in doc.get("images", []):
        if "uri" not in image:
            continue
        uri = image.pop("uri")
        name = uri.removeprefix("../")
        if not uri.startswith(f"../textures/{path.stem}/") or ".." in name.split("/"):
            raise ValueError(f"Unexpected texture path: {uri}")
        if name in assets:
            pixels = assets[name].read_bytes()
        else:
            pixels = neutral_map(PurePosixPath(name))
            image["mimeType"] = "image/png"
        image["bufferView"] = len(doc["bufferViews"])
        doc["bufferViews"].append({"buffer": 0, "byteOffset": len(data), "byteLength": len(pixels)})
        data.extend(pixels)
        data.extend(bytes(-len(data) % 4))
    doc["buffers"][0]["byteLength"] = len(data)
    header = json.dumps(doc, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    return (struct.pack("<4sIII4s", b"glTF", 2, len(header)+len(data)+28, len(header), b"JSON")
            + header + struct.pack("<I4s", len(data), b"BIN\0") + data)
