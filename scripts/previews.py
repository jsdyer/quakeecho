"""Capture dated examples from the built tool. Run a local server for dist/ first."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:8000/'
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for community in (False, True):
        page = browser.new_page(viewport={'width':1200,'height':630})
        page.goto(BASE + ('community/langley/' if community else ''))
        page.wait_for_selector('#years button' if community else '#pin')
        if community:
            date = json.loads((ROOT/'web/data/community.json').read_text())['checked_at'][:10]
            title = 'Earthquakes by year'
            detail = 'Example near Langley, BC · Within 250 km · Magnitude 3+ · Through ' + date
            selector, filename = '#years', 'history.png'
        else:
            title = 'Where did people feel the shaking?'
            detail = 'Sunshine Coast · February 21, 2025 · Larger circles mean more responses'
            selector, filename = '#plot', 'shaking.png'
        page.evaluate("""([title, detail, selector]) => {
          const chart=document.querySelector(selector);
          const brand=document.createElement('strong'),heading=document.createElement('h1'),caption=document.createElement('p');
          brand.textContent='QUAKE ECHO     /     COOLCODE.CA';
          heading.textContent=title;caption.textContent=detail;
          document.body.replaceChildren(brand,heading,caption,chart);
        }""", [title, detail, selector])
        page.add_style_tag(content="""
          body { padding:42px 55px; background:#fffefa }
          body>strong { letter-spacing:.14em; color:#94451c; font-size:23px }
          body h1,body[data-tool-id] h1 { font-size:67px; margin:20px 0 }
          body p { font-size:26px; margin:0 0 25px }
          .track { height:210px }
          .year-grid button { font-size:24px }
          #plot text { font-size:19px }
        """)
        page.screenshot(path=str(ROOT/'web'/filename))
    browser.close()
