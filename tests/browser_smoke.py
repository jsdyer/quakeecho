"""Exercise the built science explorer at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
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
    areas = json.loads((ROOT / "dist/data/edition.json").read_text())['areas']
    rows = {r["city"]: r for r in areas}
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
                assert page.locator('#area-name').inner_text() == 'Sechelt'
                assert page.locator('#intensity').inner_text() == f"{rows['Sechelt']['intensity']:.1f}"
                page.locator('.dot').filter(has_text='Victoria ·').first.dispatch_event('click')
                assert page.locator('#area-name').inner_text() == 'Victoria'
                near = page.locator('.dot').count()
                page.locator('[data-city=Vancouver]').click()
                assert page.locator('#responses').inner_text() == f"{rows['Vancouver']['reports']:,}"
                page.locator('#pin-area').click()
                page.locator('[data-city=Sechelt]').click()
                expect(page.locator('#pinned-ring')).to_be_visible()
                expect(page.locator('#base-name')).to_have_text('Vancouver')
                expect(page.locator('#difference')).to_contain_text('higher')
                shared = page.locator('#area-link').evaluate('link => link.href')
                page.goto(shared)
                expect(page.locator('#area-name')).to_have_text('Sechelt')
                expect(page.locator('#base-name')).to_have_text('Vancouver')
                page.locator('#next-area').click()
                page.locator('#back-area').click()
                expect(page.locator('#area-name')).to_have_text('Sechelt')
                page.locator('#pin-area').click()
                expect(page.locator('#comparison')).to_be_hidden()
                page.locator('#range').select_option('all')
                assert page.locator('.dot').count() > near
                for button, field, best in [("strongest","intensity",max),("most","reports",max),("nearest","distance",min)]:
                    page.locator("#"+button).click()
                    selected = page.locator("#inspect").input_value()
                    selected_row = next(r for r in areas if r["area"] == selected)
                    assert selected_row[field] == best(r[field] for r in areas)
                page.locator('#inspect').select_option(index=2)
                assert page.locator('#pin').text_content() == page.locator('#area-name').inner_text()
                page.locator('#reset').click()
                page.locator('details summary').click()
                page.locator('#place').fill('Sechelt')
                assert 'Sechelt' in page.locator('#rows').inner_text()
                page.locator('#country').select_option('ca')
                page.locator('#place').fill('Walnut Grove, BC')
                expect(page.locator('#area-name')).to_have_text('Walnut Grove')
                page.locator('#place').fill('V2Y 1A1')
                expect(page.locator('#places')).to_contain_text('town or neighbourhood')
                expect(page.locator('#chart')).to_be_hidden()
                page.locator('[data-city="Point Roberts"]').click()
                expect(page.locator('#country')).to_have_value('')
                page.locator('#place').fill('98281')
                expect(page.locator('#area-source')).to_contain_text('U.S. ZIP 98281')
                page.locator('#country').select_option('ca')
                expect(page.locator('#chart')).to_be_hidden()
                page.locator('#reset').click()
                page.locator('#place').fill('zzzz-never')
                assert '0 matching' in page.locator('#places').inner_text()
                page.locator('#place').fill('');page.locator('#minimum').select_option('100')
                assert page.locator('#rows tbody tr').count() > 0
                page.locator('#reset').click()
                page.locator('details summary').click()
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                expect(page.locator("#area-filters")).to_be_hidden()
                page.locator("#toggle-filters").click()
                expect(page.locator("#place")).to_be_visible()
                page.locator("#toggle-filters").click()
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.locator('a[href="./felt/"]').click()
                assert page.locator('.pair').count() >= 5
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.get_by_role("link",name="Vancouver",exact=True).click()
                expect(page.locator('#area-name')).to_have_text('Vancouver')
                page.get_by_role("link",name="Search earthquake history near a Canadian community").click()
                expect(page.locator("#coverage")).to_contain_text("lies inside")
                page.locator('#years button').first.click()
                expect(page.locator('#year-detail')).to_contain_text('2016')
                assert all(value.startswith("2016") for value in page.locator("tbody td:first-child a").all_text_contents())
                page.locator('#all-years').click()
                expect(page.locator('#year-detail')).to_contain_text('All years')
                page.screenshot(path=str(screenshots / "annual.png"),full_page=True)
                page.locator("[name=lon]").fill("-142")
                page.get_by_role("button",name="Search catalogue").click()
                expect(page.locator("#coverage")).to_contain_text("Partial geographic coverage")
                page.get_by_role("link",name="Halifax, NS").click()
                expect(page.get_by_role("heading",level=1)).to_contain_text("Halifax")
                expect(page.locator("#status")).to_contain_text("matching events")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.locator('tbody td a[href*="depth/"]').first.click()
                expect(page.locator('#pair')).to_be_visible()
                assert page.locator('#event').input_value() in page.url
                page.locator('#coast').click()
                assert page.locator('#event').input_value() == 'us7000pfbs'
                assert page.locator('#a-depth').inner_text() == '10 km'
                page.locator('#deep').click()
                deep = float(page.locator('#b-depth').inner_text().split()[0])
                page.locator('#shallow').click()
                assert float(page.locator('#b-depth').inner_text().split()[0]) < deep
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "depth-mobile.png"),full_page=True)
                page.locator('#saint').click()
                expect(page.locator('#network')).to_have_value('iceland')
                expect(page.locator('#b-size')).to_contain_text('Mw')
                page.locator('#custom summary').click()
                page.fill('#filter','Katla')
                expect(page.locator('#b-place')).to_have_text('Katla')
                assert 'api.vedur.is' in page.locator('#b-source').get_attribute('href')
                saved = page.locator('#share').get_attribute('href')
                peer = page.locator('#peer').input_value()
                page.goto(saved)
                page.reload()
                expect(page.locator('#peer')).to_have_value(peer)
                assert 'Katla' in page.locator('#csv').get_attribute('href')
                page.set_viewport_size({"width": 1280, "height": 1000})
                page.locator('#saint').click()
                page.screenshot(path=str(screenshots / "depth.png"),full_page=True)
                page.locator('#custom summary').click()
                page.locator('#network').select_option('nz')
                page.fill('#filter','zzzzz-absent')
                expect(page.locator('#pair')).to_be_hidden()
                page.fill('#filter','Kaikoura')
                expect(page.locator('#b-place')).to_contain_text('Kaikoura')
                page.fill('#anchor','Tofino 2018')
                expect(page.locator('#a-place')).to_contain_text('Tofino')
                page.fill('#anchor','')
                page.locator('#next-a').click()
                expect(page.locator('#count-a')).to_contain_text('51–100')
                page.get_by_role("link",name="Listen",exact=True).click()
                expect(page.locator("#stations .station")).to_have_count(5)
                expect(page.locator("#stations .site").first).to_contain_text("Vancouver")
                page.locator('[data-case="orcas"]').click()
                expect(page.locator("#stations .site").first).to_contain_text("Sidney")
                page.set_viewport_size({"width": 350, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                # Exercise failure and retry protection without contacting NRCan.
                page.route("**/fdsnws/dataselect/**", lambda r: r.fulfill(
                    status=204, headers={"Access-Control-Allow-Origin":"*"}))
                page.locator("#fetch").click()
                expect(page.locator("#message")).to_contain_text("enough complete")
                expect(page.locator("#player")).to_be_hidden()
                assert not errors, errors
                browser.close()
            print("Browser checks passed: project subpath, filters, source evidence and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
