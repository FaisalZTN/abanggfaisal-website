const previewRecipePath = '/ruang-belajar/resep/';
const previewRecipeSkdi = /* BUILD_RECIPE_SKDI */ {};
const previewImagePath = '/quiz-images/admin-preview/';
const adminImagePath = '/api/study-account/admin-preview/images/';
const previewImageKey = /^[a-f0-9]{64}\.(?:jpg|png|webp)$/;
const previewSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const previewRecipeSystems = {
  mata: 'Mata', tht: 'THT', kulit: 'Kulit', neuropsikiatri: 'Neuropsikiatri', muskuloskeletal: 'Muskuloskeletal',
};
const importedRecipes = /* BUILD_IMPORTED_RECIPES */ {};
const previewRecipeReview = {
  berlaku:'Sudah dicek dengan pedoman yang berlaku',
  'perlu-dicek':'Perlu dicek ulang dengan pedoman terbaru',
  digantikan:'Pedoman sudah berubah, jangan dipakai',
};

function previewText(value) {
  return typeof value === 'string' && Boolean(value.trim());
}

function previewEscape(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
  })[char]);
}

function previewSourceUrl(value) {
  if (typeof value !== 'string' || !value.startsWith('https://') || /[\s\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname && !url.username && !url.password);
  } catch { return false; }
}

function previewRecipeError(recipe, blocks) {
  if (!previewSlug.test(recipe.id ?? '') || !Object.hasOwn(blocks, recipe.block ?? 'ksi') ||
      !Object.hasOwn(previewRecipeSystems, recipe.system) || !Object.hasOwn(previewRecipeReview, recipe.review_status) ||
      (recipe.practice && !previewSlug.test(recipe.practice))) return 'Periksa ID, blok, sistem, status tinjauan, dan paket latihan.';
  if (!previewText(recipe.summary) || !previewText(recipe.definition) || !previewText(recipe.diagnosis)) {
    return 'Isi Ringkasan, Definisi penyakit, dan Manifestasi klinis.';
  }
  const date = recipe.reviewed_on ||
    (recipe.review_status === 'perlu-dicek' ? recipe.added_on : '') || '';
  const parsed = new Date(date);
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) || !Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== date) {
    return 'Isi tanggal peninjauan yang valid.';
  }
  if (!Array.isArray(recipe.sources) || !recipe.sources.length) return 'Tambahkan minimal satu sumber.';
  for (const source of recipe.sources) {
    if (!previewText(source?.label)) return 'Isi label setiap sumber.';
    if (/belum ada|belum diverifikasi|harus diverifikasi|perlu diverifikasi/i.test(source.label)) {
      return 'Pindahkan catatan tentang sumber yang belum jelas ke bagian Catatan dan cantumkan rujukan yang mendukung resep.';
    }
    if (source.url && !previewSourceUrl(source.url)) return 'URL sumber harus menggunakan HTTPS.';
  }
  if (recipe.examples && (!Array.isArray(recipe.examples) || recipe.examples.some(example =>
    !previewText(example?.title) || !Array.isArray(example.lines) || !example.lines.length || !example.lines.every(previewText)
  ))) return 'Isi judul dan teks setiap contoh dari bahan kuliah.';
  if (!Array.isArray(recipe.regimens) || !recipe.regimens.length) return 'Isi minimal satu regimen.';
  for (const regimen of recipe.regimens) {
    if (!previewText(regimen?.title) || !Array.isArray(regimen.drugs) || !regimen.drugs.length) return 'Isi judul dan obat setiap regimen.';
    if (regimen.drugs.some(drug => !previewText(drug?.name) || !previewText(drug?.dose))) return 'Isi nama dan dosis setiap obat.';
    if (regimen.prescriptions && (!Array.isArray(regimen.prescriptions) ||
        regimen.prescriptions.some(row => !previewText(row?.r) || !previewText(row?.s)))) return 'Isi R/ dan S. pada setiap contoh resep.';
  }
  return '';
}

