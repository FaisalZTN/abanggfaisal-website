import base64, json, html, pathlib, shutil, os, re, hashlib, subprocess
from urllib.parse import urlparse
from collection_build import apply_collections, sources
from build_deps import ensure
ensure()
from study import build_study
from study_prescriptions import RECIPE_SKDI
from about_archive import render_archive
from social import home_social_card, social_card
from foundation import structured_data
from images import optimize, tag, ASSETS
from editorial import normalize, media, render_article, available, label, https_url
P=pathlib.Path(__file__).parent
collection_versions = apply_collections(P)
D=P/'dist'
if D.exists(): shutil.rmtree(D)
shutil.copytree(P/'public',D)
shutil.copyfile(P/'design-tokens.css', D/'design-tokens.css')
optimize(P/'public',D)
versioned_assets = set()

def asset(name, data=None, *, generated=False):
    if data is None: data=(P/'public'/name).read_bytes()
    path=pathlib.Path(name)
    versioned=path.stem+'.'+hashlib.sha256(data).hexdigest()[:12]+path.suffix
    output = f'generated/{versioned}' if generated else versioned
    (D / output).write_bytes(data)
    (D / path).unlink(missing_ok=True)
    if not generated:
        versioned_assets.add('/' + output)
    return '/' + output
icon_source = (P/'public/gentleface-icons.svg').read_text()
gentleface_url = asset('gentleface-icons.svg')
tabler_url = asset('workroom-tabler.svg')
public_icons = {'arrow-left', 'arrow-right', 'arrow-up', 'external-link', 'brand-instagram', 'chevron-left', 'chevron-right'}
selected_symbols = ''.join(re.findall(
    r'<symbol id="(?:' + '|'.join(sorted(public_icons)) + r')"[^>]*>.*?</symbol>', icon_source, flags=re.S,
))
public_icon_url = asset('site-icons.svg', ('<svg xmlns="http://www.w3.org/2000/svg">' + selected_symbols + '''
    <symbol id="message-circle" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 16a9 9 0 1 1 4 4l-5 1zM8 10h8M8 14h5"/>
    </symbol>
    <symbol id="timer" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9 2h6M12 2v3"/>
    </symbol>
    <symbol id="journal-heart" viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 1 0-7.8 7.8l8.8 8.8 8.8-8.8a5.5 5.5 0 0 0 0-7.8Z"/></symbol>
    <symbol id="journal-up" viewBox="0 0 24 24"><path d="M12 3 3 12h5v8h8v-8h5Z"/></symbol>
    <symbol id="journal-share" viewBox="0 0 24 24"><path d="m13 4 8 7-8 7v-4c-4.4 0-7.3 1.1-10 5 0-6.3 3.8-10 10-11Z"/></symbol>
    <symbol id="journal-eye" viewBox="0 0 24 24"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></symbol>
    <symbol id="clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
    <symbol id="pin" viewBox="0 0 24 24"><path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/></symbol>
    <symbol id="person" viewBox="0 0 24 24"><circle cx="12" cy="7" r="4"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/></symbol>
    <symbol id="video" viewBox="0 0 24 24"><rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-4v12l-6-4"/></symbol>
    <symbol id="menu" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></symbol>
    </svg>''').encode())

def site_icon(name):
    sprite = tabler_url if name in {'stethoscope', 'database', 'calendar-day', 'target', 'checklist', 'coffee', 'file-text'} else public_icon_url
    return f'<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="{sprite}#{name}"/></svg>'

theme_icon = """<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <mask id="header-theme-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="white"/>
        <circle class="theme-icon-cutout" cx="16.5" cy="7.5" r="5" fill="black"/>
    </mask>
    <g mask="url(#header-theme-mask)">
        <circle class="theme-icon-disc" cx="12" cy="12" r="4.5" fill="currentColor"/>
    </g>
    <path class="theme-icon-rays" d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"
        fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
</svg>"""

def workroom_asset_data(name):
    return (P / 'public' / name).read_bytes().replace(b'/gentleface-icons.svg', gentleface_url.encode())

workroom_worker = D / '_worker.js'
workroom_source = workroom_worker.read_text(encoding='utf-8').replace('/gentleface-icons.svg', gentleface_url).replace('/workroom-tabler.svg', tabler_url)
# Bundle the editor only for the Notes panel. Keep the existing Pages build command.
editor_lock = hashlib.sha256((P / 'package-lock.json').read_bytes()).hexdigest()
editor_stamp = P / 'node_modules/.workroom-editor-lock'
editor_bundler = P / 'node_modules/.bin' / ('esbuild.cmd' if os.name == 'nt' else 'esbuild')
if not editor_bundler.exists() or not editor_stamp.exists() or editor_stamp.read_text() != editor_lock:
    npm = 'npm.cmd' if os.name == 'nt' else 'npm'
    subprocess.run([npm, 'ci', '--no-audit', '--no-fund'], cwd=P, check=True)
    editor_stamp.write_text(editor_lock)
editor_bundle = subprocess.check_output([str(editor_bundler), 'workroom-block-editor.js', '--bundle', '--format=esm', '--minify'], cwd=P)
editor_url = asset('workroom-block-editor.js', editor_bundle)
workroom_note_format = asset('workroom-note-format.js')
workroom_image_upload = asset('workroom-image-upload.js')
workroom_attachment = asset('workroom-attachment.js', workroom_asset_data('workroom-attachment.js').replace(
    b'/workroom-image-upload.js', workroom_image_upload.encode(),
))
workroom_source = workroom_source.replace(
    "import { notePreview, readBlockNote, noteBodyText } from './workroom-note-format.js';",
    (P / 'public/workroom-note-format.js').read_text(encoding='utf-8').replace('export function ', 'function '),
)
workroom_notes_source = workroom_asset_data('workroom-notes.js').decode('utf-8').replace(
    "'./workroom-note-format.js'", f"'.{workroom_note_format}'"
)
workroom_notes_source = workroom_notes_source.replace('/workroom-block-editor.js', editor_url).replace('/workroom-image-upload.js', workroom_image_upload)
workroom_notes_source = workroom_notes_source.replace('/workroom-attachment.js', workroom_attachment)
workroom_notes_url = asset('workroom-notes.js', workroom_notes_source.encode('utf-8'))
workroom_source = workroom_source.replace('"/workroom-notes.js"', f'"{workroom_notes_url}"')
for workroom_asset in ('workroom.css', 'workroom-theme.js', 'workroom-nav.js', 'workroom-greeting.js', 'workroom-calendar.js', 'workroom-agenda-check.js', 'workroom-review.js', 'workroom-private-notes.js', 'workroom-task-detail.js', 'workroom-quick-check.js', 'workroom-link-options.js', 'workroom-image-upload.js', 'workroom-hero.webp', 'workroom-favicon.svg'):
    source = workroom_asset_data(workroom_asset)
    if workroom_asset == 'workroom-task-detail.js':
        source = source.replace(b'/workroom-attachment.js', workroom_attachment.encode())
        source = source.replace(b'/workroom-image-upload.js', workroom_image_upload.encode()).replace(
            b'/workroom-block-editor.js', editor_url.encode(),
        ).replace(b'/workroom-note-format.js', workroom_note_format.encode())
    workroom_source = workroom_source.replace(
        f'"/{workroom_asset}"', f'"{asset(workroom_asset, source)}"'
    )
