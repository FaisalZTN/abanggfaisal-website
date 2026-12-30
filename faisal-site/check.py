import subprocess,os,pathlib,json,re
from html.parser import HTMLParser
from urllib.parse import parse_qs, unquote, urljoin, urlsplit
from xml.etree import ElementTree
P=pathlib.Path(__file__).parent
class Parser(HTMLParser):
    def __init__(self):super().__init__();self.links=[];self.ids=set();self.h1=0;self.meta={};self.canonical=None;self.quiz_packages={}
    def handle_starttag(self,t,a):
        a=dict(a)
        if a.get('id'):self.ids.add(a['id'])
        if t=='a':self.links.append(a.get('href',''))
        if t=='h1':self.h1+=1
        if t=='option' and a.get('data-bank'):
            self.quiz_packages[a['value']] = a['data-block']
        if t=='meta' and (key := a.get('name') or a.get('property')):
            self.meta[key] = a.get('content')
        if t=='link' and a.get('rel') == 'canonical':
            self.canonical = a.get('href')
for preview in [False,True]:
    env=dict(os.environ,PREVIEW_CONTENT='1' if preview else '0');subprocess.run(['python3','build.py'],cwd=P,env=env,check=True)
    scenario = P/'dist/ruang-belajar/tutorial/benda-asing-kornea/index.html'
    assert 'href="/modul/pbl-corpus-alienum-kornea.html"' in scenario.read_text(), scenario
    files=list((P/'dist').rglob('*.html'))
    header_rules = (P / 'dist/_headers').read_text().splitlines()
    assert sum(line.startswith(('/', 'https://')) for line in header_rules) <= 100
    # Cloudflare Pages tidak menggabungkan blok path yang sama: tiap path hanya boleh satu blok.
    paths = [line for line in header_rules if line.startswith('/')]
    assert len(paths) == len(set(paths)), 'blok path ganda di _headers'
    root_block = header_rules[header_rules.index('/*') + 1:header_rules.index('/admin/*')]
    for name in ('Strict-Transport-Security', 'Permissions-Policy', 'Content-Security-Policy-Report-Only'):
        assert any(line.strip().startswith(name + ':') for line in root_block), name
    assert any('X-Robots-Tag: noindex' in line for line in header_rules[header_rules.index('/admin/*'):header_rules.index('/admin/*') + 4])
    cbt = Parser()
    cbt.feed((P / 'dist/ruang-belajar/latihan-soal/index.html').read_text(encoding='utf-8'))
    descriptions = {}
    canonical_urls = set()
    for f in files:
        if 'admin' in f.parts:continue
        s=f.read_text();p=Parser();p.feed(s);assert p.h1==1,f
        assert p.canonical and p.meta.get('description'), f
        if 'modul' not in f.parts:
            data = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', s).group(1))
            image = p.meta['og:image']
            assert data['url'] == p.canonical == p.meta['og:url'], f
            assert data['image'] == image and (P / 'dist' / urlsplit(image).path.lstrip('/')).is_file(), f
            assert p.canonical not in canonical_urls, f
            assert p.meta['description'] not in descriptions, (f, descriptions.get(p.meta['description']))
            descriptions[p.meta['description']] = f
            if f.name != '404.html':
                canonical_urls.add(p.canonical)
            if '/journal/' in p.canonical and '/journal/' != urlsplit(p.canonical).path:
                assert data['@type'] == 'Article', f
            route = urlsplit(p.canonical).path
            if route == '/ruang-belajar/latihan-soal/':
                assert data['@type'] == 'Quiz', f
            elif route == '/ruang-belajar/blok/metodologi-riset-ii/':
                assert data['@type'] == 'Course', f
            elif route.startswith('/shop/') and route != '/shop/':
                assert data['@type'] == 'Product', f
        for u in p.links:
            if not u:continue
            base = '/' + f.relative_to(P / 'dist').as_posix().removesuffix('index.html')
            target = urlsplit(urljoin('https://abanggfaisal.my.id' + base, u))
            if target.scheme not in {'http', 'https'} or target.netloc != 'abanggfaisal.my.id':continue
            if target.path == '/ruang-belajar/latihan-soal/':
                query = parse_qs(target.query)
                if 'paket' in query:
                    package = query['paket'][0]
                    assert package in cbt.quiz_packages, (f, u)
                    if 'blok' in query:
                        assert cbt.quiz_packages[package] == query['blok'][0], (f, u)
            if target.path == '/ruang-belajar/belajar-osce/feedback/':
                assert target.path in json.loads((P/'dist/_routes.json').read_text())['include']
                continue
            if target.path == '/workroom/':continue  # Served by the authenticated Worker.
            path=P/'dist'/unquote(target.path.lstrip('/'))
            if path.is_dir():path=path/'index.html'
            assert path.is_file(),(f,u)
            if target.fragment and path.suffix == '.html':
                linked=Parser()
                linked.feed(path.read_text())
                assert unquote(target.fragment) in linked.ids,(f,u)
    sitemap = ElementTree.parse(P / 'dist/sitemap.xml')
    sitemap_urls = {entry.text for entry in sitemap.findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')}
    assert sitemap_urls == (set() if preview else canonical_urls)
    assert not (P/'dist/shop').exists()
    assert not any('/shop/' in url for url in sitemap_urls)
    for folder,route in [('journal','journal')]:
        for file in (P/'content'/folder).glob('*.json'):
            item=json.loads(file.read_text())
            assert (P/'dist'/route/item['id']/'index.html').exists()==(preview or item['status']=='published')
    assert ('noindex,nofollow' in (P/'dist/index.html').read_text())==preview
subprocess.run(['python3','build.py'],cwd=P,env=dict(os.environ,PREVIEW_CONTENT='0'),check=True)
study_js=(P/'public/study-v3.js').read_text(encoding='utf-8')
study_css=(P/'public/study-v3.css').read_text(encoding='utf-8')
assert '\U0001f512' not in study_js, 'Use monochrome Tabler #lock SVG instead of lock emoji in study-v3.js'
assert 'transition:transform 260ms var(--v2-ease-tab),width' not in study_css, 'Avoid non-GPU width transition on .v2-tab-indicator'
print('PASS: production/preview builds, internal links, one H1, metadata, draft isolation')
