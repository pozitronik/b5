"""Measure the standalone title on a real GPU. Run with python -m tests.opening."""
import argparse
import os
from pathlib import Path
from statistics import median

from playwright.sync_api import sync_playwright
from tools.build import OFFLINE


# Time actual submissions, including the frame that straddles each cut.
# Shader/texture creation matters even when the GPU is fast enough to hide it.
PROBE = """
window.addEventListener('DOMContentLoaded', () => {
  const intro = window.b5Opening, layer = document.getElementById('opening')
  const frame = intro.frame, samples = window.samples = []
  const gl = WebGL2RenderingContext.prototype
  let current
  for (const method of ['createProgram', 'createTexture']) {
    const original = gl[method]
    gl[method] = function(...args) {
      if (current) current[method]++
      return original.apply(this, args)
    }
  }
  intro.frame = function(...args) {
    const now = performance.now()
    if (current) current.ms = now - current.start
    const t = frame.apply(this, args)
    if (t !== undefined && layer.classList.contains('depart')) {
      current = {t, start: now, createProgram: 0, createTexture: 0}
      samples.push(current)
    } else current = null
    return t
  }
}, {once: true})
"""


def measure(path, height):
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=os.environ.get("B5_BROWSER", "chrome"),
                                     args=["--enable-gpu"])
        page = browser.new_page(viewport={"width": height * 16 // 9, "height": height},
                                reduced_motion="no-preference", offline=True)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script(f"localStorage.setItem('b5-res', '{height}');\n" + PROBE)
        page.goto(path.resolve().as_uri(), timeout=120_000)
        page.wait_for_function("!window.b5Opening && document.querySelector('#build').title",
                               timeout=150_000)
        samples = page.evaluate("window.samples")
        browser.close()
    assert not errors, errors
    assert samples and samples[0]["t"] == 0, "Expected the full opening"
    print(f"{height}p, title to first shot {samples[0]['start'] / 1000:.2f} s")
    for shot, name in enumerate(["Reactor", "Drum", "Starfuries", "Cockpit"]):
        rows = [s for s in samples if min(3, int(s["t"] // 4)) == shot]
        times = sorted(s["ms"] for s in rows)
        assert times, f"No frames for {name}"
        print(f"{name:11} {len(rows):4} frames, median {median(times):5.1f} ms, "
              f"p99 {times[int(.99 * (len(times) - 1))]:5.1f} ms, worst {times[-1]:5.1f} ms, "
              f"new programs {sum(s['createProgram'] for s in rows)}, "
              f"textures {sum(s['createTexture'] for s in rows)}")
        if shot == 2:
            assert not any(s["createProgram"] for s in rows), "Cold shader during the flyby"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--height", type=int, choices=(720, 900, 1080, 1440, 2160), default=1080)
    parser.add_argument("--file", type=Path, default=OFFLINE)
    args = parser.parse_args()
    measure(args.file, args.height)
