"""Run from the root with Playwright and its Chromium browser installed."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    chrome=os.environ.get('CHROMIUM')
    browser=pw.chromium.launch(executable_path=chrome or None)
    for name in ('smoke','wallet','recovery','shuffle','phone','cartel','addresses'):
        page=browser.new_page()
        page.route("https://**/*",lambda route:route.abort())
        page.goto(Path('assets/index.html').resolve().as_uri())
        page.evaluate(Path('tests',name+'.js').read_text().strip().rstrip(';'))
        print(name,page.title())
        assert page.title()=='SUCCESS',name
        page.close()
    browser.close()