comment_migration = (P/'migrations/comments/0001_moderation_and_limits.sql').read_text()
workroom_source = workroom_source.replace('/* BUILD_COMMENT_SCHEMA */ []', json.dumps(
    [sql.strip() for sql in comment_migration.split(';') if sql.strip()]
))
inter_url = asset('fonts/inter-latin.woff2')
cbt_css = D / 'admin/cbt-import.css'
cbt_css.write_text(cbt_css.read_text().replace('/fonts/inter-latin.woff2', inter_url))
style_data = (P / 'public/style.css').read_bytes().replace(b'/fonts/inter-latin.woff2', inter_url.encode())
style_data += b'\n' + (P / 'public/motion.css').read_bytes()
style_data += b'\n' + (P / 'public/resep-index.css').read_bytes()
style_url = asset('style.css', style_data)
celestial_css = (P / 'public/celestial.css').read_bytes()
celestial_url = asset('celestial.css', celestial_css)
# Keep the original URL for standalone modules and previously exported HTML.
(D / 'celestial.css').write_bytes(celestial_css)
celestial_icons = asset('celestial-icons.svg')
favicon_revision = hashlib.sha256((P / 'public/favicon.svg').read_bytes() + (P / 'public/favicon.ico').read_bytes()).hexdigest()[:12]
# Version the lazy dashboard and both stylesheets before hashing their importer.
study_shell = (P / 'public/study-v3.js').read_bytes()
# Use the same published lecture sources as the block pages.
def calendar_rows():
    def entries(folder):
        for path in sorted((P/'content'/folder).glob('*.json')):
            yield json.loads(path.read_text(encoding='utf8'))
    teachers = {t['id']: t['title'] for t in entries('study-teachers')}
    blocks = {key: [] for key in ('ksi', 'kms', 'neuropsikiatri', 'metodologi-riset-ii')}
    for row in entries('study-lectures'):
        block = row.get('block', 'ksi')
        if block not in blocks or not row.get('lecture_date') or row.get('status') != 'published':
            continue
        blocks[block].append(dict(id='lecture48-'+row['id'], title=row['title'], date=row['lecture_date'],
            kind='Kuliah', time=row.get('lecture_start') or '', end=row.get('lecture_end') or '',
            room=row.get('lecture_location') or '', note=row.get('schedule_note') or '',
            people=', '.join(teachers[k] for k in row.get('teachers', []) if k in teachers)))
    return [sorted(rows, key=lambda r: (r['date'],r['time'])) for rows in blocks.values()]

def study_topics():
    def load(name):
        return json.loads((P/name).read_text(encoding='utf-8'))
    for group in load('content/osce-anamnesis.json'):
        for case in group['scenarios']:
            label = 'Skenario '+group['code']+' · '+str(case['num'])
            yield [1,case['title'],label,case['id'],case.get('complaint','')]
    for path in sorted((P/'content/study-prescriptions').glob('*.json')):
        item=load(path)
        if item.get('status')=='published':
            yield [5,item['title'],'Resep Penyakit','',item.get('system','')]
    for year in ('2012','2024'):
        for item in load('public/skdi-'+year+'.json'):
            yield [8,item['name'],'SKDI '+year,year,item['system']]
    generator=(P/'generator-resep.js').read_text(encoding='utf8')
    for group in json.loads(generator.split('const FORNAS_PACKED = ')[1].split(';\n')[0]).values():
        for drug in group.split(';'):
            if drug:
                yield [6,drug.split('|')[0],'e-Fornas','',drug]
    for case in load('osce-live.json'):
        yield [2,case['patientName'],'Pasien '+case['block'],case['patientName'],case['neutralLabel']]
    semesters = load('content/study-osce.json')
    for code in ('kms','knp','ksi'):
        name=next((b['title'] for sem in semesters if sem['semester']==5 for b in sem['blocks'] if b['id']==code),None)
        if name:
            yield [1,name,'Modul Skill Lab 4','/modul/osce-'+code+'.html','']

topics_index = asset('study-topics.json', json.dumps(list(study_topics()), ensure_ascii=False, separators=(',', ':')).encode(), generated=True)
study_shell = study_shell.replace(b'/generated/study-topics.json', topics_index.encode())
study_shell = study_shell.replace(b'/* CALENDAR */ []', json.dumps(calendar_rows(),ensure_ascii=False).encode())
for name in ('study-v3.css', 'study-module.css'):
    study_shell = study_shell.replace(('/' + name).encode(), asset(name).encode())
study_url = asset('study-v3.js', study_shell)
app_source = (P / 'public/app.js').read_bytes().replace(b'/study-v3.js', study_url.encode())
script_url = asset('app.js', app_source)
# Old tabs can still request the previous, unversioned URLs.
for name in ('study-v3.js', 'study-v3.css', 'study-module.css'):
    shutil.copyfile(P / 'public' / name, D / name)
journal_story_url=asset('journal-story.js')
theme_bootstrap = '''<script>
(() => {
  let dark = matchMedia('(prefers-color-scheme: dark)').matches;
  let palette = '';
  try {
    const rb = localStorage.getItem('rb-theme');
    if (rb === 'celestial' || rb === 'black' || rb === 'light' || rb === 'pink') {
      palette = rb;
      dark = rb === 'celestial' || rb === 'black';
    } else {
      const saved = localStorage.getItem('theme') || localStorage.getItem('osce_sl4_theme');
      if (saved === 'dark' || saved === 'light') dark = saved === 'dark';
    }
    if (document.documentElement.dataset.journalReading && localStorage.getItem('journal-reading-mode') === 'standard') {
      delete document.documentElement.dataset.journalReading;
    }
  } catch {}
  document.documentElement.classList.toggle('dark', dark);
  if (palette === 'pink' || palette === 'black') document.documentElement.dataset.rbTheme = palette;
  if (location.pathname === '/ruang-belajar/' && window.self === window.top) {
    document.documentElement.classList.add('rb-v3-boot');
  }
})();
</script><style>html.rb-v3-boot body{background:#f5f9ff!important;background-image:none!important}html.rb-v3-boot.dark body{background:#081031!important}html.rb-v3-boot[data-rb-theme="pink"] body{background:#fff7fa!important}html.rb-v3-boot[data-rb-theme="black"] body{background:#000!important}html.rb-v3-boot body>:not(#app,#wave43,#status,#modal,#v3ChatHost,#hintBar){display:none!important}</style>'''
admin = D / 'admin/index.html'
admin_html = admin.read_text()
for filename in ('editor.js', 'editor.css', 'journal-layout.js'):
    path = 'admin/' + filename
    admin_html = admin_html.replace('/' + path, asset(path))
members = D/'admin/members.js'
members.write_text(members.read_text().replace('./dashboard.js', './dashboard.js?v='+hashlib.sha256((D/'admin/dashboard.js').read_bytes()).hexdigest()[:12]))
for filename in ('members.js','quiz-editor.js','image-input.js'):
    path = 'admin/' + filename
    admin_html = admin_html.replace('/'+path, '/'+path+'?v='+hashlib.sha256((D/path).read_bytes()).hexdigest()[:12])
admin_preview = admin_html.replace('<meta charset="UTF-8">', '<meta charset="UTF-8"><meta name="admin-preview" content="1"><link rel="cms-config-url" type="text/yaml" href="/api/study-account/admin-preview/config.yml">')
admin_preview = admin_preview.replace('pratinjau lokal', 'situs uji').replace('server lokal ini', 'situs uji ini').replace('secara lokal', 'ke situs uji')
(D / 'admin/preview-editor.html').write_text(admin_preview, encoding='utf-8')
admin_live = admin_preview.replace('ke situs uji','ke situs utama').replace('situs uji','situs utama')
(D / 'admin/site-editor.html').write_text(admin_live, encoding='utf-8')
admin.write_text((P / 'templates/admin-paused.html').read_text(encoding='utf-8'), encoding='utf-8')
e=lambda x:html.escape(str(x),quote=True)
preview=os.getenv('PREVIEW_CONTENT')=='1'
noindex=preview or (bool(os.getenv('CF_PAGES_BRANCH')) and os.getenv('CF_PAGES_BRANCH')!='main')
analytics_token = os.getenv('CF_WEB_ANALYTICS_TOKEN', '')
if analytics_token and not re.fullmatch(r'[0-9a-fA-F]{32}', analytics_token):
    raise ValueError('CF_WEB_ANALYTICS_TOKEN must be a Cloudflare Web Analytics site token')
analytics = (
    f'<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon="{e(json.dumps({"token": analytics_token}))}"></script>'
    if analytics_token and not noindex else ''
)
def load(folder):
    items=[json.loads(p.read_text()) for p in sorted((P/'content'/folder).glob('*.json'))]
    items=[normalize(x,folder) for x in items]
    for x in items:
        for key in ['cover','thumbnail']:
            if x.get(key) and not (P/'public'/x[key].lstrip('/')).is_file():raise ValueError('Missing image: '+x[key])
        for img in x.get('previews') or []:
            if not (P/'public'/img['image'].lstrip('/')).is_file():raise ValueError('Missing preview image')
    if folder=='journal':items.sort(key=lambda x:(x['iso_date'],x['id']),reverse=True)
    else:items.sort(key=lambda x:(not x.get('featured',False),x['title']))
    assert len({x['id'] for x in items})==len(items),'Duplicate slug'
    return [x for x in items if x['status']=='published' or (preview and x['status']=='draft')]
