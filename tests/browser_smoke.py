"""Exercise the built science explorer at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.locator('#loading').wait_for(state='hidden')
                assert '4.7 Mw' in page.locator('#result').inner_text()
                page.locator('#place').fill('Sechelt')
                assert 'Sechelt' in page.locator('#rows').inner_text()
                page.locator('#place').fill('zzzz-never')
                assert '0 matching' in page.locator('#places').inner_text()
                page.locator('#place').fill('');page.locator('#minimum').select_option('100')
                assert page.locator('#rows tbody tr').count() > 0
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.get_by_role("link",name="Search earthquake history near a Canadian community").click()
                expect(page.locator("#coverage")).to_contain_text("lies inside")
                page.locator("[name=lon]").fill("-142")
                page.get_by_role("button",name="Search catalogue").click()
                expect(page.locator("#coverage")).to_contain_text("Partial geographic coverage")
                page.get_by_role("link",name="Halifax, NS").click()
                expect(page.get_by_role("heading",level=1)).to_contain_text("Halifax")
                expect(page.locator("#status")).to_contain_text("matching events")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                assert not errors, errors
                browser.close()
            print("Browser checks passed: project subpath, filters, source evidence and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
