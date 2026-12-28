"""Serve committed files in memory at the public paths, without any actual network traffic."""
import json
import os
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit
from playwright.sync_api import sync_playwright
from risk import tree, HTML

cfg = json.loads(Path(__file__).with_name('publication.json').read_text())
plan = json.loads((Path(os.environ['RUNNER_TEMP'])/'mina-risk.json').read_text())
root = Path(cfg['public_root']).resolve()
prefix = cfg['site_url']
site = urlsplit(prefix)
attempts = []
errors = []

def serve(route):
    u = urlsplit(route.request.url)
    if u.scheme != 'https' or u.netloc != site.netloc or not u.path.startswith(site.path):
        if any(x in u.netloc for x in ('googletagmanager', 'google-analytics', 'doubleclick')):
            attempts.append(u.netloc)
        return route.abort()
    file = (root / unquote(u.path[len(site.path):])).resolve()
    if file.is_dir():
        file = file / 'index.html'
    if not file.is_relative_to(root) or not file.is_file():
        return route.fulfill(status=404, body='Missing')
    route.fulfill(path=file)

def menu_test(page, width):
    if site.path == '/ppp/':
        if width > 500:
            assert page.locator('#site-nav a').first.is_visible()
            return
        toggle = page.locator('#menu-toggle')
        toggle.click(timeout=4000)
        assert toggle.get_attribute('aria-expanded') == 'true'
        assert page.locator('#site-nav a').first.is_visible()
        toggle.click(timeout=4000)
        assert toggle.get_attribute('aria-expanded') == 'false'
    else:
        page.locator('#menu-open').click(timeout=8000)
        page.locator('#site-menu[open]').wait_for(timeout=4000)
        page.locator('#menu-close').click(timeout=4000)
        page.locator('#site-menu').wait_for(state='hidden', timeout=4000)

pages = {'index.html', *cfg['samples']}
for p in (tree('HEAD') if plan['level'] == 4 else plan['html']):
    path = Path(p)
    if path.suffix.lower() in HTML and path.parts[0] not in cfg['exclude'] and not any(k.startswith('.') for k in path.parts):
        pages.add(p)
with sync_playwright() as pw:
    for engine, width in [(pw.chromium, 1366), (pw.webkit, 390)]:
        browser = engine.launch()
        ctx = browser.new_context(viewport={'width':width, 'height':860}, service_workers='block', reduced_motion='reduce')
        ctx.route('**/*', serve)
        for p in sorted(pages):
            page = ctx.new_page()
            page.on('pageerror', lambda err:errors.append(str(err)))
            url = prefix + quote('' if p == 'index.html' else p)
            response = page.goto(url, wait_until='load', timeout=20000)
            assert response and response.ok, (p, response)
            assert page.title().strip() and page.locator('body').inner_text().strip(), p
            if p == 'index.html' or p in cfg['samples']:
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), ('overflow', width, p)
            if p == 'index.html':
                menu_test(page, width)
            if p == '404.html':
                assert page.locator('a[href]').count() > 0
            if page.locator('img[src*="wordmark"]').count():
                assert page.locator('img[src*="wordmark"]').first.evaluate('(img)=>img.complete && img.naturalWidth>0'), ('logo', p)
            assert not attempts and not errors, (p, attempts, errors)
            page.close()
        print(engine.name, width, len(pages), 'OK', flush=True)
        browser.close()