articles=load('journal');products=load('products'); paths=[]
workroom_source = workroom_source.replace('/* BUILD_JOURNAL_SLUGS */ []', json.dumps([a['id'] for a in articles]))
pdfjs = P / 'node_modules/pdfjs-dist'
pdfjs_dist = D / 'admin/pdfjs'
pdfjs_dist.mkdir()
for name in ('pdf.min.mjs', 'pdf.worker.min.mjs'):
    shutil.copyfile(pdfjs / 'build' / name, pdfjs_dist / name.replace('.min', ''))
shutil.copyfile(pdfjs / 'LICENSE', pdfjs_dist / 'LICENSE')
for name in ('cmaps', 'standard_fonts', 'wasm', 'iccs'):
    shutil.copytree(pdfjs / name, pdfjs_dist / name)
def art(n,label): return f'<div class="art tone-{int(n)%3}" aria-hidden="true"><span>{e(label)}</span><i></i></div>'
def card(x,kind,heading=3,eager=False):
    url=f'/{kind}/{x["id"]}/'
    meta=x['category']+(' · '+x['iso_date']+' · '+str(x['minutes'])+' menit baca' if kind=='journal' else ' · Digital')
    return f'<a class="card" data-category="{e(x["category"])}" data-search="{e(x["title"]+" "+x["short"])}" href="{url}">{media(x,art(x["art"],"a thought to keep" if kind=="journal" else x["title"]), eager, decorative=True)}<div class="meta">{e(meta)}</div><h{heading}>{e(x["title"])}</h{heading}><p>{e(x["short"])}</p><span class="text-link">'+('Baca tulisan @@arrow-right@@' if kind=='journal' else label(x))+'</span></a>'
def grid(items,kind,heading=3,first_cover_eager=False):return '<div class="grid">'+''.join(card(x,kind,heading,first_cover_eager and index == 0) for index,x in enumerate(items))+'</div>' if items else '<p class="notice">'+('Tulisan sedang dipersiapkan.' if kind=='journal' else 'Karya digital sedang dipersiapkan. Nantikan pembaruannya di sini.')+'</p>'
def head(eyebrow,title,desc,extra_class=""):
    classes = "page-hero" + (" " + extra_class if extra_class else "")
    return f'<section class="{classes}"><div class="eyebrow">{eyebrow}</div><h1>{title}</h1><p class="intro">{desc}</p></section>'
section_covers = {
    'home': ('Home', 'Belajar, mencatat, berbagi', '#202e29', '#c4dbbd'),
    'study': ('Ruang Belajar', 'Materi kuliah dan latihan soal', '#142f30', '#a8ddd4'),
    'shop': ('Shop', 'Karya dan produk digital', '#38271f', '#ebcaab'),
    'journal': ('Journal', 'Catatan dan tulisan reflektif', '#302538', '#dfc9ea'),
    'about': ('Tentang Faisal', 'Pendidikan, pengalaman, dan proyek', '#222d40', '#c0d3f4'),
}


def write_quiz(path, title, desc, body, cover=None):
    """Render an exam page with a title-specific share image unless one is supplied."""
    if cover is None:
        slug = path.rstrip('/').rsplit('/', 1)[-1]
        cover = asset(f'social-quiz-{slug}.jpg', social_card(
            title, 'Latihan soal & simulasi CBT', '#132b25', '#d5ecd6',
        ))
    write(path, title, desc, body, 'study', item={'cover': cover, 'schema_type': 'Quiz'})


def write(path,title,desc,body,section='home',item=None, *, template_only=False, standalone=False):
    # Shop is archived. Keep its source data available to the CMS.
    if section == 'shop':
        return
    item=item or {}
    brand = 'abanggfaisal'
    title=item.get('seo_title') or title
    desc=item.get('seo_description') or desc
    extra=''
    image = item.get('cover') or item.get('thumbnail')
    if section == 'journal':
        image = None  # cover mentah tidak berukuran 1200×630; pakai kartu sosial yang dibuat build
    if not image:
        _, subtitle, background, accent = section_covers.get(section, section_covers['home'])
        page_id = hashlib.sha256(path.encode()).hexdigest()[:12]
        card = home_social_card(P / 'public') if path == '/' else social_card(title, subtitle, background, accent)
        image = asset(f'social-page-{page_id}.jpg', card, generated=True)
    extra = f'<meta property="og:image" content="https://abanggfaisal.my.id{e(image)}">'
    if path == '/':
        extra += '<meta property="og:image:alt" content="Halo, saya Faisal. Mahasiswa kedokteran yang tertarik pada anatomi, pendidikan kedokteran, dan desain digital.">'
    if section == 'journal' and 'iso_date' in item:
        extra+='<meta property="article:published_time" content="'+e(item['iso_date'])+'">'
    extra+='<meta name="twitter:card" content="summary_large_image">'
    canonical='https://abanggfaisal.my.id'+path
    kind = item.get('schema_type') or ('Article' if 'iso_date' in item else
                                       'Product' if section == 'shop' and 'id' in item else 'WebPage')
    extra += structured_data(kind, canonical, title, desc, 'https://abanggfaisal.my.id' + image, item)
    nav=''.join(f'<a href="{url}"'+(' aria-current="page"' if section==key else '')+f'>{name}</a>' for key,url,name in [('home','/','Home'),('journal','/journal/','Journal'),('study','/ruang-belajar/','Ruang Belajar'),('about','/about/','About')])
    reading_mode = ' data-journal-reading="manuscript"' if section == 'journal' and item else ''
    page=f'''<!doctype html><html lang="id"{reading_mode}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{e(title)} — {brand}.</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{canonical}"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{canonical}"><meta property="og:type" content="{'article' if kind == 'Article' else 'website'}">{extra}<meta name="theme-color" content="#0c1446">{theme_bootstrap}<link rel="icon" href="/favicon.ico?v={favicon_revision}" sizes="16x16 32x32 48x48"><link rel="icon" href="/favicon.svg?v={favicon_revision}" type="image/svg+xml" sizes="any"><link rel="apple-touch-icon" href="/signum/icon-180.png?v={favicon_revision}"><link rel="preload" href="{inter_url}" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="{style_url}"><link rel="stylesheet" href="{celestial_url}"><script src="{script_url}" defer></script>{'<meta name="robots" content="noindex,nofollow">' if noindex or path=='/404.html' else ''}</head><body><a class="skip" href="#main">Lewati ke konten</a><header><div class="container header-inner"><a class="brand" href="/"><img src="/favicon.svg?v={favicon_revision}" alt="" width="32" height="32">{brand}<span>.</span></a><button id="menu" aria-controls="nav" aria-expanded="false"><span class="site-menu-open visually-hidden">Menu</span><span class="site-menu-close"><span class="visually-hidden">Tutup</span><span aria-hidden="true">×</span></span> {site_icon("menu")}</button><nav id="nav" aria-label="Navigasi utama"><span class="site-nav-capsule" aria-hidden="true"></span><div class="site-nav-links">{nav}</div></nav><button id="theme" aria-label="Mode gelap" aria-pressed="false">{theme_icon}</button></div></header><div class="visually-hidden" id="site-route-status" role="status"></div><main id="main" class="container">{'<p class="notice">PRATINJAU · Termasuk konten draft untuk pemeriksaan.</p>' if preview else ''}{body}</main><footer class="container site-footer">
      <blockquote class="site-footer-quote">“Jangan lupa berdoa, tanpa Tuhan kita bukan siapa-siapa.”</blockquote>
      <div class="site-footer-main">
        <div class="site-footer-brand">
          <a class="brand" href="/">{brand}<span>.</span></a>
          <div class="site-footer-links">
            <a class="site-footer-social" href="https://www.instagram.com/abanggfaisal/">Instagram {site_icon("external-link")}</a>
            <a href="/ruang-belajar/#dukungan">{site_icon("coffee")} Traktir kopi {site_icon("external-link")}</a>
          </div>
        </div>
      {'''<section class="site-visitors" hidden aria-label="Pengunjung unik per browser">
        <h2>Pengunjung website</h2>
        <dl>
          <div><dt>Hari ini (WITA)</dt><dd data-visit-count="daily"></dd></div>
          <div><dt>7 hari terakhir</dt><dd data-visit-count="weekly"></dd></div>
          <div><dt>30 hari terakhir</dt><dd data-visit-count="monthly"></dd></div>
        </dl>
      </section>''' if not noindex and path != '/404.html' else ''}
      </div>
      <div class="site-footer-bottom">
        <small>© 2026 {brand}.{' · <a href="https://youtu.be/QetA-rUvmz4" target="_blank" rel="noopener">Musik latar · Gentle Groove ↗</a>' if path == '/' else ''}</small>
        <button id="back-to-top" type="button">{site_icon("arrow-up")} Ke atas</button>
      </div>
    </footer><div class="celestial-grid" aria-hidden="true"></div>{analytics}</body></html>'''
    page = re.sub(r'@@(arrow-left|arrow-right|external-link|chevron-left|chevron-right|stethoscope|database|calendar-day|target|checklist|file-text|coffee|message-circle|timer)@@',
                  lambda match: site_icon(match[1]), page)
    for src in re.findall(r'<img[^>]+src="([^"]+)"',body):
        if not (D/html.unescape(src).lstrip('/')).is_file():raise ValueError('Missing rendered image: '+src)
    if standalone:
        robots = '<meta name="robots" content="noindex,nofollow">' if noindex else ''
        page = body.replace('<!-- SITE_META -->', (
            f'<title>{e(title)} — {brand}.</title><meta name="description" content="{e(desc)}">'
            f'<link rel="canonical" href="{canonical}"><meta property="og:url" content="{canonical}">'
            f'<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}">'
            f'<link rel="icon" href="/favicon.svg?v={favicon_revision}">{extra}{robots}'
        ))
    if template_only: return page
    out=D/('404.html' if path=='/404.html' else path.strip('/')+'/index.html' if path!='/' else 'index.html');out.parent.mkdir(parents=True,exist_ok=True);out.write_text(page)
    if path != '/404.html' and not noindex: paths.append(path)
