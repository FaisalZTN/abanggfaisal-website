"""Render the public About archive. Entries are edited in content/about-archive.json."""
import json
import re

CATEGORIES = ('Organisasi', 'Kepanitiaan', 'Pendidikan', 'Proyek', 'Pencapaian', 'Pribadi')


def render_archive(root, e, image_tag):
    archive = json.loads((root / 'content/about-archive.json').read_text(encoding='utf-8'))
    entries = archive['entries']
    layout = archive.get('layout') or {}
    frames = []
    seen = set()
    for entry in entries:
        key = entry['id']
        category = entry['category']
        image = entry.get('image')
        url = entry.get('link')
        if not re.fullmatch(r'[a-z0-9-]+', key) or key in seen or category not in CATEGORIES:
            raise ValueError(f'Entri arsip tidak valid: {key}')
        seen.add(key)
        if image and (not re.fullmatch(r'(?:/uploads/[a-zA-Z0-9_.-]+|/favicon\.svg)', image)
                      or not (root / 'public' / image[1:]).is_file()
                      or not entry.get('alt', '').strip()):
            raise ValueError(f'Gambar atau teks alternatif arsip tidak valid: {key}')
        if url and not re.fullmatch(r'(?:/(?:[a-z0-9-]+/)*(?:#[a-z0-9-]+)?|#[a-z0-9-]+)', url):
            raise ValueError(f'Tautan arsip tidak valid: {key}')

        art = image_tag(image, entry['alt'], css='archive-image',
                        sizes='(max-width: 640px) 85vw, (max-width: 960px) 43vw, 265px') if image else (
            f'<span class="archive-document" aria-hidden="true"><span>Catatan arsip</span><strong>{e(entry["title"])}</strong></span>')
        date = f'<span class="archive-date">{e(entry["date"].removesuffix(" · tanggal publikasi"))}</span>' if entry.get('date') else ''
        link = f'<a class="link-action" href="{e(url)}">Buka sumber</a>' if url else ''
        story = (entry.get('story') or '').strip()
        role = (entry.get('role') or '').strip()
        details = f'<p><strong>Peran:</strong> {e(role)}</p>' if role else ''
        if story:
            details += f'<p>{e(story)}</p>'
        if not image and not details:
            raise ValueError(f'Foto atau cerita diperlukan: {key}')
        offset = layout.get(key, [])
        position = ''
        if isinstance(offset, list) and len(offset) == 2 and all(type(n) is int and -12 <= n <= 12 for n in offset):
            position = f' style="--frame-x:{offset[0]}%;--frame-y:{offset[1]}%"'
        frames.append(f'''<li class="archive-frame" data-category="{e(category)}"{position}>
          <a class="archive-open" href="#arsip-{e(key)}" data-image="{e(image or '')}"
             aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Home Enter">
            <span class="archive-pin" aria-hidden="true"></span>
            {art}
            <span class="archive-caption"><small>{e(category)}</small>
              <strong>{e(entry["title"])}</strong>{date}</span>
          </a>
          <div class="archive-story" id="arsip-{e(key)}">{details}{link}</div>
        </li>''')
    socials = (
        ('GitHub', 'FaisalZTN', 'https://github.com/FaisalZTN', '<path fill="currentColor" d="M12 2a10 10 0 0 0-3 19.5v-2c-2.5.5-3-1-3-1-.5-1-1-1-1-1-1-.6 0-.6 0-.6 1 0 1.5 1 1.5 1 .9 1.4 2.4 1 2.7.7.1-.7.4-1.2.7-1.5-3-.3-5.5-1.4-5.5-5.5 0-1.1.4-2.2 1.2-3-.2-.5-.5-1.8.1-3.2 0 0 1-.3 3.5 1a12 12 0 0 1 5.6 0c2.5-1.3 3.5-1 3.5-1 .6 1.4.3 2.7.1 3.2.8.8 1.2 1.9 1.2 3 0 4.1-2.5 5.2-5.5 5.5.6.5.9 1.2.9 2.2v2.2A10 10 0 0 0 12 2"/>'),
        ('Instagram', 'abanggfaisal', 'https://www.instagram.com/abanggfaisal/', '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/>'),
        ('Threads', 'faysaru.jp', 'https://www.threads.com/@faysaru.jp', '<path d="M20 8C19 4 16 2 12 2 6 2 4 6 4 12s3 10 8 10c9 0 11-11 1-11-6 0-6 6-2 6 5 0 6-10 1-10-2 0-3 1-3.5 2"/>'),
    )
    stickers = ''.join(f'''<button type="button" hidden class="archive-sticker archive-social"
        data-social="{url}" aria-label="{network} {handle}, klik dua kali atau tekan Enter untuk membuka profil">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8">{icon}</svg>
        <span>{handle}</span></button>''' for network, handle, url, icon in socials)
    return f'''<section class="editorial-inner about-archive" id="arsip" data-about-archive aria-labelledby="archive-title">
      <div class="archive-heading">
        <div><h2 id="archive-title" lang="en">A Life in Frames</h2>
          <p>Potongan perjalanan belajar, kegiatan, dan karya yang saya simpan di sini.</p></div>
        <div class="archive-tools"><small>Geser foto untuk menata tampilanmu</small> <button type="button" class="btn secondary" data-archive-reset hidden>Reset posisi</button></div>
      </div>
      <p class="archive-thread-note">
        <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M10 4h13v4H10zM10 21h13v4H10zM12 8v13m9-13v13M11 12l11-3m-11 7 11-3m-11 7 11-3M12 18C1 18 2 30 11 29s13-4 18 0"/>
        </svg>
        <code><strong>Benang merah</strong> menghubungkan bingkai sebagai pengingat bahwa setiap bagian hidup saling berkaitan.</code>
      </p>
      <div class="archive-board-wrap">
        <button class="archive-sticker" type="button" hidden aria-label="Stiker abanggfaisal, geser dengan tombol panah atau tekan untuk mengatur ulang">
          <svg viewBox="0 0 48 58" aria-hidden="true">
            <path d="M6 4 43 34 26 35 32 50 22 54 16 38 5 47Z" fill="black" stroke="white" stroke-width="4" stroke-linejoin="round"/>
          </svg>
          <span>abanggfaisal</span>
        </button>
        {stickers}
        <svg class="archive-thread" aria-hidden="true" focusable="false"><path/></svg>
        <ul class="archive-board" role="list">{"".join(frames)}</ul>
      </div>
      <dialog class="archive-dialog" aria-labelledby="archive-dialog-title">
        <div class="archive-dialog-bar">
          <button type="button" data-archive-close autofocus>Tutup <kbd>Esc</kbd></button>
        </div>
        <div class="archive-dialog-body">
          <div class="archive-print">
            <figure class="archive-dialog-photo" hidden><img alt=""></figure>
            <div class="archive-dialog-story"></div>
            <div class="archive-print-caption"><h3 id="archive-dialog-title"></h3><span data-archive-date></span></div>
          </div>
          <button type="button" data-archive-flip aria-label="Flip ke cerita">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
              <path d="M8 1v14" stroke-dasharray="2 2"/><path d="M2 5v6l3-3zM14 5v6l-3-3z" stroke-linejoin="round"/>
            </svg>Flip</button>
        </div>
      </dialog>
    </section>'''
