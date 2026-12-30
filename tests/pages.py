"""Exercise the built site under a project URL, without the Python launcher's services."""
from filecmp import cmp
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import os

from playwright.sync_api import sync_playwright
from tools.build import DIST, OFFLINE, SITE
from tools.site import VERSION, inventory

PREFIX = "/b5/"


class ProjectServer(ThreadingHTTPServer):
    request_queue_size = 64


class ProjectHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not self.path.startswith(PREFIX):
            return self.send_error(404)
        self.path = "/" + self.path[len(PREFIX):]
        super().do_GET()

    def log_message(self, *args):
        pass


def check_site():
    actual = {p.relative_to(SITE).as_posix() for p in SITE.rglob("*") if p.is_file()}
    assert actual == {"index.html"}, actual
    assert cmp(OFFLINE, SITE / "index.html", shallow=False)
    assert not any(p.is_symlink() for p in SITE.rglob("*"))
    with ProjectServer(("127.0.0.1", 0), partial(ProjectHandler, directory=SITE)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            smoke(f"http://127.0.0.1:{server.server_port}{PREFIX}")
        finally:
            server.shutdown()

    stubs = DIST / "stubs" / OFFLINE.name
    smoke(stubs.resolve().as_uri(), stubs=True)


def smoke(url, stubs=False):
    errors = []
    fetched = set()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            channel=os.environ.get("B5_BROWSER", "chrome"),
            args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"],
        )
        page = browser.new_page(viewport={"width": 1280, "height": 720}, reduced_motion="reduce", offline=stubs)
        page.set_default_timeout(90000)

        def response(r):
            if urlsplit(r.url).scheme in ("http", "https"):
                if not r.url.startswith(url) or (not r.ok and r.status != 304):
                    errors.append((r.status, r.url))
                fetched.add(r.url.removeprefix(url))

        page.on("response", response)
        page.on("request", lambda r: errors.append(r.url[:125])
                if r.url != url and urlsplit(r.url).scheme in ("http", "https", "file") else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text[:350]) if m.type == "error" else None)
        page.add_init_script("localStorage.setItem('b5-openingMode','off');localStorage.setItem('b5-res','720')")
        try:
            page.goto(url)
            page.wait_for_function("document.querySelector('#build')?.title.includes('exterior parts loaded')")
            assert page.locator("#build").text_content() == "v" + VERSION
            expected = inventory(stubs=stubs)
            assert page.eval_on_selector("#assets", "el=>JSON.parse(el.textContent)") == sorted(expected)
            assert "RedFox" in page.locator(".credits").text_content()
            assert page.locator("#nightVolume").is_disabled() == ("sounds/night.mp3" not in expected)
            page.keyboard.press("F2")
            assert page.get_by_role("tab").all_text_contents() == [
                "Observation views", "Historical battles", "Battle simulation", "Station control",
            ]
            page.click("#simView")
            page.click("#watchRaid")
            page.keyboard.press("j")
            page.keyboard.press("F2")
            page.click("#simView")
            assert page.locator("#joinRaid").inner_text() == "Resume fighter"
            page.click("#endFight")
            page.keyboard.press("F2")
            page.click("#nightView")
            page.click("#nightAction")
            page.wait_for_function("!nightBar.hidden && +nightSeek.value > 194.8")
            assert page.locator("#nightAudio").is_disabled() == ("sounds/night.mp3" not in expected)
            assert page.locator("#nightAudio").inner_text() != "Retry audio"
            sheets = {"nightFaces": "textures/night-comms.webp", "nightScramble": "textures/night-scramble.webp"}
            cues = "sounds/night-signals.json" in expected
            for image, asset in sheets.items():
                if cues and asset in expected:
                    page.wait_for_function("id => document.getElementById(id).naturalWidth > 0", arg=image)
            has_portraits = cues and any(asset in expected for asset in sheets.values())
            assert page.locator("#nightComms").is_enabled() == has_portraits
            page.keyboard.press("Escape")
            page.wait_for_selector("#nightBar", state="hidden")
            if stubs:
                page.keyboard.press("F2")
                page.click("[data-view=agamemnon]")
                page.wait_for_function("document.querySelector('[data-view=agamemnon]').dataset.mode === 'watching'")
                assert not errors, errors
                print(f"v{VERSION}: zero assets, silent battle and fallback ships passed.")
                return
            page.keyboard.press("l")
            page.wait_for_selector("#splitView")
            page.keyboard.press("b")
            page.wait_for_selector('#splitView[aria-pressed="true"]')
            page.keyboard.press("l")
            page.keyboard.press("F2")
            page.click("#fleetView")
            page.keyboard.press("v")
            page.keyboard.press("F2")
            page.click("#simView")
            page.click("#watchFight")
            page.keyboard.press("r")
            page.click("#gear")
            page.locator("#settings .options summary").first.click()
            page.select_option("#orbitMode", "eclipse")
            page.wait_for_function("document.querySelector('#saveStatus').textContent.includes('browser')")
            page.reload()
            page.wait_for_function("document.querySelector('#build')?.title.includes('exterior parts loaded')")
            assert page.locator("#orbitMode").input_value() == "eclipse"
            assert fetched == {""}, fetched
            assert not errors, errors
            print(f"v{VERSION}: project path, ships, layout, convoy and browser settings passed.")
        except Exception:
            Path("tmp").mkdir(exist_ok=True)
            page.screenshot(path="tmp/pages-failure.png")
            print("Browser errors:", errors)
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    check_site()