def ringkaspaham_logo(*, linked=True):
    wordmark = """
      <svg viewBox="23 32 642 104" width="213" height="35" aria-hidden="true" focusable="false">
        <defs>
          <filter id="ringkaspaham-wordmark" color-interpolation-filters="sRGB">
            <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .24 .78 .08 0 -.10" result="logo-mask"/>
            <feFlood flood-color="currentColor"/>
            <feComposite in2="logo-mask" operator="in"/>
          </filter>
        </defs>
        <image href="/uploads/ringkaspaham-logo.webp" width="688" height="164" filter="url(#ringkaspaham-wordmark)"/>
      </svg>
    """
    if not linked:
        return f'<span class="ringkaspaham-logo" aria-hidden="true">{wordmark}</span>'
    return (f'<a class="ringkaspaham-logo" href="https://ringkaspaham.id/"'
            f' aria-label="RingkasPaham, situs resmi">{wordmark}</a>')

def voucher_actions(product, *, show_official_link=True):
    code = e(product['coupon_code'])
    official_link = ('<a class="text-link" href="https://ringkaspaham.id/">Lihat situs resmi @@external-link@@</a>'
                     if show_official_link and product['id'] == 'ringkaspaham' else '')
    return (
        f'<div class="voucher-actions" data-voucher>'
        f'<div class="voucher-code"><code tabindex="-1">{code}</code>'
        '<button type="button" class="voucher-copy" data-copy-voucher hidden>Salin kode</button></div>'
        '<p data-voucher-status role="status"></p>'
        f'<a class="btn" href="{e(product["checkout"])}" rel="sponsored noopener noreferrer">'
        'Buka dengan voucher @@external-link@@</a>'
        f'{official_link}</div>'
    )

shop_order = ('ringkaspaham', 'chatgpt-plus-1-bulan')
shop_items = sorted((p for p in products if p['id'] in shop_order), key=lambda p: shop_order.index(p['id']))

def shop_price(product):
    previous = product.get('previous_price')
    if available(product) and type(previous) is int and previous > product['price']:
        old_price = 'Rp' + format(previous, ',').replace(',', '.')
        return f'<del class="shop-previous-price" aria-label="Harga sebelumnya {old_price}">{old_price}</del> <strong>{e(label(product))}</strong>'
    return e(label(product))

def shop_listing(product):
    is_voucher = bool(product.get('coupon_code'))
    is_available = available(product)
    details = f'/shop/{e(product["id"])}/'
    action = 'Lihat voucher' if is_voucher and is_available else 'Lihat detail'
    link_class = 'btn' if is_available else 'text-link'
    status_class = 'shop-card-status is-available' if is_available else 'shop-card-status'
    telegram = is_available and product['checkout'].startswith('https://t.me/')
    href = e(product['checkout']) if telegram else details
    if telegram:
        action = 'Pesan via Telegram'
    logo = ''
    if product['id'] == 'ringkaspaham':
        logo = ringkaspaham_logo()
    elif product['id'] == 'chatgpt-plus-1-bulan':
        logo = (
            '<span class="shop-chatgpt-brand"><svg viewBox="0 0 24 24" width="24" height="24" '
            'fill="currentColor" fill-rule="evenodd" aria-hidden="true" focusable="false">'
            '<path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z"/></svg>ChatGPT</span>'
        )
    price = 'Kode voucher gratis' if is_voucher and is_available and product['price'] == 0 else shop_price(product)
    return (
        f'<li class="shop-catalog-card"><div class="shop-card-meta">'
        f'<span>{e(product["category"])}</span><span class="{status_class}">{price}</span></div>'
        f'<h3>{e(product["title"])}</h3><p>{e(product["short"])}</p>{logo}'
        f'<a class="{link_class} shop-card-action" href="{href}">{action} @@arrow-right@@</a></li>'
    )

shop_description = 'Langganan aplikasi dan voucher digital.'
shop_catalog = '<ul class="shop-catalog" aria-label="Produk Shop">' + ''.join(map(shop_listing, shop_items)) + '</ul>'
write('/shop/', 'Shop', shop_description, f"""
  <div class="public-editorial public-shop">
    <section class="editorial-forest celestial-hero">
      <div class="editorial-inner editorial-title-pair">
        <h1>Shop</h1><p class="intro">{e(shop_description)}</p>
      </div>
    </section>
    <section class="editorial-inner editorial-band" aria-labelledby="shop-catalog-title">
      <div class="editorial-section-head"><h2 id="shop-catalog-title">Produk digital</h2>
        <p>{len(shop_items)} produk</p>
      </div>
      {shop_catalog}
    </section>
  </div>
""", 'shop')

journal_description = 'Refleksi, opini, dan catatan personal. Satu tulisan, satu cara baru melihat pengalaman.'
journal_categories = sorted({item['category'] for item in articles})

def journal_index_card(item, featured=False):
    href = f'/journal/{item["id"]}/'
    cover = media(item, art(item['art'], 'a thought to keep'), featured, decorative=True)
    year, month, day = item['iso_date'].split('-')
    months = 'Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des'.split()
    date = f'{int(day)} {months[int(month) - 1]} {year}'
    meta = f'{item["category"]} · {date}'
    content = (f'<p class="journal-index-meta">{e(meta)}'
               f'<span class="journal-index-duration"> · {e(str(item["minutes"]))} menit baca</span></p>'
               f'<h{2 if featured else 3}>{e(item["title"])}</h{2 if featured else 3}>'
               f'<p class="journal-index-summary">{e(item["short"])}</p>')
    if featured:
        return (f'<a class="journal-feature" href="{href}"><div class="journal-index-cover">{cover}</div>'
                '<div class="journal-feature-copy"><p class="journal-feature-label">Artikel pilihan</p>'
                f'{content}<span class="journal-index-action">Baca tulisan @@arrow-right@@</span></div></a>')
    search = e(item['title'] + ' ' + item['short'])
    return (f'<a class="card journal-index-row" data-category="{e(item["category"])}" data-search="{search}" href="{href}">'
            f'<div class="journal-index-cover">{cover}</div><div>{content}</div>'
            '<span class="journal-index-action" aria-hidden="true">@@arrow-right@@</span></a>')