function previewRecipeProse(value) {
  const inline = text => previewEscape(text)
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<!\w)\*([^*\n]+)\*(?!\w)/g, '<em>$1</em>');
  const lines = String(value ?? '').trim().split(/\r?\n/);
  let html = '', list = '', paragraph = [];
  const flushParagraph = () => {
    if (paragraph.length) html += '<p>' + paragraph.map(inline).join('<br>') + '</p>';
    paragraph = [];
  };
  const closeList = () => {
    if (list) html += '</' + list + '>';
    list = '';
  };
  for (const line of lines) {
    const bullet = /^\s*(?:([-*+])|(\d+)\.)\s+(.+)$/.exec(line);
    if (bullet) {
      flushParagraph();
      const tag = bullet[2] ? 'ol' : 'ul';
      if (tag !== list) {
        closeList();
        list = tag;
        html += '<' + tag + (bullet[2] && bullet[2] !== '1' ? ' start="' + bullet[2] + '"' : '') + '>';
      }
      html += '<li>' + inline(bullet[3]) + '</li>';
    } else {
      closeList();
      if (line.trim()) paragraph.push(line);
      else flushParagraph();
    }
  }
  closeList();
  flushParagraph();
  return '<div class="prose">' + html + '</div>';
}

function previewRenderRecipe(recipe) {
  const e = previewEscape;
  const prose = previewRecipeProse;
  const renderDrug = drug => {
    const field = name => drug[name] ? '<span>' + e(drug[name]) + '</span>' : '';
    return '<li><div class="resep-drug-name"><strong>' + e(drug.name) + '</strong>' + field('form') + '</div>' +
      '<div class="resep-dose"><span class="resep-field-label">Dosis dan aturan pakai</span>' +
      field('dose') + field('rule') + '</div>' +
      (drug.duration ? '<div class="resep-duration"><span class="resep-field-label">Durasi</span>' +
        field('duration') + '</div>' : '') +
      (drug.fornas ? '<span class="resep-fornas">Fornas 2023: ' + e(drug.fornas) + '</span>' : '') +
      (drug.note ? '<small>' + e(drug.note) + '</small>' : '') + '</li>';
  };
  const treatments = recipe.regimens.map(regimen =>
    '<article class="resep-regimen"><h3>' + e(regimen.title) + '</h3>' +
    (regimen.note ? '<p class="resep-note">' + e(regimen.note) + '</p>' : '') +
    '<div class="resep-columns" aria-hidden="true"><span>Obat dan sediaan</span>' +
    '<span>Dosis dan aturan pakai</span><span>Durasi</span></div><ul class="resep-drugs">' +
    regimen.drugs.map(renderDrug).join('') + '</ul></article>').join('');
  const examples = recipe.regimens.filter(regimen => regimen.prescriptions?.length).map(regimen =>
    '<article class="resep-rx"><div class="resep-rx-head"><h3>' + e(regimen.title) + '</h3>' +
    '<button type="button" class="btn resep-copy-btn" data-copy-rx hidden>Salin resep</button></div><ol role="list">' +
    regimen.prescriptions.map(row => '<li><code>' + e(row.r) + '</code>\n<code>' + e(row.s) + '</code></li>').join('') +
    '</ol></article>').join('') + (recipe.examples ?? []).map(example =>
    '<article class="resep-rx"><div class="resep-rx-head"><h3>' + e(example.title) + '</h3>' +
    '<button type="button" class="btn resep-copy-btn" data-copy-rx hidden>Salin resep</button></div><ol role="list">' +
    example.lines.map(line => '<li><code>' + e(line) + '</code></li>').join('') + '</ol></article>').join('');
  const legacyGlaucomaPdf = 'https://jdih.kemkes.go.id/common/dokumen/KMK%20No.%20HK.01.07-MENKES-1488-2023%20ttg%20Pedoman%20Nasional%20Pelayanan%20Kedokteran%20Tata%20Laksana%20Glaukoma-signed.pdf';
  const sources = recipe.sources.map(source => {
    // Published records can still reference the old URL after the source file is corrected.
    const url = source.url?.split('#')[0] === legacyGlaucomaPdf
      ? source.url.replace(legacyGlaucomaPdf, 'https://jdih.kemkes.go.id/storage/documents/pdfs/2023kepmenkes1488.pdf')
      : source.url;
    return '<li>' + (previewSourceUrl(url)
      ? '<a href="' + e(url) + '">' + e(source.label) + '</a>' : e(source.label)) + '</li>';
  }).join('');
  const review = previewRecipeReview[recipe.review_status];
  const banner = recipe.review_status === 'berlaku' ? '' :
    '<p class="resep-review-banner" role="note"><strong>Status: ' + e(review) +
    '.</strong> ' + (recipe.added_on && !recipe.reviewed_on
      ? 'Contoh dari bahan kuliah. Verifikasi obat, dosis, dan indikasi sebelum menggunakannya.'
      : 'Cocokkan dosis dengan PNPK atau pedoman profesi sebelum dipakai belajar.') + '</p>';
  const practice = recipe.practice ? '<p><a class="btn" href="/ruang-belajar/latihan-soal/?blok=' +
    e(recipe.block ?? 'ksi') + '&amp;paket=' + e(recipe.practice) + '">Latihan soal terkait</a></p>' :
    '<p class="resep-note">Paket latihan soal untuk topik ini belum tersedia.</p>';
  const date = recipe.reviewed_on || recipe.added_on;
  const dated = date ? '<p>' + (recipe.reviewed_on ? 'Terakhir ditinjau ' : 'Ditambahkan ') +
    e(new Intl.DateTimeFormat('id-ID', {dateStyle:'long', timeZone:'UTC'}).format(new Date(date))) + '.</p>' : '';
  return banner + '<div class="osce-material-layout"><div class="osce-material-body resep-body">' +
    '<section><h2>Definisi penyakit</h2>' + prose(recipe.definition) + '</section>' +
    '<section><h2>Manifestasi klinis</h2>' + prose(recipe.diagnosis) + '</section>' +
    '<section><h2>Obat dan resep</h2>' + (recipe.non_drug ? '<h3>Terapi non-obat</h3>' + prose(recipe.non_drug) : '') + treatments +
    '</section><section><h2>Contoh resep</h2>' + (examples || '<p class="resep-note">Materi ini belum memuat contoh resep.</p>') +
    '</section><section><h2>Catatan</h2>' + (recipe.notes ? prose(recipe.notes) : '') +
    '<p class="resep-note">' + e(review) + '.</p></section></div>' +
    '<aside class="osce-material-source resep-source"><h2>Sumber</h2><ul>' + sources +
    '</ul>' + dated + practice +
    '<p><a class="link-action" href="/ruang-belajar/generator-resep/">Latih penulisan resep</a></p></aside></div>';
}

