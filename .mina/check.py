"""Check static publication, legacy removal, scope of the loader and brand assets."""
import json
import os
from pathlib import Path
import re
import sys
from urllib.parse import urljoin, urlsplit
import xml.etree.ElementTree as ET

from risk import Page, git, tree, read, local, TRACK, HTML
from publish_guard import sitemap

cfg = json.loads(Path(__file__).with_name("publication.json").read_text())
plan = json.loads((Path(os.environ["RUNNER_TEMP"]) / "mina-risk.json").read_text())
level = plan["level"]
assert str(level) == sys.argv[1] and level in (1, 2, 3, 4) and not plan["errors"]
base = plan["base"]
old, files = tree(base), tree("HEAD")
assert not old.keys() - files.keys(), "File removed"
site = cfg["site_url"]
prefix = urlsplit(site).path
switching = git("rev-parse", base + "^{tree}").decode().strip() == cfg["legacy_tree"]
loader = cfg["loader"]
raw = Path(loader).read_bytes()
assert b'GTM-5C8NB8QH' in raw and b'G-H8FLV1B8H1' in raw
assert cfg["legacy_id"].encode() not in raw
coverage_update = git('rev-parse',base+'^{tree}').decode().strip() == '70da33e3eddb7f92a8d5d2173e11c00e3228dc0f'
if coverage_update:
    assert level==4 and files[loader][1]=='6a77bddae6985e85033b24c1db191c66ce2da59b'
    assert files['.mina/publication.json'][1]=='5e8498b45e3dfcf60dbea9d5f0a2cfa33119530e'
elif not switching:
    assert read(base, loader) == raw, "Review changes to the measurement policy separately"
for name, expected in cfg["logos"].items():
    assert files[name][1] == expected, ("Unreviewed brand asset", name)
    assert ET.parse(name).getroot().tag.split('}')[-1] == "svg", name

def published(p):
    return not any(part.startswith('.') for part in Path(p).parts) and Path(p).parts[0] not in cfg["exclude"]

def resources(text):
    return [url.strip() for _, url in re.findall(r"""url\(\s*(['"]?)(.*?)\1\s*\)""", text, re.I)
            if url.strip() and not url.strip().startswith(('data:', '#'))]

def css_missing(text, path, paths):
    refs = Page('')
    refs.refs = resources(text)
    return refs.missing(path, site, paths)

class Contract(Page):
    def __init__(self, raw):
        self.settings = 0
        self.js = []
        self.css = []
        self.logos = []
        super().__init__(raw)

    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag, attrs)
        a = dict(attrs)
        if tag == 'button' and 'data-mina-settings' in a:
            self.settings += 1
        if tag == 'script' and 'mina.js' in a.get('src', ''):
            self.js.append(a['src'])
        if tag == 'link' and 'mina.css' in a.get('href', ''):
            assert a.get('rel') == 'stylesheet'
            self.css.append(a['href'])
        if tag == 'img' and 'wordmark' in a.get('src', ''):
            self.logos.append((a['src'], a.get('alt')))
        if tag == 'meta' and (a.get('property') or a.get('name')) in ('og:image', 'twitter:image'):
            self.refs.append(a['content'])

routes = sitemap(Path("sitemap.xml").read_bytes())
assert all(u.startswith(site) and not urlsplit(u).query and not urlsplit(u).fragment for u in routes)
indexable = {local(u, site) for u in routes}
assert len(indexable) == len(routes) and indexable <= files.keys()
assert '404.html' not in indexable
cards = set(cfg['measured_noindex_cards'])
assert cards == set(["quiz-results/01.html","quiz-results/02.html","quiz-results/03.html","quiz-results/04.html","quiz-results/05.html","quiz-results/06.html","quiz-results/07.html","quiz-results/08.html","quiz-results/09.html","quiz-results/10.html"])
assert not cards & indexable and not cfg['non_tracking_public']
eligible = indexable | cards
pages = {p for p in files if published(p) and Path(p).suffix.lower() in HTML}
assert eligible and eligible == pages - {'404.html'}
for p in sorted(pages):
    new = Path(p).read_text(encoding='utf-8-sig')
    a = Contract(new)
    assert a.shape and a.private() == (p not in indexable), ("index policy", p)
    assert not TRACK.search(new), ("Direct analytics code", p)
    allowed = p in eligible
    assert a.settings == int(allowed) and a.js == ([prefix + loader] if allowed else []), ("settings/loader", p)
    assert a.css == ([prefix + 'mina.css'] if allowed else []), ("settings CSS", p)
    assert a.tracking == a.js, ("Unapproved loader", p)
    assert not a.missing(p, site, files), ("broken link/asset", p, a.missing(p, site, files))
    assert not a.fragments - a.targets, ("missing anchor", p, a.fragments - a.targets)
    if p in cards:
        assert a.canon == [site + p], ("card canonical", p)
    else:
        assert len(a.canon) <= 1 and (not allowed or a.canon[0] in routes), ("canonical", p)
    if p in old:
        prior = read(base, p).decode('utf-8-sig')
        b = Contract(prior)
        assert a.private() == b.private() and a.canon == b.canon and a.robots == b.robots, p
        assert a.logos == b.logos, ("brand or alternative text changed", p)
        assert not css_missing(new, p, files) - css_missing(prior, p, old), ("embedded CSS", p)
        if switching:
            assert ''.join(''.join(a.text).split()) == ''.join(''.join(b.text).split()), ("visible text changed during migration", p)
            assert b.targets <= a.targets, ("id lost during migration", p)
            assert [r for r in a.refs if r not in (prefix + loader, prefix + 'mina.css')] == [
                r for r in b.refs if not r.startswith(('https://www.googletagmanager.com/gtag/js?', 'https://api.visitorbadge.io/'))], ("link change", p)
    for name, alt in a.logos:
        assert local(urljoin(urljoin(site, p), name), site) in cfg['logos'], (p, name)

for p in files:
    if not published(p):
        continue
    suffix = Path(p).suffix.lower()
    if suffix in {'.js', '.mjs', '.cjs'} and p != loader:
        assert not TRACK.search(Path(p).read_text()), ("Unexpected tracking JS", p)
    if suffix in {'.css', '.svg'} and p in plan['reasons']:
        new = Path(p).read_text(encoding='utf-8-sig')
        prior = read(base, p).decode('utf-8-sig') if p in old else ''
        assert not css_missing(new, p, files) - css_missing(prior, p, old), ("missing CSS image/font", p)
if plan['images']:
    from PIL import Image
    for p in plan['images']:
        with Image.open(p) as img:
            img.verify()
        with Image.open(p) as img:
            img.load()
print("PASS", len(pages), "HTML |", len(routes), "indexed routes |", len(eligible), "consent gates |", len(pages - eligible), "excluded |", len(cfg['logos']), "brand assets")