write('/', 'Ruang untuk berpikir, menulis, dan berkarya', 'Saya Faisal, mahasiswa kedokteran yang tertarik pada anatomi, pendidikan kedokteran, dan desain digital. Temukan tulisan, bahan belajar, dan proyek saya.', f"""
  <div class="public-editorial public-home">
  <link rel="stylesheet" href="/design-tokens.css">
  <link rel="stylesheet" href="/about-archive.css">
  <section class="faisal-intro" lang="en" aria-labelledby="home-title">
    <div class="faisal-byline">
      {tag('/uploads/about-faisal.jpeg', '', css='profile-avatar', sizes='56px')}
      <div><h1 id="home-title">Muhammad Faisal</h1>
        <span>Medical Student · Banjarmasin, Indonesia</span></div>
    </div>
    <p>I'm a medical student at <a href="https://pskps.ulm.ac.id/"><img class="profile-link-icon" src="/ulm.png" width="18" height="18" alt="">&#8288;Universitas Lambung Mangkurat</a> and a member of <a href="https://tbmcalamusscriptorius.blogspot.com/"><img class="profile-link-icon" src="/tbm-cs.png" width="18" height="18" alt="">&#8288;TBM Calamus Scriptorius XXVIII</a>. I help people learn medicine with AI.</p>
    <p>I founded <a href="https://abanggfaisal.my.id/ruang-belajar"><img class="profile-link-icon" src="/favicon.svg" width="18" height="18" alt="">&#8288;Ruang Belajar</a>, a learning platform designed to make medical education and academic information more accessible. I'm passionate about technology, design, and AI, and I enjoy bringing them together to build meaningful digital experiences, mostly on my own website.</p>
    <p>You can find me on <a href="https://www.instagram.com/abanggfaisal"><img class="profile-link-icon" src="/instagram.png" width="18" height="18" alt="">&#8288;Instagram</a> and <a href="https://www.threads.com/@faysaru.jp"><img class="profile-link-icon" src="/threads.png" width="18" height="18" alt="">&#8288;Threads</a>.</p>
    <a class="link-action" href="/about/" lang="id">Perjalanan saya @@arrow-right@@</a>
  </section>
  {render_archive(P, e, tag)}
    <section class="editorial-inner editorial-band featured-projects" id="karya" aria-labelledby="projects-title">
      <div class="editorial-section-head">
        <h2 id="projects-title" lang="en">Featured Projects</h2>
      </div>
      <div class="project-pair">
        <article>
          <h3><a href="/ruang-belajar/"><svg class="destination-icon" aria-hidden="true"><use href="{celestial_icons}#book"/></svg>Ruang Belajar @@arrow-right@@</a></h3>
          <p>Jadwal kuliah, modul, dan referensi klinis yang saya susun agar lebih mudah ditemukan dan digunakan.</p>
          <a class="link-action" href="/ruang-belajar/#jadwal-kuliah">Jadwal kuliah hari ini @@arrow-right@@</a>
        </article>
        <article>
          <h3><a href="/journal/"><svg class="destination-icon" aria-hidden="true"><use href="{celestial_icons}#feather"/></svg>Journal @@arrow-right@@</a></h3>
          <p>Tulisan reflektif tentang kehidupan sehari-hari, pengalaman belajar, dan hal yang sedang saya pikirkan.</p>
          <a class="link-action" href="/journal/#arsip">Jelajahi arsip tulisan @@arrow-right@@</a>
        </article>
      </div>
    </section>
    <section class="editorial-inner editorial-band" aria-labelledby="home-journal-title">
      <div class="editorial-section-head"><h2 id="home-journal-title" lang="en">Latest Journal</h2>
        <a class="link-action" href="/journal/">Semua tulisan @@arrow-right@@</a>
      </div>
      <div class="editorial-journal-list">{''.join(map(journal_index_card, articles[:3]))}</div>
    </section>
  </div>
""")


journal_filters = ''.join(
    f'<label><input type="radio" name="journal-category" value="{e(category)}"'
    f'{" checked" if not category else ""}><span>{e(category or "Semua")}</span></label>'
    for category in ['', *journal_categories]
)
ringkaspaham = next((p for p in products if p['id'] == 'ringkaspaham'
                     and available(p) and p.get('coupon_code')), None)
journal_voucher = ''
if ringkaspaham:
    journal_voucher = f"""
    <aside class="journal-voucher journal-index-inner" aria-labelledby="journal-voucher-title">
      <div class="journal-voucher-copy">
        {ringkaspaham_logo(linked=False)}
        <h2 id="journal-voucher-title">Suka baca, tapi waktu terbatas?</h2>
        <p>Jelajahi 1.500+ ringkasan buku di RingkasPaham, termasuk judul populer dari berbagai genre.</p>
      </div>
      <div class="journal-voucher-offer">
        <p><strong>{e(ringkaspaham['short'])}</strong></p>
        {voucher_actions(ringkaspaham, show_official_link=False)}
      </div>
    </aside>
    """

write('/journal/', 'Journal', journal_description, f"""
    <section class="journal-index-hero">
      <div class="celestial-hero">
        <div class="journal-index-heading journal-index-inner"><h1>Journal</h1><div>
          <p>{e(journal_description)}</p>
          <a href="#arsip">Lihat arsip <span aria-hidden="true">↓</span></a>
        </div></div>
      </div>
      <div class="journal-index-inner">{journal_index_card(articles[0], featured=True) if articles else ''}</div>
    </section>
    {journal_voucher}
    <section class="journal-index-archive journal-index-inner" id="arsip" aria-labelledby="journal-archive-title">
      <div class="journal-archive-heading">
        <h2 id="journal-archive-title">Arsip tulisan</h2>
        <p id="count" role="status">{len(articles)} tulisan</p>
      </div>
      <div class="journal-index-toolbar">
        <fieldset id="journal-categories"><legend class="visually-hidden">Kategori tulisan</legend>{journal_filters}</fieldset>
        <label class="journal-index-search">
          <span class="visually-hidden">Cari tulisan</span>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
          <input id="search" type="search" placeholder="Cari tulisan">
        </label>
      </div>
      <div id="results">{''.join(map(journal_index_card, articles))}</div>
      <div id="empty"{' hidden' if articles else ''}>
        <h3>Tulisan tidak ditemukan</h3>
        <p>Coba kata kunci atau kategori lain.</p>
      </div>
    </section>
""", 'journal')


def manuscript_initial(prose):
    # Style the original letter instead of splitting a word into separate DOM nodes.
    initial = re.search(r'<p>([A-Za-z])', prose)
    first_paragraph = prose.find('<p')
    if initial is None or initial.start() != first_paragraph:
        return prose
    image_url = asset(f'manuscript-alphabet/{initial[1].upper()}.webp')
    return (prose[:first_paragraph] + f'<p class="manuscript-art-initial" data-initial-art="{e(image_url)}">'
            + prose[first_paragraph + len('<p>'):])


for a in articles:
    outline = []
    prose = manuscript_initial(render_article(a, outline=outline, allow_spotify=True))
    cover = media(a, '', True)
    contents = ''
    if outline:
        links = ''.join(f'<li><a href="#{anchor}">{e(title)}</a></li>' for anchor, title in outline)
        contents = f'<nav class="journal-contents" aria-labelledby="journal-contents-title"><h2 id="journal-contents-title">Daftar isi</h2><ol>{links}</ol></nav>'
    related = sorted(
        (item for item in articles if item['id'] != a['id']),
        key=lambda item: item['category'] != a['category'],
    )[:3]
    spotify = ''
    if track := a.get('spotify_track'):
        spotify = f'''<details class="journal-spotify" data-journal-spotify>
          <summary>Musik pengiring · Spotify</summary>
          <div data-spotify-player></div>
          <template><iframe src="https://open.spotify.com/embed/track/{track}" title="Pemutar Spotify"
            width="100%" height="152" allow="encrypted-media; fullscreen; picture-in-picture"></iframe></template>
          <a href="https://open.spotify.com/track/{track}" target="_blank" rel="noopener noreferrer">Buka di Spotify</a>
        </details>'''
    body = f'''<article class="journal-reading journal-reader">
      <div class="journal-reader-hero">
      <div class="journal-reading-tools">
        <a class="link-action journal-back" href="/journal/">@@arrow-left@@ Kembali ke Journal</a>
        <div class="journal-mode-group" role="group" aria-label="Mode baca" hidden>
          <button type="button" data-journal-mode="standard" aria-pressed="false">Mode Biasa</button>
          <button type="button" data-journal-mode="manuscript" aria-pressed="true">Mode Naskah</button>
        </div>
      </div>
      <header class="journal-intro{' journal-intro-with-cover' if cover else ''}">
        <div class="journal-intro-copy">
          <p class="journal-category">{e(a['category'])}</p>
          <h1>{e(a['title'])}</h1>
          <p class="journal-byline">Faisal <span aria-hidden="true">·</span> <time datetime="{e(a['iso_date'])}">{e(a['date'])}</time> <span aria-hidden="true">·</span> {a['minutes']} menit baca</p>
          <p class="journal-summary">{e(a['short'])}</p>
        </div>
        {cover}
      </header>
      </div>
      <div class="journal-reader-body">
      <div class="journal-engagement" data-journal-engagement="{e(a['id'])}" hidden>
        <div class="journal-engagement-row" role="group" aria-label="Interaksi artikel">
          <button type="button" data-reaction="liked" aria-label="Suka" aria-describedby="journal-likes-count" aria-pressed="false" disabled>{site_icon('journal-heart')} <span id="journal-likes-count" data-count="likes">—</span></button>
          <button type="button" data-reaction="upvoted" aria-label="Upvote" aria-describedby="journal-upvotes-count" aria-pressed="false" disabled>{site_icon('journal-up')} <span id="journal-upvotes-count" data-count="upvotes">—</span></button>
          <button type="button" data-journal-story="{journal_story_url}" data-article-slug="{e(a['id'])}">{site_icon('journal-share')} Bagikan ke Story</button>
          <span class="journal-views" title="Jumlah pembaca berdasarkan browser">{site_icon('journal-eye')} <span data-count="views">—</span><span class="visually-hidden"> pembaca</span></span>
        </div>
        <p class="journal-story-status" role="status"></p>
        <p class="journal-engagement-status" role="status"></p>
        <button type="button" data-engagement-retry hidden>Coba lagi</button>
      </div>
      {spotify}
      {contents}
      <div id="isi-artikel" class="prose journal-prose" tabindex="-1">{prose}</div>
      <div class="journal-end"><a class="link-action" href="/journal/">Jelajahi tulisan lainnya @@arrow-right@@</a></div>
      </div>
    </article>
    '''
    if related:
        body += ('<section class="section journal-reader-related"><h2>Lanjutkan membaca</h2>'
                 + ''.join(journal_index_card(item) for item in related) + '</section>')
    write('/journal/'+a['id']+'/',a['title'],a['short'],body,'journal',a)