function previewRenderRecipeIndex(recipes) {
  const e = previewEscape;
  const sections = [];
  for (const [system, label] of Object.entries(previewRecipeSystems)) {
    const items = recipes.filter(recipe => recipe.system === system).sort((a, b) => (a.catalogue_order || 100) - (b.catalogue_order || 100) || a.title.localeCompare(b.title, 'id'));
    if (!items.length) continue;
    const cards = items.map(recipe => {
      const level = previewRecipeSkdi[recipe.id];
      const badge = '<span class="resep-skdi" data-skdi="' + e(level || '') + '">SKDI ' + e(level || '—') + '</span>';
      return '<li data-recipe-search-row><details><summary><span class="resep-sum-title">' + e(recipe.title) + '</span>' + badge +
        '</summary><div class="resep-panel"><p>' + e(recipe.summary) + '</p>' +
        previewRenderRecipe(recipe) + '<a class="link-action" href="' + previewRecipePath + e(recipe.id) +
        '/">Buka halaman ' + e(recipe.title) + '</a></div></details></li>';
    }).join('');
    sections.push('<section id="resep-' + system + '" aria-labelledby="resep-' + system +
      '-title"><div class="resep-sec-head"><h2 id="resep-' + system +
      '-title">' + label + '</h2><span class="resep-sec-meta">' + items.length + ' penyakit</span></div>' +
      '<ul class="resep-list">' + cards + '</ul></section>');
  }
  return sections.join('') || '<p>Belum ada resep yang diterbitkan.</p>';
}

