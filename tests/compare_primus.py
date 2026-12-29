"""Offline interaction checks for python -m tools.compare_primus."""
from io import BytesIO
import os
from pathlib import Path
import struct
from zipfile import ZipFile, ZIP_DEFLATED

from playwright.sync_api import sync_playwright

from tools.build import DIST


def example_zip():
    # A hull with X as its long axis. One end is pointed, the other forked.
    # Use two file formats so the test covers switching variants in place.
    buf = BytesIO()
    with ZipFile(buf, "w", ZIP_DEFLATED) as archive:
        archive.writestr("pack/other.obj", "v 0 0 0\nv 5 0 2\nv 5 1 -2\nv 2 1 0\nf -4 -3 -2 -1\n")
        archive.writestr("pack/Primus_standard.stl", """solid check
facet normal 0 0 1
outer loop
vertex 0 0 0
vertex 10 0 2
vertex 10 1 -2
endloop
endfacet
endsolid check
""")
    return {"name": "two.zip", "mimeType": "application/zip", "buffer": buf.getvalue()}


def check():
    tool = DIST / "local/Compare-Primus.html"
    if not tool.is_file():
        raise SystemExit("Run python -m tools.compare_primus first.")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=os.getenv("B5_BROWSER", "msedge"),
                                     args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(offline=True, viewport={"width": 1280, "height": 760})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:500]))
        page.on("console", lambda m: errors.append(m.text[:500]) if m.type == "error" else None)
        page.on("request", lambda r: errors.append(r.url[:100]) if r.url.startswith("http") else None)
        page.set_default_timeout(20000)
        page.goto(tool.as_uri())
        page.wait_for_function("document.querySelector('.a .dims')?.textContent.startsWith('735')")
        page.wait_for_function("document.querySelector('#loading').hidden")
        page.locator("#files").set_input_files(example_zip())
        page.wait_for_function("document.querySelector('.b .dims').textContent.startsWith('735 × 294 × 73.5')")
        assert page.locator(".b label span").inner_text() == "Primus_standard.stl"
        page.click(".b .orient")
        page.click("#roll")
        assert page.locator(".b .dims").inner_text().startswith("735 × 73.5 × 294")
        page.click("#reverse")
        page.click("#automatic")
        page.keyboard.press("Escape")
        page.locator(".b select").select_option(label="other.obj")
        page.wait_for_function("document.querySelector('.b .dims').textContent.startsWith('735 × 588 × 147')")
        page.click("#switch")
        assert page.locator(".a label span").inner_text() == "other.obj"
        page.locator(".a select").select_option(index=0)
        page.click('[data-mode="wipe"]')
        slider = page.locator("#wipeRange")
        box = slider.bounding_box()
        y = box["y"] + box["height"] / 2
        page.mouse.move(box["width"] / 2, y)
        page.mouse.down()
        page.mouse.move(box["width"] * .28, y, steps=5)
        page.mouse.up()
        assert 25 <= int(slider.input_value()) <= 31
        page.click('[data-mode="diff"]')
        assert page.locator("#legend").is_visible()
        page.click('[data-mode="pair"]')
        page.click("#lens")
        page.click('[data-finish="clay"]')
        page.mouse.move(400, 370)
        page.mouse.down()
        page.mouse.move(449, 398)
        page.mouse.up()
        page.mouse.wheel(0, -180)
        page.wait_for_function("document.querySelector('#percent').value !== '100%'")
        page.keyboard.press("Home")
        page.wait_for_function("document.querySelector('#percent').value === '100%'")
        page.keyboard.press("4")
        assert page.locator("#presets [aria-pressed=true]").inner_text() == "Top"
        with page.expect_download() as download:
            page.click("#save")
        with Path(download.value.path()).open("rb") as png:
            assert struct.unpack(">II", png.read(24)[16:24]) == (3840, 2160)
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_selector("#stage.stacked")
        page.keyboard.press("h")
        assert page.locator("header").is_hidden()
        page.keyboard.press("Escape")
        assert page.locator("header").is_visible()
        browser.close()
        assert not errors, errors
        print("Offline Primus comparison, mesh imports, alignment, cameras, wipe and 4K export passed.")


if __name__ == "__main__":
    check()