for p in products:
    checkout = p.get('checkout', '')
    purchasable = available(p)
    action = 'Pesan via Telegram' if checkout.startswith('https://t.me/') else 'Beli melalui penyedia checkout'
    cta = (f'<a class="btn" href="{e(checkout)}" rel="noopener noreferrer">{action} @@external-link@@</a>'
           if purchasable else '')
    if purchasable and p.get('coupon_code'):
        body = (
            f'<article class="voucher-detail"><a class="link-action" href="/shop/">@@arrow-left@@ Kembali ke Shop</a>'
            f'<h1>{e(p["title"])}</h1>{ringkaspaham_logo() if p['id'] == 'ringkaspaham' else ""}<p class="intro">{e(p["description"])}</p>'
            f'{voucher_actions(p)}'
            '<p>Kalau diskon belum muncul, masukkan kode di kolom kupon saat checkout.</p>'
            f'<p>{e(p["license"])}</p><small>{e(p["fulfillment_note"])}</small></article>'
        )
        write('/shop/'+p['id']+'/',p['title'],p['short'],body,'shop',p)
        continue
    status = '' if purchasable else f'<p class="notice">{e(label(p))}. Produk ini belum bisa dibeli.</p>'
    provider_link=('<p><a href="'+e(p['catalog_url'])+'" rel="noopener noreferrer">Lihat informasi produk di Mayar @@external-link@@</a></p>') if p.get('catalog_url') else ''
    fulfillment = p.get('fulfillment_note') or ('Pembayaran dan pengiriman file ditangani penyedia checkout. '
                  'Periksa ketentuan produk di halaman checkout.' if purchasable else '')
    fulfillment_html = f'<p class="meta">{e(fulfillment)}</p>' if fulfillment else ''
    price_html = f'<p>{shop_price(p)}</p>' if purchasable else ''
    info = (f'<div class="product-info"><a class="link-action" href="/shop/">@@arrow-left@@ Kembali ke Shop</a>'
            f'<section class="page-hero"><div class="eyebrow">{e(p["category"])}</div>'
            f'<h1>{e(p["title"])}</h1>{status}<p class="intro">{e(p["description"])}</p></section>'
            f'{price_html}<p>Format: {e(p["format"])}</p><p>{e(p["license"])}</p>'
            f'{cta}{provider_link}{fulfillment_html}</div>')
    body = f'<section class="product-layout">{info}{media(p,art(p["art"],p["title"]),True)}</section>'
    previews=p.get('previews') or []
    if previews:body+='<section class="section"><h2>Lebih dekat dengan produk.</h2><div class="grid">'+''.join('<figure>'+tag(x['image'],x['alt'])+'<figcaption>'+e(x.get('caption',''))+'</figcaption></figure>' for x in previews)+'</div></section>'
    write('/shop/'+p['id']+'/',p['title'],p['short'],body,'shop',p)
profile = json.loads((P / 'content/profile.json').read_text())
contact = profile.get('contact_url') or ''
contact_email = profile.get('contact_email') or ''
if contact and not https_url(contact):
    raise ValueError('Kontak harus URL HTTPS lengkap')
if contact_email and not re.fullmatch(
    r'[A-Za-z0-9][A-Za-z0-9._+-]*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,63}',
    contact_email,
):
    raise ValueError('Email kontak harus berupa alamat email yang valid')
education = profile['education']
experience = ''.join(
    f'<li><article><p class="about-kicker">{e(item["role"])}</p>'
    f'<h3>{e(item["organization"])}</h3><p>{e(item["description"])}</p></article></li>'
    for item in profile.get('experience', [])
)
contact_section = ''
if contact_email or (contact and profile.get('contact_approved') is True):
    contact_action = (f'<a class="btn" href="mailto:{e(contact_email)}">{e(contact_email)} @@arrow-right@@</a>'
                      if contact_email else
                      f'<a class="btn" href="{e(contact)}" rel="noopener noreferrer">Hubungi saya @@external-link@@</a>')
    contact_section = f'''<section class="editorial-inner editorial-band about-section about-contact" id="kontak" aria-labelledby="about-contact-title">
      <h2 id="about-contact-title">Mari terhubung.</h2>
      <div><p>Untuk kolaborasi, pertanyaan tentang karya, atau sekadar menyapa.</p>{contact_action}</div>
    </section>'''
