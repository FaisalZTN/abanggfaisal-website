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

async function makeStory(article) {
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

  const background = context.createLinearGradient(0, 0, 1080, 1920);
  background.addColorStop(0, '#304336');
  background.addColorStop(1, '#18261f');
  context.fillStyle = background;
  context.fillRect(0, 0, 1080, 1920);
  context.textBaseline = 'top';

  context.fillStyle = '#f0f0df';
  context.font = '750 43px Inter, system-ui, sans-serif';
  context.fillText('abanggfaisal.', 84, 225);
  context.fillStyle = '#c0d7a7';
  context.font = '600 32px Inter, system-ui, sans-serif';
  context.textAlign = 'right';
  context.fillText('Journal', 996, 233);
  context.textAlign = 'left';

  context.save();
  context.beginPath();
  context.roundRect(84, 322, 912, 540, 30);
  context.clip();
  context.fillStyle = '#e4e6da';
  context.fillRect(84, 322, 912, 540);
  if (cover?.naturalWidth && cover.naturalHeight) {
    const scale = Math.min(912 / cover.naturalWidth, 540 / cover.naturalHeight);
    const width = cover.naturalWidth * scale;
    const height = cover.naturalHeight * scale;
    context.drawImage(cover, 84 + (912 - width) / 2, 322 + (540 - height) / 2, width, height);
  } else {
    context.strokeStyle = '#586459';
    context.lineWidth = 4;
    for (const radius of [120, 180, 240, 300]) {
      context.beginPath();
      context.arc(540, 775, radius, Math.PI, 2 * Math.PI);
      context.stroke();
    }
    context.beginPath();
    context.fillStyle = '#b07c46';
    context.arc(720, 490, 49, 0, 2 * Math.PI);
    context.fill();
  }
  context.restore();

  context.fillStyle = '#c0d7a7';
  context.font = '600 34px Inter, system-ui, sans-serif';
  context.fillText(dateLabel, 84, 915);
  context.fillStyle = '#f0f0df';
  context.font = '750 75px Inter, system-ui, sans-serif';
  const summaryTop = writeLines(context, title, 84, 978, 912, 87, 4) + 22;
  context.fillStyle = '#e4e6da';
  context.font = '400 43px Inter, system-ui, sans-serif';
  const lines = Math.floor((1640 - summaryTop) / 60);
  writeLines(context, summary, 84, summaryTop, 912, 60, lines);
  context.fillStyle = '#b6c3b6';
  context.fillRect(84, 1660, 912, 2);
  context.font = '500 34px Inter, system-ui, sans-serif';
  context.fillText('abanggfaisal.my.id', 84, 1692);

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png');
  });
}

export async function openJournalStory(trigger) {
  const article = trigger.closest('article');
  const articleUrl = document.querySelector('link[rel=canonical]').href;
  const filename = trigger.dataset.articleSlug + '-story.png';
  const image = await makeStory(article);
  const file = new File([image], filename, { type: 'image/png' });
  const payload = { files: [file] };
  const url = URL.createObjectURL(image);
  const dialog = document.createElement('dialog');
  dialog.className = 'journal-story-dialog';
  dialog.setAttribute('aria-labelledby', 'journal-story-title');
  dialog.innerHTML = `
    <div class="journal-story-heading">
      <h2 id="journal-story-title">Instagram Story</h2>
      <form method="dialog"><button type="submit" aria-label="Tutup">×</button></form>
    </div>
    <img width="1080" height="1920" alt="Pratinjau kartu Story artikel">
    <p>Salin link artikel. Di editor Instagram Story, pilih stiker <strong>Link</strong> lalu tempel tautannya.</p>
    <div class="journal-story-actions">
      <button type="button" class="btn" data-story-share hidden>Bagikan gambar</button>
      <a class="btn journal-story-trigger" download>Unduh PNG</a>
      <button type="button" class="btn journal-story-trigger" data-story-copy>Salin link artikel</button>
    </div>
    <input type="url" class="journal-story-url" aria-label="Link artikel" readonly hidden>
    <p role="status"></p>`;
  dialog.querySelector('img').src = url;
  const download = dialog.querySelector('a');
  download.href = url;
  download.download = filename;
  const status = dialog.querySelector('[role="status"]');
  const linkField = dialog.querySelector('input');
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
  const share = dialog.querySelector('[data-story-share]');
  if (navigator.share && navigator.canShare?.(payload)) {
    share.hidden = false;
    share.addEventListener('click', async () => {
      try {
        await navigator.share(payload);
      } catch (error) {
        if (error.name !== 'AbortError') status.textContent =
          'Gambar belum bisa dibagikan. Kamu bisa mengunduh PNG.';
      }
    });
  }
  dialog.addEventListener('close', () => {
    dialog.remove();
    URL.revokeObjectURL(url);
    trigger.focus();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
