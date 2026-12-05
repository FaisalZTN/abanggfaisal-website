function writeLines(context, text, x, y, width, lineHeight, limit) {
  const lines = [];
  let line = '';
  const fits = value => context.measureText(value).width <= width;
  for (const word of text.trim().split(/\s+/u)) {
    const combined = line ? line + ' ' + word : word;
    if (fits(combined)) {
      line = combined;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const character of word) {
      if (line && !fits(line + character)) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }
  if (line) lines.push(line);
  if (lines.length > limit) {
    lines.length = limit;
    const last = Array.from(lines[limit - 1]);
    while (!fits(last.join('') + '…')) last.pop();
    lines[limit - 1] = last.join('').trimEnd() + '…';
  }
  lines.forEach((value, index) => context.fillText(value, x, y + index * lineHeight));
  return y + lines.length * lineHeight;
}

const storyPalettes = {
  black: { paper: '#000000', ink: '#ffffff', muted: '#bdbdbd', cover: '#222222' },
  white: { paper: '#ffffff', ink: '#121212', muted: '#565656', cover: '#ededed' },
};

const coverFrame = { x: 84, y: 322, width: 912, height: 540 };

function drawBlur(context, cover, artwork, palette) {
  if (!artwork) return;
  const strip = document.createElement('canvas');
  strip.width = coverFrame.width;
  strip.height = 192;
  const effect = strip.getContext('2d');
  const sampleHeight = Math.max(1, Math.round(cover.naturalHeight * 0.3));
  const offset = artwork.x - coverFrame.x;

  effect.fillStyle = palette.cover;
  effect.fillRect(offset, 0, artwork.width, strip.height);
  effect.globalAlpha = .72;
  effect.filter = 'saturate(.6) blur(26px)';
  effect.drawImage(cover, 0, cover.naturalHeight - sampleHeight, cover.naturalWidth, sampleHeight,
    offset, -40, artwork.width, strip.height + 40);
  effect.filter = 'none';
  effect.globalAlpha = 1;
  effect.globalCompositeOperation = 'destination-in';
  const fade = effect.createLinearGradient(0, 0, 0, strip.height);
  fade.addColorStop(0, 'rgba(0, 0, 0, .32)');
  fade.addColorStop(.38, 'rgba(0, 0, 0, .14)');
  fade.addColorStop(1, 'transparent');
  effect.fillStyle = fade;
  effect.fillRect(0, 0, strip.width, strip.height);

  context.drawImage(strip, coverFrame.x, artwork.y + artwork.height);
}

function drawBirds(context) {
  const birds = [
    {
      body: 'M-57 19 Q-33 10 -15 11 C-31 -6 -52 -26 -61 -57 Q-33 -45 -12 -23 L2 -5 Q11 -35 35 -52 Q28 -30 35 -12 Q48 -16 55 -6 L68 0 L55 5 Q45 26 22 29 Q-5 33 -24 24 Q-43 32 -63 29 Z',
      details: 'M-52 -44 Q-36 -23 -18 -12 M-42 -37 Q-31 -20 -16 -9 M4 -5 Q18 -17 27 -36 M-32 20 L-54 25 M-11 19 Q9 28 22 22 M31 14 L38 10 M46 -4 h1',
    },
    {
      body: 'M-67 9 Q-41 5 -19 3 Q-46 -19 -55 -44 Q-24 -33 -4 -11 Q5 -20 24 -49 Q22 -26 15 -8 Q31 -17 47 -9 Q55 -6 55 1 L66 7 L51 12 Q31 37 2 25 Q-11 21 -22 15 Q-46 20 -64 17 Z',
      details: 'M-44 -34 Q-29 -17 -14 -8 M-33 -27 L-11 -10 M11 -10 Q22 -24 22 -35 M-30 12 L-55 14 M-5 18 Q10 26 23 20 M34 15 L41 10 M45 0 h1',
    },
    {
      body: 'M-57 15 Q-35 4 -11 6 Q-15 -15 -38 -47 Q-10 -38 10 -5 Q27 -17 41 -6 L53 1 L44 8 Q35 20 20 22 Q40 36 46 55 Q17 47 4 28 Q-14 25 -25 19 L-60 24 Z',
      details: 'M-29 -37 Q-15 -21 -9 -8 M-22 -36 L-3 -10 M12 26 Q24 41 36 45 M21 27 L39 49 M-37 15 L-52 19 M1 15 Q16 21 26 15 M34 -1 h1',
    },
  ];
  const flock = [
    [695, 1763, .73, -.28, 1, '#f6e9cf'],
    [822, 1710, .87, -.36, 0, '#ebbb9e'],
    [958, 1694, .47, -.54, 2, '#f6e9cf'],
    [916, 1801, 1.0, -.19, 2, '#ebbb9e'],
  ];
  for (const [x, y, scale, rotation, pose, feather] of flock) {
    const bird = birds[pose];
    const body = new Path2D(bird.body);
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.scale(scale, scale);
    context.fillStyle = feather;
    context.strokeStyle = '#292132';
    context.lineWidth = 4;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.fill(body);
    context.stroke(body);
    context.lineWidth = 2.5;
    context.stroke(new Path2D(bird.details));
    context.restore();
  }
}

async function makeStory(article, theme, backdrop, stickerGuide) {
  const palette = storyPalettes[theme];
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const context = canvas.getContext('2d');
  const title = article.querySelector('h1').textContent;
  const date = new Date(article.querySelector('time').dateTime + 'T00:00:00Z');
  const dateLabel = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(date);
  const summary = article.querySelector('.journal-summary').textContent;
  const cover = article.querySelector('.journal-intro > .cover');

  await Promise.all([
    document.fonts.load('700 72px Inter').catch(() => {}),
    cover?.decode().catch(() => {}),
  ]);

  context.fillStyle = palette.paper;
  context.fillRect(0, 0, 1080, 1920);
  const frame = coverFrame;
  let artwork;
  if (cover?.naturalWidth && cover.naturalHeight) {
    const scale = Math.min(frame.width / cover.naturalWidth, frame.height / cover.naturalHeight);
    const width = cover.naturalWidth * scale;
    const height = cover.naturalHeight * scale;
    artwork = { x: frame.x + (frame.width - width) / 2, y: frame.y + (frame.height - height) / 2, width, height };
  }
  if (backdrop === 'blur') drawBlur(context, cover, artwork, palette);
  if (backdrop === 'birds') drawBirds(context);
  context.textBaseline = 'top';

  context.fillStyle = palette.ink;
  context.font = '750 43px Inter, system-ui, sans-serif';
  context.fillText('abanggfaisal.', 84, 225);
  context.fillStyle = palette.muted;
  context.font = '600 32px Inter, system-ui, sans-serif';
  context.textAlign = 'right';
  context.fillText('Journal', 996, 233);
  context.textAlign = 'left';

  context.save();
  context.beginPath();
  const crop = artwork || frame;
  context.roundRect(crop.x, crop.y, crop.width, crop.height, 30);
  context.clip();
  context.fillStyle = palette.cover;
  context.fillRect(frame.x, frame.y, frame.width, frame.height);
  if (artwork) {
    context.drawImage(cover, artwork.x, artwork.y, artwork.width, artwork.height);
  } else {
    context.strokeStyle = palette.muted;
    context.lineWidth = 4;
    for (const radius of [120, 180, 240, 300]) {
      context.beginPath();
      context.arc(540, 775, radius, Math.PI, 2 * Math.PI);
      context.stroke();
    }
    context.beginPath();
    context.fillStyle = palette.muted;
    context.arc(720, 490, 49, 0, 2 * Math.PI);
    context.fill();
  }
  context.restore();

  context.fillStyle = palette.muted;
  context.font = '600 34px Inter, system-ui, sans-serif';
  context.fillText(dateLabel, 84, 915);
  context.fillStyle = palette.ink;
  context.font = '750 75px Inter, system-ui, sans-serif';
  const summaryTop = writeLines(context, title, 84, 978, 912, 87, 4) + 22;
  context.fillStyle = palette.muted;
  context.font = '400 43px Inter, system-ui, sans-serif';
  const lines = Math.floor((1500 - summaryTop) / 60);
  const summaryBottom = writeLines(context, summary, 84, summaryTop, 912, 60, lines);

  if (stickerGuide) {
    const stickerTop = Math.max(1370, summaryBottom + 32);
    context.save();
    context.beginPath();
    context.roundRect(280, stickerTop, 520, 108, 54);
    context.fillStyle = palette.paper;
    context.fill();
    context.strokeStyle = palette.muted;
    context.lineWidth = 2;
    context.setLineDash([8, 8]);
    context.stroke();
    context.fillStyle = palette.muted;
    context.font = '500 32px Inter, system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('Stiker Link', 540, stickerTop + 54);
    context.restore();
  }
  context.font = '500 32px Inter, system-ui, sans-serif';
  context.fillStyle = palette.muted;
  context.textAlign = 'center';
  context.fillText('abanggfaisal.my.id', 540, 1692);

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png');
  });
}

