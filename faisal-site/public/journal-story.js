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
  black: { paper: '#000000', ink: '#ffffff', muted: '#bdbdbd', line: '#484848', cover: '#222222' },
  white: { paper: '#ffffff', ink: '#121212', muted: '#565656', line: '#d4d4d4', cover: '#ededed' },
};

function drawBlur(context, palette, cover) {
  const glow = context.createRadialGradient(780, 680, 80, 690, 790, 970);
  glow.addColorStop(0, palette.cover);
  glow.addColorStop(1, palette.paper);
  context.fillStyle = glow;
  context.fillRect(0, 0, 1080, 1920);
  if (!cover?.naturalWidth) return;
  context.save();
  const scale = Math.max(1300 / cover.naturalWidth, 1350 / cover.naturalHeight);
  const width = cover.naturalWidth * scale;
  const height = cover.naturalHeight * scale;
  context.filter = 'grayscale(1) blur(105px)';
  const fade = context.createLinearGradient(0, 720, 0, 1500);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(1, palette.paper);
  context.globalAlpha = 0.16;
  context.drawImage(cover, (1080 - width) / 2, 530 - height / 2, width, height);
  context.restore();
  context.fillStyle = fade;
  context.fillRect(0, 720, 1080, 1200);
}

function drawBirds(context, color) {
  const flock = [
    [860, 1745, 0.84, -0.26], [959, 1698, 0.52, 0.29],
    [737, 1822, 1.04, -0.38], [954, 1813, 0.67, -0.62],
  ];
  for (const [x, y, scale, rotation] of flock) {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.scale(scale, scale);
    context.strokeStyle = color;
    context.lineWidth = 3.4;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.globalAlpha = 0.66;
    context.beginPath();
    context.moveTo(-45, 14);
    context.bezierCurveTo(-14, 4, -58, -21, -70, -53);
    context.bezierCurveTo(-45, -34, -14, -31, 2, -5);
    context.bezierCurveTo(23, -15, 37, -13, 42, 0);
    context.lineTo(54, 5);
    context.lineTo(42, 10);
    context.bezierCurveTo(27, 29, 3, 34, -19, 25);
    context.lineTo(-56, 28);
    context.lineTo(-45, 14);
    context.moveTo(-48, -31);
    context.bezierCurveTo(-33, -20, -19, -14, -12, 1);
    context.moveTo(-26, 12);
    context.quadraticCurveTo(-4, 22, 12, 19);
    context.stroke();
    context.beginPath();
    context.arc(32, 0, 2.2, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
    context.restore();
  }
}

async function makeStory(article, theme, backdrop) {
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
  if (backdrop === 'blur') drawBlur(context, palette, cover);
  if (backdrop === 'birds') drawBirds(context, palette.muted);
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
  context.roundRect(84, 322, 912, 540, 30);
  context.clip();
  context.fillStyle = palette.cover;
  context.fillRect(84, 322, 912, 540);
  if (cover?.naturalWidth && cover.naturalHeight) {
    const scale = Math.min(912 / cover.naturalWidth, 540 / cover.naturalHeight);
    const width = cover.naturalWidth * scale;
    const height = cover.naturalHeight * scale;
    context.drawImage(cover, 84 + (912 - width) / 2, 322 + (540 - height) / 2, width, height);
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
  const lines = Math.floor((1640 - summaryTop) / 60);
  writeLines(context, summary, 84, summaryTop, 912, 60, lines);
  context.fillStyle = palette.line;
  context.fillRect(84, 1660, 912, 2);
  context.font = '500 34px Inter, system-ui, sans-serif';
  context.fillStyle = palette.muted;
  context.fillText('abanggfaisal.my.id', 84, 1692);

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
    <img width="1080" height="1920" alt="Pratinjau kartu Story artikel">
    <p>Tambahkan stiker <strong>Link</strong> di Instagram agar pembaca bisa membuka artikel.</p>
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
  const linkField = dialog.querySelector('input');
  const theme = dialog.querySelector('[name="story-theme"]');
  const backdrop = dialog.querySelector('[name="story-backdrop"]');
  const share = dialog.querySelector('[data-story-share]');
  theme.value = defaultTheme;

  async function updateStory() {
    const request = ++revision;
    payload = undefined;
    share.disabled = true;
    download.removeAttribute('href');
    download.setAttribute('aria-disabled', 'true');
    const image = await makeStory(article, theme.value, backdrop.value);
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
  for (const control of [theme, backdrop]) {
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