async function publishedRecipes(env, id) {
  const query = id
    ? env.ADMIN_PREVIEW_DB.prepare("SELECT id, published FROM study_admin_items WHERE feature='recipes' AND (id=? OR json_extract(json_extract(published,'$.content'),'$.id')=?)").bind('recipes:' + id, id)
    : env.ADMIN_PREVIEW_DB.prepare("SELECT id, published FROM study_admin_items WHERE feature='recipes'");
  const {results} = await query.all();
  // Repository imports fill gaps. Database drafts, edits and archives take precedence.
  const initial = id ? (Object.hasOwn(importedRecipes, id) ? [[id, importedRecipes[id]]] : []) : Object.entries(importedRecipes);
  const recipes = new Map(initial);
  for (const row of results) {
    if (row.id.startsWith('recipes:')) recipes.delete(row.id.slice('recipes:'.length));
    if (!row.published) continue;
    const {content, title} = JSON.parse(row.published);
    const recipe = JSON.parse(content);
    if (recipe.archived) recipes.delete(recipe.id);
    else recipes.set(recipe.id, {...recipe, title});
  }
  return [...recipes.values()];
}

async function serveStudyRecipeSearch(request, env) {
  const recipes = await publishedRecipes(env);
  const escape = previewEscape;
  const entries = recipes.filter(recipe => previewSlug.test(recipe.id)).map(recipe => {
    const label = 'Resep Penyakit · ' + previewRecipeSystems[recipe.system];
    const drugs = recipe.regimens.flatMap(regimen => regimen.drugs.map(drug => drug.name)).join(' ');
    return '<li data-terms="' + escape(label + ' ' + drugs) + '"><a href="' +
      previewRecipePath + escape(recipe.id) + '/"><strong>' + escape(recipe.title) +
      '</strong><span>' + escape(label) + '</span></a></li>';
  }).join('');
  const shell = await env.ASSETS.fetch(request);
  if (!shell.ok) return shell;
  const headers = new Headers(shell.headers);
  for (const name of ['ETag', 'Last-Modified', 'Content-Length', 'Content-Encoding']) headers.delete(name);
  headers.set('Cache-Control', 'no-store');
  return new HTMLRewriter().on('[data-search-group="Resep Penyakit"] template', {
    element(element) { element.setInnerContent(entries, { html: true }); }
  }).transform(new Response(shell.body, { headers }));
}

