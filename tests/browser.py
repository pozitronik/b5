"""Keep interactive browser checks usable with software WebGL on hosted runners."""
import json
import os
from time import monotonic

from playwright.sync_api import TimeoutError as PlaywrightTimeout

CI_RENDER = os.getenv("GITHUB_ACTIONS") == "true" or os.getenv("B5_CI_WEBGL") == "1"
# The flight clock advances at most 60 ms per frame. A 2.45 s deployment
# takes at least 41 rendered frames, sometimes more than 30 s on SwiftShader.
ANIMATION_TIMEOUT = 120_000
STARTUP_TIMEOUT = 150_000
# The 6.96 s Cobra launch needs at least 116 frames. Allow for software
# renderers running below one frame per second in the launch bay.
LAUNCH_TIMEOUT = 300_000


def launch_fighter(page, shot=None):
    # The handoff notice lasts 2.7 wall-clock seconds. Latch it from the
    # moment of launch, even if a screenshot is still being encoded.
    prompt = page.locator("#prompt")
    launch = prompt.evaluate_handle("""el => {
        const state = {clear: false}
        state.observer = new MutationObserver(() => {
            if (el.textContent.includes('Fighter clear')) state.clear = true
        })
        state.observer.observe(el, {childList: true, subtree: true, characterData: true})
        return state
    }""")
    start = monotonic()
    try:
        page.keyboard.press("Space")
        if shot:
            for delay, name in [(260, "opening"), (1240, "swing"), (1380, "release")]:
                page.wait_for_timeout(delay)
                shot(name)
        page.wait_for_function("state => state.clear", arg=launch, timeout=LAUNCH_TIMEOUT)
        print(f"Fighter clear after {monotonic() - start:.1f} s", flush=True)
    except PlaywrightTimeout as error:
        raise AssertionError(f"Launch timed out. Current prompt: {prompt.text_content()!r}") from error
    finally:
        launch.evaluate("state => state.observer.disconnect()")
        launch.dispose()


def simulator_page(browser, *, test_aa=False, **options):
    # Keep the full layout viewport and exercise the same real WebGL and inputs.
    # Only the CI backing buffer is smaller (640x360 for a 1280x720 viewport).
    if CI_RENDER:
        options["device_scale_factor"] = 0.5
    page = browser.new_page(**options)
    page.set_default_navigation_timeout(STARTUP_TIMEOUT)
    if CI_RENDER:
        page.set_default_timeout(60_000)
        defaults = dict(res="0", detail="0.55", shadows=False, stabilize=False, effects=False)
        if not test_aa:
            defaults["aa"] = False
        page.add_init_script("""
            try {
                const defaults = %s;
                for (const [name, value] of Object.entries(defaults)) {
                    const key = 'b5-' + name;
                    if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
                }
            } catch {
                // The preference suite explicitly tests unavailable storage.
            }
        """ % json.dumps(defaults))
    return page
