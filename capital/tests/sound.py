"""Check the real browser output of the self-contained 'next-play' page."""
import argparse
import shutil
from playwright.sync_api import sync_playwright

# Tap the final compressor without routing the probe to the speakers.
PROBE = """() => {
  const proto = AudioContext.prototype, create = proto.createDynamicsCompressor;
  proto.createDynamicsCompressor = function() {
    const limiter = create.call(this), meter = this.createAnalyser();
    limiter.connect(meter);
    const frame = new Float32Array(meter.fftSize);
    window.peak = () => {
      meter.getFloatTimeDomainData(frame);
      return frame.reduce((n,v) => Math.max(n,Math.abs(v)),0);
    };
    return limiter;
  };
}"""


def check(browser, url):
    page = browser.new_page(has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(f"({PROBE})()")
    page.goto(url)
    panel = page.locator(".nb-mix")
    steps = panel.locator("[data-mix=steps]")
    for width, height in ((320, 568), (390, 844), (568, 320), (844, 390)):
        page.set_viewport_size({"width": width, "height": height})
        page.locator(".nb-mix-link").tap()
        assert panel.locator(".parchment").evaluate(
            "e => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight"
        ), (width, height)
        assert panel.locator("[data-mix]").count() == 6
        steps.fill("29")
        panel.locator(".btn-gold").tap()
    page.reload()
    page.locator(".nb-mix-link").tap()
    assert steps.input_value() == "29"
    panel.locator("[data-quiet]").tap()
    assert panel.locator("[data-quiet]").get_attribute("aria-pressed") == "true"
    panel.locator("[data-defaults]").tap()
    assert steps.input_value() == "68"
    assert panel.locator("[data-quiet]").get_attribute("aria-pressed") == "false"
    panel.locator(".btn-gold").tap()
    page.locator(".nb-go").tap()
    page.wait_for_function("() => window.peak?.() > 0.0001", timeout=12000)
    assert not errors, errors
    print("PASS mixer, saved settings and opening audio")


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("url")
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=shutil.which("chromium"))
        check(chromium, args.parse_args().url)
        chromium.close()
