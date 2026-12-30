"""Exercise releases with a full, partial and empty resource catalog."""
from contextlib import contextmanager
import base64
from http.client import HTTPConnection
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from unittest.mock import patch

from start import Settings, create_server
from tools import build, site


@contextmanager
def sample_tree():
    """Supply independent, synthetic public and local asset roots."""
    with TemporaryDirectory() as temp:
        root = Path(temp).resolve()
        web = root / "web"
        assets = web / "assets"
        local = root / "private/assets"
        for base in (assets, local):
            for kind in site.KINDS:
                (base / kind).mkdir(parents=True)
        (web / "ATTRIBUTION.txt").write_text("Model by Example Artist\n")
        catalog = {"Model by Example Artist": ["models/test.bin"],
                   "Original": ["music/test.ogg", "sounds/test.wav"]}
        (assets / "catalog.json").write_text(json.dumps(catalog))
        with patch.multiple(site, WEB=web, LOCAL=local):
            yield assets, local


class DistributionTest(unittest.TestCase):
    def test_required_check_matches_pr_job(self):
        github = site.ROOT / ".github"
        ruleset = json.loads((github / "master-ruleset.json").read_text(encoding="utf-8"))
        self.assertEqual(ruleset["conditions"]["ref_name"]["include"], ["refs/heads/master"])
        checks = ruleset["rules"][0]["parameters"]["required_status_checks"]
        workflow = (github / "workflows/tests.yml").read_text(encoding="utf-8")
        self.assertTrue(checks)
        for check in checks:
            self.assertIn("    name: " + check["context"], workflow.splitlines())

    def test_embedded_audio_is_independent_of_episode_files(self):
        with TemporaryDirectory() as temp:
            folder = Path(temp).resolve()
            sound, music = folder / "sound.wav", folder / "music.ogg"
            sound.write_bytes(b"test sound")
            music.write_bytes(b"test music")
            assets = {"sounds/sound.wav": sound, "music/music.ogg": music}
            output = folder / "index.html"
            with patch.object(build, "DIST", folder):
                build.offline(output, assets)
            text = output.read_text(encoding="utf-8")
            for name, path in assets.items():
                encoded = base64.b64encode(path.read_bytes()).decode("ascii")
                self.assertIn(f'data-asset="{name}">{encoded}</script>', text)

    def test_release_is_the_standalone_only(self):
        with TemporaryDirectory() as temp:
            dist = Path(temp).resolve()
            destination = dist / "site"
            destination.mkdir()
            (destination / "old-file.html").write_text("stale")
            standalone = dist / build.OFFLINE.name
            with patch.multiple(build, DIST=dist, SITE=destination):
                build.offline(standalone, {})
                build.site(standalone)
            self.assertEqual(list(destination.iterdir()), [destination / "index.html"])
            text = standalone.read_text(encoding="utf-8")
            self.assertEqual((destination / "index.html").read_bytes(), standalone.read_bytes())
            for name in ('id="nightBar"', 'id="assets" type="application/json">[]',
                         'b5/src/main.js', 'b5/src/battle/night.js', 'RedFox', 'three.js authors'):
                self.assertIn(name, text)
            for name in ('data-asset="', 'src="assets/', 'href="style.css"', 'private/refs/'):
                self.assertNotIn(name, text)
            # The launcher shows a short credit panel. Standalone and Pages
            # replace that panel with the full attribution and Three.js license.
            for edition in (site.page_text("index.html", {}), text):
                credits = edition.split('<details class="credits">', 1)[1].split('</details>', 1)[0]
                for credit in ('BadHaircut', 'BadQueenCreations', 'Kier Darby', 'Amras-Arfeiniel',
                               'Fabio Passaro', 'https://creativecommons.org/licenses/by-nc-sa/4.0/'):
                    self.assertIn(credit, credits)

    def test_catalog_and_local_overrides(self):
        with sample_tree() as (public, local):
            (public / "models/test.bin").write_bytes(b"public model")
            (local / "models/test.bin").write_bytes(b"private copy")
            (local / "music/test.ogg").write_bytes(b"private music")
            (public / "sounds/test.wav").touch()
            self.assertEqual(set(site.inventory()), {"models/test.bin"})
            self.assertEqual(site.inventory(True)["models/test.bin"], public / "models/test.bin")
            self.assertEqual(set(site.inventory(True)), {"models/test.bin", "music/test.ogg"})
            self.assertEqual(site.inventory(True, stubs=True), {})
            (public / "music/test.ogg").write_bytes(b"published music")
            self.assertEqual(site.inventory()["music/test.ogg"], public / "music/test.ogg")
            (public / "sounds/undeclared.mp3").touch()
            with self.assertRaisesRegex(ValueError, "Uncatalogued"):
                site.inventory()

    def test_catalog_rejects_uncredited_duplicates_and_bad_paths(self):
        with sample_tree() as (public, _):
            for catalog in ({"No credit": ["models/file.bin"]},
                            {"Original": ["textures/../secret.jpg"]},
                            {"Original": ["sounds/mix.mp3"] * 2},
                            {"Original": ["models/recording.mp3"]}):
                (public / "catalog.json").write_text(json.dumps(catalog))
                with self.subTest(catalog=catalog), self.assertRaises(ValueError):
                    site.inventory()

    def test_pack_inlines_each_jpeg_or_a_neutral_png(self):
        assets = site.inventory()
        for name in (n for n in assets if n.endswith(".glb")):
            for maps in (assets, {name: assets[name]}):
                raw = site.asset_bytes(name, maps)
                magic, version, size, n, tag = struct.unpack_from("<4sIII4s", raw)
                self.assertEqual((magic, version, size, tag), (b"glTF", 2, len(raw), b"JSON"))
                doc = json.loads(raw[20:20+n])
                for item in doc["images"]:
                    self.assertNotIn("uri", item)
                    view = doc["bufferViews"][item["bufferView"]]
                    start = 28 + n + view["byteOffset"]
                    signature = b"\x89PNG" if item["mimeType"] == "image/png" else b"\xff\xd8"
                    self.assertTrue(raw.startswith(signature, start))
                    if len(maps) == 1:
                        self.assertEqual(item["mimeType"], "image/png")

    def test_launcher_file_boundary_and_settings(self):
        with TemporaryDirectory() as temp:
            settings = Settings(Path(temp) / "settings.json")
            self.assertIn("nightVolume", settings.names)
            with create_server(0, public=True) as server:
                self.assertEqual(server.assets, site.inventory())
                serving = Thread(target=server.serve_forever, args=(0.05,), daemon=True)
                serving.start()
                conn = HTTPConnection("127.0.0.1", server.server_port, timeout=10)
                try:
                    conn.request("GET", server.prefix)
                    page = conn.getresponse()
                    self.assertEqual(page.status, 200)
                    self.assertIn(b'id="nightBar"', page.read())
                    for name in ("src/battle/night.js", "assets/sounds/night.mp3", "assets/catalog.json",
                                 "private/refs/", "private/assets/models/primus.bin", "../private/"):
                        conn.request("HEAD", server.prefix + name)
                        result = conn.getresponse()
                        self.assertEqual(result.status, 200 if name in server.files else 404, name)
                        result.read()
                finally:
                    conn.close()
                    server.shutdown()
                    serving.join()


if __name__ == "__main__":
    unittest.main()
