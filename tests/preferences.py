"""Run from the project root after building the standalone HTML. Uses temporary profiles."""
from contextlib import contextmanager
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path.cwd()))
from start import create_server
from tests.browser import STARTUP_TIMEOUT, simulator_page


@contextmanager
def launch(profile):
    with create_server(0, profile_path=profile) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield "http://127.0.0.1:%d/" % server.server_port
        finally:
            server.shutdown()


def ready(page):
    page.wait_for_function("!!document.querySelector('#build')?.title", timeout=STARTUP_TIMEOUT)
    assert not errors, errors


def visit(url, init=None):
    page = simulator_page(browser, test_aa=True, viewport={"width": 1370, "height": 810}, reduced_motion="reduce",
                            offline=url.startswith("file:"))
    page.on("pageerror", lambda error: errors.append(str(error)[:280]))
    page.on("console", lambda msg: errors.append(msg.text[:320]) if msg.type == "error" else None)
    if init:
        page.add_init_script(init)
    page.goto(url)
    ready(page)
    return page


def saved(page):
    page.wait_for_function("document.querySelector('#saveStatus').dataset.saved==='true'")


def verify(page):
    assert page.locator("#fpsLimit").input_value() == "173"
    assert page.locator("#vsync").input_value() == "sync-limit"
    assert page.locator("#openingMode").input_value() == "off"
    assert page.locator("#fov").input_value() == "77"
    assert not page.locator("#inertia").is_checked()
    assert page.locator("#angular").is_disabled()
    assert page.locator("#aa").is_checked()
    assert page.locator("#orbitMode").input_value() == "dusk"


with TemporaryDirectory() as temp, sync_playwright() as pw:
    browser = pw.firefox.launch() if "firefox" in sys.argv else pw.chromium.launch(
        channel=os.environ.get("B5_BROWSER", "msedge"), args=["--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
    errors = []
    profile = Path(temp) / "config" / "settings.json"
    offline = Path("dist/Babylon5-2262.html").resolve().as_uri()
    blocked = """Object.defineProperty(window,'localStorage',{get(){throw Error('Disabled')}})"""
    with launch(profile) as site:
        p = visit(site, """localStorage.setItem('b5-openingMode','off')
          localStorage.setItem('b5-fov','77')
          localStorage.setItem('b5-sens','NaN')""")
        assert p.locator("#sens").input_value() == "5"
        p.keyboard.press("i")
        p.click("#gear")
        p.locator("#settings .options summary").first.click()
        p.select_option("#orbitMode", "dusk")
        p.select_option("#vsync", "sync-limit")
        p.locator("#fpsLimit").fill("173")
        saved(p)
        verify(p)
        assert json.loads(profile.read_text())["fpsLimit"] == "173"
        with p.expect_download() as download:
            p.click("#exportSettings")
        backup = Path(temp) / download.value.suggested_filename
        download.value.save_as(backup)
        assert len(json.loads(backup.read_text())) == p.locator("#settings input[id], #settings select[id]").count()
        with launch(profile) as other:
            assert other != site
            q = visit(other, blocked)
            verify(q)
            q.click("#gear")
            q.locator("#sens").fill("9")
            saved(q)
            p.locator("#exp").fill("141")
            saved(p)
            assert json.loads(profile.read_text())["sens"] == "9"
            q.close()
        p.close()
    print("Legacy migration, different launcher ports, blocked browser storage and stale tabs passed")
    with launch(profile) as restarted:
        p = visit(restarted)
        verify(p)
        assert p.locator("#sens").input_value() == "9"
        assert p.locator("#exp").input_value() == "141"
        p.click("#gear")
        with p.expect_navigation():
            p.uncheck("#aa")
        ready(p)
        assert not p.locator("#aa").is_checked()
        assert json.loads(profile.read_text())["aa"] == "false"
        p.close()
    print("Launcher restart and antialiasing reload passed")
    p = visit(offline)
    p.click("#gear")
    with p.expect_file_chooser() as request:
        p.click("#importSettings")
    request.value.set_files(str(backup))
    p.wait_for_function("document.querySelector('#transferStatus').dataset.saved==='true'")
    verify(p)
    p.set_input_files("#settingsFile", {"name": "invalid.json", "mimeType": "application/json",
                                        "buffer": b'{"fov":"72","fpsLimit":"500"}'})
    p.wait_for_function("document.querySelector('#transferStatus').dataset.saved==='false'")
    verify(p)
    p.reload()
    ready(p)
    verify(p)
    p.close()
    p = visit(offline, blocked)
    p.click("#gear")
    assert p.locator("#saveStatus").get_attribute("data-saved") == "false"
    p.locator("#aa").click()
    p.wait_for_function("document.querySelector('#transferStatus').dataset.saved==='false'")
    assert p.locator("#aa").is_checked()
    assert not errors, errors
    print("Offline transfer, validation, reload and unavailable storage passed")
    browser.close()