about = f'''<div class="about-portfolio public-editorial public-about">
  <link rel="stylesheet" href="/design-tokens.css">
  <link rel="stylesheet" href="/about-archive.css">
  <section class="editorial-inner journey-intro" aria-labelledby="about-title">
    <div>
      <p class="about-kicker">Muhammad Faisal</p>
      <h1 id="about-title">Dari Banua ke kedokteran</h1>
      <p>{e(profile["intro"])}</p>
      <a class="link-action" href="/journal/life-after-graduation-missing-something/">Baca cerita setelah lulus @@arrow-right@@</a>
    </div>
    <figure>{tag('/uploads/banua-sunset.webp', 'Bulan sabit di atas awan saat senja di SMAN Banua', sizes='(max-width: 700px) 90vw, 460px')}</figure>
  </section>
  <section class="editorial-inner signum" id="makna-ikon" lang="en" aria-labelledby="signum-heading">
    <figure class="signum-mark">
      <img src="/signum/main.svg" alt="Celestial Blue brandmark with a pen nib, the letter A, an orbit, and a star" width="256" height="256">
      <figcaption>Learn · Create · Share</figcaption>
    </figure>
    <div>
      <h2 id="signum-heading">Behind the Symbol<span>More than a mark.</span></h2>
      <ul class="signum-elements" role="list">
      <li><svg viewBox="80 142 98 91" aria-hidden="true"><path d="M87 185Q84 182 88 178L120 151Q129 143 137 151L170 180Q146 200 140 222Q137 228 132 226V187A10 10 0 1 0 125 187V226Q119 227 116 220 103 195 87 185Z"/></svg><div><h3>The Pen</h3><p>Knowledge, writing, and the act of sharing.</p></div></li>
      <li><svg viewBox="53 42 146 150" aria-hidden="true"><path d="M58 188 122 52Q128 42 136 52L193 166 181 174 129 127Z"/></svg><div><h3>The Initial A</h3><p>A subtle expression of the abanggfaisal identity.</p></div></li>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8C2 12 0 17 4 19c4 2 14-2 18-7 4-5-1-8-8-6 6-1 8 1 6 4-3 4-11 8-15 7-3-1-1-5 3-9Z"/></svg><div><h3>The Orbit</h3><p>A continuous journey of learning, creating, and growing.</p></div></li>
      <li><svg viewBox="168 49 51 51" aria-hidden="true"><path d="M193 52Q196 67 199 69 204 72 214 74 201 77 198 80 195 84 193 96 191 84 188 80 185 77 172 74 185 71 188 68 191 65 193 52Z"/></svg><div><h3>The Star</h3><p>Direction, hope, and a light worth sharing.</p></div></li>
      </ul>
    </div>
  </section>
  <section class="editorial-inner editorial-band about-section about-education" id="pendidikan" aria-labelledby="about-education-title">
    <div><p class="about-kicker">01 / PENDIDIKAN</p><h2 id="about-education-title">Tempat saya belajar.</h2></div>
    <article><h3>{e(education['program'])}</h3><p>{e(education['campus'])}</p>
    <p class="about-education-detail">{e(education['detail'])}</p></article>
  </section>
  <section class="editorial-inner editorial-band about-section" id="pengalaman" aria-labelledby="about-experience-title">
    <div><p class="about-kicker">02 / PENGALAMAN</p><h2 id="about-experience-title">Organisasi & kegiatan.</h2></div>
    <ul class="about-experience">{experience}</ul>
  </section>
  {contact_section}
</div>'''
write('/about/', 'Tentang Faisal', 'Perjalanan Muhammad Faisal dari SMAN Banua ke pendidikan dokter di Universitas Lambung Mangkurat dan kegiatan organisasi di kampus.', about, 'about')
build_study(P, D, write, head, e, render_article, preview, icon=site_icon)
quiz_banks = {
    'bank': 'metpen-questions.json',
    'ksi_bank': 'ksi-farmakologi-questions.json',
    'ksi_mata_bank': 'ksi-mata-questions.json',
    'ksi_bedah_bank': 'ksi-bedah-questions.json',
    'ksi_pa_bank': 'ksi-praktikum-pa-questions.json',
    'ksi_uprak_pa_bank': 'ksi-uprak-pa-questions.json',
    'ksi_pretest_pa_bank': 'ksi-pretest-pa-questions.json',
    'ksi_parasitologi_bank': 'ksi-parasitologi-questions.json',
    'ksi_parasitologi_teori_bank': 'ksi-parasitologi-teori-questions.json',
    'ksi_kulit_kelamin_bank': 'ksi-kulit-kelamin-questions.json',
    'ksi_ub_2021_bank': 'ksi-ub-2021-questions.json',
    'ksi_ub_2022_bank': 'ksi-ub-2022-questions.json',
    'ksi_ub_2023_bank': 'ksi-ub-2023-questions.json',
    'knp_ub_2024_bank': 'knp-ub-2024-questions.json',
    'knp_ub_2022_bank': 'knp-ub-2022-questions.json',
    'knp_ub_2021_bank': 'knp-ub-2021-questions.json',
    'knp_pretest_bank': 'knp-pretest-skill-questions.json',
}
quiz_fields = {}
for bank_field, filename in quiz_banks.items():
    data = (P / 'public' / filename).read_bytes()
    quiz_fields[bank_field + '_url'] = asset(filename, data)
    bank = json.loads(data)
    quiz_fields[bank_field + '_count'] = len(bank['questions']) + len(bank.get('recall', []))
metpen_page = (P / 'templates/metpen-quiz.html').read_text(encoding='utf-8').format(
    **quiz_fields, script_url=asset('metpen-quiz.js'),
)
quiz_paths = [quiz_fields[field + '_url'] for field in quiz_banks]
quiz_packages = re.findall(r'<option value="([^"]+)" data-block=', metpen_page)
quiz_worker = (P / 'admin-changes.js').read_text(encoding='utf-8') + '\n'
quiz_worker += (P / 'admin-packages.js').read_text(encoding='utf-8') + '\n'
quiz_worker += (P / 'admin-collections.js').read_text(encoding='utf-8')
quiz_worker = quiz_worker.replace('/* BUILD_MEDIA */ []', json.dumps([
    image.name for image in (P/'public/uploads').iterdir()
    if image.suffix.lower() in {'.jpg','.jpeg','.png','.webp','.gif','.avif'}]))
quiz_worker = quiz_worker.replace('/* BUILD_VERSIONS */ {}', json.dumps(collection_versions))
quiz_worker = quiz_worker.replace('/* BUILD_COLLECTIONS */ {}', json.dumps(sources(P)))
recipe_imports = {
    row['id']: row for source in (P / 'content/study-prescriptions').glob('*.json')
    for row in [json.loads(source.read_text(encoding='utf-8'))]
    if row.get('status') == 'published' and row.get('added_on')
}
recipe_worker = (P / 'admin-preview-content.js').read_text(encoding='utf-8')
recipe_worker = recipe_worker.replace('/* BUILD_RECIPE_SKDI */ {}', json.dumps(RECIPE_SKDI))
recipe_worker = recipe_worker.replace('/* BUILD_IMPORTED_RECIPES */ {}', json.dumps(recipe_imports))
quiz_worker += '\n' + recipe_worker + '\n'
quiz_worker += (P / 'study_account_worker.js').read_text(encoding='utf-8')
quiz_worker = quiz_worker.replace('/* BUILD_RECIPE_BLOCKS */ {}', json.dumps({
    entry['id']: entry['title'] for source in (P / 'content/study-blocks').glob('*.json')
    for entry in [json.loads(source.read_text(encoding='utf-8'))]
}))
quiz_worker = quiz_worker.replace('/* BUILD_QUIZ_BANK_PATHS */ []', json.dumps(quiz_paths))
quiz_worker = quiz_worker.replace('/* BUILD_QUIZ_PACKAGE_KEYS */ []', json.dumps(quiz_packages))
quiz_dispatch = """if ((url.pathname === '/admin/' || url.pathname === '/admin/preview-editor.html' || url.pathname === '/admin/preview-editor' || url.pathname === '/admin/site-editor' || url.pathname === '/admin/site-editor.html') && request.method === 'GET') {
      return handleAdminPreviewLanding(request, env, url);
    }
    const contentEnv = adminContentEnv(env, url);
    if (url.pathname === '/ruang-belajar/' && request.method === 'GET') {
      let page;
      if (contentEnv) {
        try { page = await serveStudyRecipeSearch(request, contentEnv); }
        catch { /* Use the static study page when recipe search is unavailable. */ }
      }
      page ??= await env.ASSETS.fetch(request);
      const headers = new Headers(page.headers);
      headers.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
      const reportPolicy=headers.get('Content-Security-Policy-Report-Only');
      if(reportPolicy)headers.set('Content-Security-Policy-Report-Only',
        reportPolicy.replace(/img-src [^;]+/, value=>value+' https://*.googleusercontent.com'));
      return new Response(page.body, { status: page.status, headers });
    }
    if (contentEnv && ['GET','HEAD'].includes(request.method)) {
      try {
        if (url.pathname.startsWith(previewRecipePath)) return await servePreviewRecipe(request, contentEnv, url);
        if (url.pathname.startsWith(previewImagePath)) return await publishedPreviewImage(contentEnv, url.pathname.slice(previewImagePath.length));
      } catch { return quizResponse({error:'preview_content_unavailable'},503); }
    }
    if (quizBankPaths.has(url.pathname) || url.pathname === quizAccountPath || url.pathname.startsWith(quizAccountPath + '/')) {
      try { return await handleQuizAccount(request, env, url); }
      catch { return quizResponse({ error: 'unavailable' }, 503); }
    }"""