async function servePreviewRecipe(request, env, url) {
  const id = url.pathname.slice(previewRecipePath.length).replace(/\/$/, '');
  if (id && !previewSlug.test(id)) return env.ASSETS.fetch(request);
  const recipes = await publishedRecipes(env, id);
  if(id && !recipes.length)return new Response('Resep diarsipkan.',{status:404});
  const shell = await env.ASSETS.fetch(new Request(new URL(previewRecipePath,url)));
  if (!shell.ok) return shell;
  const rewriter = new HTMLRewriter();
  if (id) {
    const recipe = recipes[0];
    rewriter
      .on('[data-study-resep]', {element: el => el.removeAttribute('data-study-resep')})
      .on('.resep-toolbar, .resep-results, .resep-ref-strip', {element: el => el.remove()})
      .on('title', {element: el => el.setInnerContent('Resep ' + recipe.title + ' — abanggfaisal.')})
      .on('link[rel="canonical"]', {element: el => el.setAttribute('href',url.origin + previewRecipePath + id + '/')})
      .on('.study-resep .link-action', {element: el => {
        el.setAttribute('href',previewRecipePath);
        el.setInnerContent('← Resep Penyakit');
      }})
      .on('.study-resep h1', {element: el => {
        el.before('<p class="osce-material-block">' + previewEscape(previewRecipeSystems[recipe.system]) +
          ' · ' + previewEscape(previewRecipeBlocks[recipe.block ?? 'ksi']) + '</p>', {html:true});
        el.setInnerContent(recipe.title);
      }})
      .on('.study-resep .editorial-inner > p', {element: el => {
        if (!el.hasAttribute('class')) el.setInnerContent(recipe.summary);
      }})
      .on('.resep-disclaimer', {element: el => el.after(previewRenderRecipe(recipe), {html:true})});
  } else {
    rewriter.on('.resep-results', {element: el => el.setInnerContent(previewRenderRecipeIndex(recipes), {html:true})});
  }
  const headers = new Headers(shell.headers);
  for (const name of ['ETag','Last-Modified','Content-Length','Content-Encoding']) headers.delete(name);
  headers.set('Cache-Control','no-store');
  if (!env.adminLive) headers.set('X-Robots-Tag','noindex, nofollow');
  return rewriter.transform(new Response(shell.body,{headers}));
}

async function servePreviewBank(request, env, url) {
  const bank = quizBankName(url.pathname);
  await changeStore(env.ADMIN_PREVIEW_DB);
  if(await env.ADMIN_PREVIEW_DB.prepare('SELECT 1 FROM admin_bank_names WHERE id=? AND hidden<>0').bind(bank).first()) return quizResponse({},404);
  const assets = await env.ASSETS.fetch(new Request(new URL(url.pathname,url)));
  if (!assets.ok) return assets;
  const payload = await assets.json();
  const {results} = await env.ADMIN_PREVIEW_DB.prepare(`SELECT published FROM study_admin_items
    WHERE feature='cbt' AND published IS NOT NULL
      AND json_extract(json_extract(published,'$.content'),'$.bank')=? ORDER BY rowid`).bind(bank).all();
  for (const section of ['questions','recall']) if (Array.isArray(payload[section])) payload[section] = [];
  for (const row of results) {
    const {title,content} = JSON.parse(row.published);
    const {bank,section,...question} = JSON.parse(content);
    if (question.image?.startsWith(adminImagePath)) question.image = previewImagePath + question.image.slice(adminImagePath.length);
    payload[section].push({...question,question:title});
  }
  const bankContent = JSON.stringify([payload.questions, payload.recall, payload.quota]);
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bankContent));
  payload.version = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
  return Response.json(payload,{headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
}

function quizBankName(path) {
  return /^\/([a-z0-9-]+)-questions(?:\.[a-f0-9]+)?\.json$/.exec(path)?.[1];
}

async function publishedPreviewImage(env, key) {
  if (!previewImageKey.test(key) || !env.ADMIN_PREVIEW_IMAGES) return new Response(null,{status:404});
  const published = await env.ADMIN_PREVIEW_DB.prepare(`SELECT 1 FROM study_admin_items
    WHERE feature='cbt' AND published IS NOT NULL
      AND json_extract(json_extract(published,'$.content'),'$.image')=? LIMIT 1`).bind(adminImagePath + key).first();
  if (!published) {
    const db=await packageStore(env.ADMIN_PREVIEW_DB);
    const match=await db.prepare(`SELECT 1 FROM admin_packages p,json_each(p.published) q
      WHERE json_extract(q.value,'$.image')=? LIMIT 1`).bind(adminImagePath+key).first();
    if (!match) return new Response(null,{status:404});
  }
  const image = await env.ADMIN_PREVIEW_IMAGES.get(key);
  if (!image) return new Response(null,{status:404});
  return new Response(image.body,{headers:{
    'Content-Type':image.httpMetadata.contentType,
    'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff',
  }});
}