export async function openJournalStory(trigger) {
  const article = trigger.closest('article');
  const articleUrl = document.querySelector('link[rel=canonical]').href;
  const defaultTheme = document.documentElement.classList.contains('dark') ? 'black' : 'white';
  let objectUrl;
  let payload;
  let revision = 0;
  const dialog = document.createElement('dialog');
  dialog.className = 'journal-story-dialog';
  dialog.setAttribute('aria-labelledby', 'journal-story-title');
  dialog.innerHTML = `
    <div class="journal-story-heading">
      <h2 id="journal-story-title">Instagram Story</h2>
      <form method="dialog"><button type="submit" aria-label="Tutup">×</button></form>
    </div>
    <div class="journal-story-options">
      <label>Tema<select name="story-theme">
        <option value="black">Hitam</option><option value="white">Putih</option>
      </select></label>
      <label>Latar<select name="story-backdrop">
        <option value="blur">Blur sampul</option><option value="birds">Burung</option><option value="plain">Polos</option>
      </select></label>
    </div>
    <label class="journal-story-guide"><input type="checkbox" name="sticker-guide" checked> Tampilkan panduan stiker Link</label>
    <img width="1080" height="1920" alt="Pratinjau kartu Story artikel">
    <p>Salin tautan artikel. Di editor Story, tambahkan stiker <strong>Link</strong>, tempel tautannya, lalu geser stiker ke ruang di bawah ringkasan.</p>
    <div class="journal-story-actions">
      <button type="button" class="btn" data-story-share hidden>Bagikan gambar</button>
      <a class="btn journal-story-trigger" download>Unduh PNG</a>
      <button type="button" class="btn journal-story-trigger" data-story-copy>Salin link artikel</button>
    </div>
    <input type="url" class="journal-story-url" aria-label="Link artikel" readonly hidden>
    <p role="status"></p>`;
  const preview = dialog.querySelector('img');
  const download = dialog.querySelector('a[download]');
  const status = dialog.querySelector('[role="status"]');
  const linkField = dialog.querySelector('.journal-story-url');
  const theme = dialog.querySelector('[name="story-theme"]');
  const backdrop = dialog.querySelector('[name="story-backdrop"]');
  const share = dialog.querySelector('[data-story-share]');
  const stickerGuide = dialog.querySelector('[name="sticker-guide"]');
  theme.value = defaultTheme;

  async function updateStory() {
    const request = ++revision;
    payload = undefined;
    share.disabled = true;
    download.removeAttribute('href');
    download.setAttribute('aria-disabled', 'true');
    const image = await makeStory(article, theme.value, backdrop.value, stickerGuide.checked);
    if (request !== revision) return;
    const filename = trigger.dataset.articleSlug + '-story-' + theme.value + '-' + backdrop.value + '.png';
    payload = { files: [new File([image], filename, { type: 'image/png' })] };
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(image);
    preview.src = objectUrl;
    download.href = objectUrl;
    download.download = filename;
    download.removeAttribute('aria-disabled');
    share.hidden = !(navigator.share && navigator.canShare?.(payload));
    share.disabled = false;
  }

  await updateStory();
  for (const control of [theme, backdrop, stickerGuide]) {
    control.addEventListener('change', () => {
      const pending = updateStory();
      const request = revision;
      status.textContent = 'Menyiapkan gambar…';
      pending.then(() => {
        if (request === revision) status.textContent = '';
      }).catch(() => {
        if (request === revision) status.textContent = 'Gambar belum bisa dibuat. Coba pilihan lain.';
      });
    });
  }
  linkField.value = articleUrl;
  dialog.querySelector('[data-story-copy]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(articleUrl);
      status.textContent = 'Link artikel disalin.';
    } catch {
      linkField.hidden = false;
      linkField.focus();
      linkField.select();
      status.textContent = 'Salin link dari kolom di atas.';
    }
  });
  share.addEventListener('click', async () => {
    if (!payload) return;
    try {
      await navigator.share(payload);
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent =
        'Gambar belum bisa dibagikan. Kamu bisa mengunduh PNG.';
    }
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    ++revision;
    URL.revokeObjectURL(objectUrl);
    trigger.focus();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