worker_source = workroom_source.replace('/* BUILD_QUIZ_ACCOUNT_WORKER */', quiz_worker)
worker_source = worker_source.replace('/* BUILD_QUIZ_ACCOUNT_DISPATCH */', quiz_dispatch)
feedback_gate = write(
    '/ruang-belajar/belajar-osce/feedback/', 'Feedback OSCE Skill Lab 4',
    'Feedback Skill Lab 4 untuk Angkatan 2023, hari 1 dan 2.',
    """
    <div class="public-editorial study-osce osce-feedback">
      <section class="celestial-hero">
        <div class="editorial-inner">
          <a class="link-action" href="/ruang-belajar/belajar-osce/?semester=5">@@arrow-left@@ Belajar OSCE</a>
          <h1>Feedback OSCE Skill Lab 4</h1>
          <p>Angkatan 2023 · Hari 1 dan 2</p>
        </div>
      </section>
      <div class="editorial-inner">
        <form class="osce-feedback-form" method="post" aria-label="Akses feedback">
          <label for="phrase">Kalimat sandi</label>
          <input type="password" name="phrase" id="phrase" required aria-describedby="feedback-help feedback-error">
          <p id="feedback-help">Hubungi admin untuk mendapatkan kalimat sandi.</p>
          <p id="feedback-error" role="alert"><!-- FEEDBACK_ERROR --></p>
          <button class="btn" type="submit">Buka feedback @@arrow-right@@</button>
        </form>
      </div>
    </div>
    """,
    'study', template_only=True,
)
worker_source = worker_source.replace('/* BUILD_OSCE_FEEDBACK_GATE */ ""', json.dumps(feedback_gate))
# Keep the Pages advanced-mode Worker self-contained.
worker_source = worker_source.replace("'../cbt-store.mjs'", "'./cbt-store.mjs'")
worker_source = worker_source.replace("'../gemini-live.mjs'", "'./gemini-live.mjs'")
scenarios = json.loads((P / 'osce-live.json').read_text(encoding='utf-8'))
# Use identical instructions for the token constraint and the browser setup.
for scenario in scenarios:
    scenario['systemPrompt'] += f"""

ATURAN PEMBUKAAN DAN PENGGALIAN:
- Saat menerima MULAI SESI, ucapkan hanya salam yang diberikan, lalu tunggu dokter. Jangan menyebut identitas, keluhan, atau petunjuk kasus. Jangan mengulang salam saat sesi berlanjut.
- Jika dokter hanya membalas salam atau memperkenalkan diri, cukup jawab "Iya, Dok." Tunggu pertanyaannya. Jangan mengambil peran dokter.
- Saat diminta identitas, berikan hanya data yang ditanya. Bedakan pasien dari pendamping. Jangan mengarang data atau menambahkan keluhan.
- Untuk pertanyaan umum tentang alasan datang atau keluhan utama, jawab hanya "{scenario['briefComplaint']}" lalu tunggu.
- Ungkap lokasi persis, sisi tubuh, waktu, penjalaran, pencetus, gejala lain, dan kekhawatiran hanya jika dokter menanyakan masing-masing. Jangan membacakan resume."""
live_settings = {s['id']: {k: s[k] for k in ('systemPrompt', 'defaultVoice', 'exams')} for s in scenarios}
worker_source = worker_source.replace('/* BUILD_OSCE_LIVE */ {}', json.dumps(live_settings))
rx_css = asset('generator-resep.css', (P / 'generator-resep.css').read_bytes(), generated=True)
rx_js = asset('generator-resep.js', (P / 'generator-resep.js').read_bytes(), generated=True)
rx_page = (P / 'templates/generator-resep.html').read_text(encoding='utf-8')
rx_page = rx_page.replace('@@RX_CSS@@', rx_css).replace('@@RX_JS@@', rx_js)
write('/ruang-belajar/privasi/', 'Kebijakan Privasi Ruang Belajar',
      'Cara Ruang Belajar menggunakan data akun, agenda, dan akses Google Calendar.',
      (P/'templates/study-privacy.html').read_text(encoding='utf8'), 'study')
write('/ruang-belajar/generator-resep/', 'Generator Resep',
      'Latihan menyusun dan mencetak resep untuk OSCE dengan katalog obat e-Fornas.', rx_page, 'study', standalone=True)
live_catalogue = []
live_list_fields = ('id', 'block', 'blockCode', 'patientName', 'neutralLabel', 'demographics',
                    'skdi', 'isAllo', 'scenarioNo', 'source', 'sourceLabel', 'moduleReference')
for scenario in scenarios:
    if scenario['id'] == 'kms-07':
        live_catalogue.append(scenario)
        continue
    url = asset('osce-case-' + scenario['id'] + '.json',
                json.dumps(scenario, ensure_ascii=False, separators=(',', ':')).encode(), generated=True)
    live_catalogue.append({**{k: scenario[k] for k in live_list_fields if k in scenario}, 'detailsUrl': url})
live_js = (P / 'osce-live.js').read_text(encoding='utf-8').replace(
    '/* SCENARIOS */ []', json.dumps(live_catalogue, ensure_ascii=False))
live_url = asset('osce-live.js', live_js.encode(), generated=True)
live_body = (P / 'templates/osce-live.html').read_text(encoding='utf-8').replace('@@LIVE_JS@@', live_url).replace('@@coffee@@', site_icon('coffee'))
write('/ruang-belajar/osce-live/', 'OSCE Live', 'Latihan anamnesis interaktif dengan 53 skenario KMS, KSI, dan KNP, pemeriksaan, dan checklist.', live_body, 'study', standalone=True)
sim_js = asset('simulasi-station-osce.js', (P / 'simulasi-station-osce.js').read_bytes(), generated=True)
sim_page = (P / 'templates/simulasi-station-osce.html').read_text(encoding='utf-8').replace('@@SIM_JS@@', sim_js)
write('/ruang-belajar/simulasi-station-osce/', 'Simulasi Station OSCE',
      'Simulasi rotasi 6 station OSCE (2 KSI, 2 KMS, 2 KNP) dengan timer dan bel asli, 58 skenario Skill Lab 4, lembar A4 landscape siap cetak, dan checklist penguji NBL 70%.',
      sim_page, 'study', standalone=True)
workroom_worker.write_bytes(subprocess.check_output(
    [str(editor_bundler), '--bundle', '--format=esm', '--sourcefile=_worker.js', '--loader=js', '--loader:.html=text'],
    input=worker_source.encode(), cwd=P,
))
quiz_routes_path = D / '_routes.json'
quiz_routes = json.loads(quiz_routes_path.read_text(encoding='utf-8'))
quiz_routes['include'].extend(['/admin/', '/admin/preview-editor.html', '/admin/preview-editor', '/admin/site-editor', '/admin/site-editor.html', '/api/study-account', '/api/study-account/*', '/ruang-belajar/', '/ruang-belajar/resep/*', '/quiz-images/admin-preview/*', *quiz_paths])
quiz_routes_path.write_text(json.dumps(quiz_routes, indent=2) + '\n', encoding='utf-8')
write_quiz('/ruang-belajar/latihan-soal/',
      'Latihan Soal & CBT', 'Latihan soal dan simulasi CBT lintas mata kuliah: Metodologi Penelitian II, paket per departemen KSI, arsip ujian UB 2021–2023, serta UB 2021, 2022, 2024 dan pretest Skill Lab Neuropsikiatri.', metpen_page,
      cover=asset('metpen-social.jpg'))

write('/404.html','Halaman tidak ditemukan','Halaman tidak tersedia.',head('404','A little off the page.','Halaman yang Anda cari tidak tersedia.')+'<a class="btn" href="/">Kembali ke Home</a>')
if not noindex and '/ruang-belajar/materi/' not in paths:
    paths.append('/ruang-belajar/materi/')
(D/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>https://abanggfaisal.my.id'+x+'</loc></url>' for x in paths)+'</urlset>')
(D/'robots.txt').write_text('User-agent: *\n'+('Disallow: /' if noindex else 'Allow: /\nSitemap: https://abanggfaisal.my.id/sitemap.xml')+'\n')
inline_theme = theme_bootstrap.removeprefix('<script>').removesuffix('</script>')
theme_hash = base64.b64encode(hashlib.sha256(inline_theme.encode()).digest()).decode()
headers_path = D/'_headers'
headers_text = headers_path.read_text()
# Cloudflare Pages tidak menggabungkan blok path yang sama: sisipkan ke blok yang sudah ada.
csp = (f"  Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self' 'sha256-{theme_hash}' https://static.cloudflareinsights.com/beacon.min.js https://challenges.cloudflare.com; frame-src 'self' https://challenges.cloudflare.com https://open.spotify.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://formspree.io https://cloudflareinsights.com; form-action 'self' https://formspree.io; base-uri 'self'; frame-ancestors 'none'\n")
for marker, addition in (('/*\n', csp), ('/admin/*\n', '  ! Content-Security-Policy-Report-Only\n')):
    assert headers_text.count('\n' + marker) + headers_text.startswith(marker) == 1, f'blok {marker.strip()} harus tunggal di public/_headers'
    headers_text = headers_text.replace(marker, marker + addition, 1) if headers_text.startswith(marker) else headers_text.replace('\n' + marker, '\n' + marker + addition, 1)
for url in sorted(versioned_assets):
    headers_text += f'\n{url}\n  Cache-Control: public, max-age=31536000, immutable\n'
for module in ('osce-kms', 'osce-knp', 'osce-ksi'):
    headers_text += f"\n/modul/{module}.html\n  ! Content-Security-Policy-Report-Only\n  Content-Security-Policy: frame-ancestors 'self'\n"
headers_path.write_text(headers_text)
print(f'Built {len(paths)} pages; preview={preview}')
