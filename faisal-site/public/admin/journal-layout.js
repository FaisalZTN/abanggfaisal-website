// Decap 3.17.3 reads this preference when it mounts an entry editor.
const panePreference = 'cms.right-pane';
const journalEntryRoute = /^#\/collections\/journal\/(?:new\/?|entries\/[^/?]+)\/?(?:\?|$)/;
const sharedEntryRoute = /^#\/collections\/(?:journal|study-quiz-banks|study-prescriptions|about_archive)\/(?:new\/?|entries\/[^/?]+\/?)(?:\?|$)/;
const mobileLayout = matchMedia('(max-width: 820px)');
let sharedRoute = '';
const advancedFields = ['seo_title', 'seo_description'];
let entryRoute = '';
let previousPane;
let advancedOpen = false;
let resetPreview = false;

function updateJournalRoute() {
  const route = sharedEntryRoute.test(location.hash) ? location.hash.split('?')[0] : '';
  if (sharedRoute !== route) {
    sharedRoute = route;
    document.body.classList.toggle('admin-entry-layout', Boolean(route));
    document.body.classList.remove('admin-entry-preview-open');
  }
  const next = journalEntryRoute.test(location.hash) ? location.hash.split('?')[0] : '';
  if (next === entryRoute) return;
  try {
    if (next) {
      if (!entryRoute) previousPane = localStorage.getItem(panePreference);
      localStorage.setItem(panePreference, 'none');
    } else if (previousPane === null) {
      localStorage.removeItem(panePreference);
    } else if (previousPane !== undefined) {
      localStorage.setItem(panePreference, previousPane);
    }
  } catch {}
  entryRoute = next;
  advancedOpen = false;
  resetPreview = Boolean(next);
  document.body.classList.toggle('journal-admin-editor', Boolean(next));
}

function updateJournalEditor() {
  if (!sharedRoute) return;
  // Use the roles and labels emitted by the pinned Decap build.
  const preview = document.querySelector('[class*="-ViewControls"] button[class*="-EditorToggle"]');
  const toolbar = document.querySelector('[class*="-ToolbarSectionMain"]');
  if (!preview || !toolbar) return;

  const frame = document.getElementById('preview-pane');
  if (entryRoute && resetPreview) {
    resetPreview = false;
    if (frame) {
      preview.click();
      return;
    }
  }

  let toggle = toolbar.querySelector('[data-entry-preview]');
  if (!toggle) {
    toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.dataset.entryPreview = '';
    toggle.textContent = 'Pratinjau';
    toggle.addEventListener('click', () => {
      const nativeToggle = document.querySelector('[class*="-ViewControls"] button[class*="-EditorToggle"]');
      if (mobileLayout.matches) {
        const open = document.body.classList.toggle('admin-entry-preview-open');
        if (open && !document.getElementById('preview-pane')) nativeToggle?.click();
        updateJournalEditor();
      } else {
        const controlPane = () => document.querySelector('[class*="-PreviewPaneContainer-ControlPaneContainer"]');
        const top = controlPane()?.scrollTop ?? 0;
        nativeToggle?.click();
        requestAnimationFrame(() => { if (controlPane()) controlPane().scrollTop = top; });
      }
    });
    toolbar.prepend(toggle);
  }
  const visible = Boolean(frame && (!mobileLayout.matches || document.body.classList.contains('admin-entry-preview-open')));
  const label = visible ? 'Tutup pratinjau' : 'Buka pratinjau';
  toggle.title = label;
  toggle.setAttribute('aria-label', label);
  toggle.setAttribute('aria-pressed', String(visible));
  const sections = location.hash.includes('/study-prescriptions/') ? [
    ['definition','Definisi'], ['regimens','Regimen terapi'], ['sources','Sumber']
  ] : location.hash.includes('/about_archive/') ? [
    ['entries','Dokumentasi'], ['layout','Tata letak foto']
  ] : [];
  const pane = document.querySelector('[class*="-PreviewPaneContainer-ControlPaneContainer"] > [class*="-ControlPaneContainer"]');
  const existing = pane?.querySelector('.editor-sections');
  if (existing && existing.dataset.route !== sharedRoute) existing.remove();
  if (sections.length && pane && !pane.querySelector('.editor-sections')) {
    const nav = document.createElement('nav');
    nav.className = 'editor-sections';
    nav.dataset.route = sharedRoute;
    nav.setAttribute('aria-label','Lompat ke bagian');
    for (const [field, label] of sections) {
      const jump = document.createElement('button');
      jump.type = 'button';
      jump.textContent = label;
      jump.onclick = () => {
        const target = pane.querySelector(`label[for^="${field}-field-"]`);
        if (!target) return;
        target.tabIndex = -1;
        target.focus({preventScroll:true});
        target.scrollIntoView({block:'start'});
        const previewId = {definition:'recipe-definition',regimens:'recipe-regimen-0',sources:'recipe-sources'}[field];
        const preview = previewId && document.getElementById('preview-pane')?.contentDocument;
        const section = preview?.getElementById(previewId);
        if (section) preview.defaultView.scrollTo(0,section.getBoundingClientRect().top + preview.defaultView.scrollY);
      };
      nav.append(jump);
    }
    pane.prepend(nav);
  }
  if (!entryRoute) return;
  if (frame) frame.title = 'Pratinjau artikel Journal';

  const fields = advancedFields.map(name =>
    document.querySelector(`label[for^="${name}-field-"]`)?.closest('[class*="-ControlContainer"]')
  ).filter(Boolean);
  if (!fields.length) return;
  const firstField = fields[0];
  let settings = firstField.previousElementSibling;
  if (!settings?.matches('[data-journal-settings]')) {
    settings = document.createElement('button');
    settings.type = 'button';
    settings.dataset.journalSettings = '';
    settings.textContent = 'Pengaturan lanjutan';
    settings.addEventListener('click', () => {
      advancedOpen = !advancedOpen;
      updateJournalEditor();
    });
    firstField.before(settings);
  }
  if (fields.some(field => field.querySelector('[class*="-ControlErrorsList"]'))) advancedOpen = true;
  settings.setAttribute('aria-expanded', String(advancedOpen));
  for (const field of fields) field.hidden = !advancedOpen;
}

updateJournalRoute();
window.addEventListener('hashchange', () => {
  updateJournalRoute();
  updateJournalEditor();
});
mobileLayout.addEventListener('change', updateJournalEditor);
new MutationObserver(updateJournalEditor).observe(document.body, { childList: true, subtree: true });
