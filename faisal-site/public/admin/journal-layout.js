// Decap 3.17.3 reads this preference when it mounts an entry editor.
const panePreference = 'cms.right-pane';
const journalEntryRoute = /^#\/collections\/journal\/(?:new\/?|entries\/[^/?]+)\/?(?:\?|$)/;
const advancedFields = ['cover_alt', 'body', 'art', 'seo_title', 'seo_description'];
let entryRoute = '';
let previousPane;
let advancedOpen = false;
let resetPreview = false;

function updateJournalRoute() {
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
  if (!entryRoute) return;
  // Use the roles and labels emitted by the pinned Decap build.
  const preview = document.querySelector('[class*="-ViewControls"] button:is([title="Toggle preview"], [data-journal-preview])');
  if (!preview) return;

  const frame = document.getElementById('preview-pane');
  if (resetPreview) {
    resetPreview = false;
    if (frame) {
      preview.click();
      return;
    }
  }
  if (!preview.hasAttribute('data-journal-preview')) {
    preview.dataset.journalPreview = '';
    const label = document.createElement('span');
    preview.append(label);
  }
  const label = preview.lastElementChild;
  const text = frame ? 'Tutup pratinjau' : 'Pratinjau';
  if (label.textContent !== text) label.textContent = text;
  preview.setAttribute('aria-label', text);
  preview.setAttribute('aria-expanded', String(Boolean(frame)));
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
new MutationObserver(updateJournalEditor).observe(document.body, { childList: true, subtree: true });
