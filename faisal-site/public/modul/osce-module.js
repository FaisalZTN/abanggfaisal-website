function osceModuleProgress(storageKey, restore) {
  queueMicrotask(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved) restore(saved);
    } catch {
      // Browser storage is optional.
    }
  });
  return {
    save(scores) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(scores));
      } catch {
        // Browser storage is optional.
      }
    },
  };
}

function osceSelectTopic(selected) {
  for (const tab of document.querySelectorAll('.topic-tab')) {
    tab.classList.toggle('active', tab === selected);
    tab.setAttribute('aria-pressed', String(tab === selected));
  }
}

function osceOpenSections(container) {
  return [...container.querySelectorAll('.section-card')].map(card => card.open ?? card.classList.contains('open'));
}

function osceSyncSections(container, openSections) {
  const compact = matchMedia('(max-width: 600px)').matches;
  container.querySelectorAll('.section-card').forEach((card, index) => {
    const open = openSections[index] ?? (!compact && index < 2);
    const body = card.querySelector('.section-body');
    const button = card.querySelector('.section-header');
    body.id = 'topic-section-' + (index + 1);
    card.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-controls', body.id);
  });
}

// Allow for wrapping titles and KSI's nested disease disclosures.
const osceHeadingSizes = new ResizeObserver(entries => {
  for (const { target } of entries) {
    target.parentElement.style.setProperty('--heading-height', target.offsetHeight + 'px');
  }
});

function osceReadingLinks(container) {
  osceHeadingSizes.disconnect();
  for (const title of container.querySelectorAll('.section-header, .section-heading')) {
    osceHeadingSizes.observe(title);
  }
  const checklist = container.querySelector('.score-pill, .score-btn');
  const section = checklist?.closest('.section-card') || checklist?.closest('.section-block');
  if (section) section.id = 'tilik';
  for (const button of container.querySelectorAll('.toggle-answer-btn, .case-toggle-btn')) {
    button.setAttribute('aria-controls', button.dataset.target || 'case-answer-' + button.dataset.caseIdx);
    button.setAttribute('aria-expanded', 'false');
  }
  container.querySelectorAll('.checklist-item').forEach((item, index) => {
    const label = item.querySelector('.check-text, .checklist-text');
    const group = item.querySelector('.score-btn-group, .score-btns');
    if (!label || !group) return;
    label.id ||= 'checklist-step-' + (index + 1);
    group.setAttribute('role', 'group');
    group.setAttribute('aria-labelledby', label.id);
  });
  container.querySelectorAll('.score-pill, .score-btn').forEach(button => {
    button.setAttribute('aria-pressed', button.classList.contains('active-' + button.textContent));
  });
}

if (!document.body.classList.contains('module-kms')) {
  const modal = document.getElementById('lightboxModal');
  const close = document.getElementById('lightboxClose');
  let trigger;
  document.addEventListener('click', event => {
    const card = event.target.closest('.visual-card');
    if (card && modal.classList.contains('open')) {
      trigger = card;
      document.getElementById('lightboxImg').alt = card.querySelector('img').alt;
      close.focus();
    } else if ((event.target === modal || close.contains(event.target)) && trigger) {
      trigger.focus();
    }
  });
  document.addEventListener('keydown', event => {
    if (modal.classList.contains('open')) {
      if (event.key === 'Escape') close.click();
      if (event.key === 'Tab') event.preventDefault();
      return;
    }
    const card = event.target.closest('.visual-card[role="button"]');
    if (card && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      card.click();
    }
  });
}

// The checklist is rendered dynamically and starts collapsed on small screens.
function revealOsceAnchor() {
  if (!['#tilik', '#skor', '#topicContent'].includes(location.hash)) return;
  const section = document.getElementById(location.hash.slice(1));
  if (!section) return;
  if (section.matches('details')) section.open = true;
  section.querySelector(':scope > .section-header[aria-expanded="false"]')?.click();
  section.scrollIntoView({ block: 'start', behavior: 'instant' });
}
window.addEventListener('hashchange', revealOsceAnchor);
document.addEventListener('DOMContentLoaded', revealOsceAnchor);

// Align a pinned trigger before the native or button-driven collapse.
document.addEventListener('click', event => {
  const title = event.target.closest('#topicContent :is(button.section-header[aria-expanded="true"], details[open] > summary)');
  if (!title) return;
  const card = title.parentElement;
  const delta = card.getBoundingClientRect().top + card.clientTop - parseFloat(getComputedStyle(title).top);
  if (delta < -1) window.scrollBy({ top: delta, behavior: 'instant' });
}, true);

// Only animate explicit changes, never the initial render or score updates.
document.addEventListener('click', event => {
  const header = event.target.closest('button.section-header');
  if (header) header.closest('.section-card').classList.add('motion-ready');
  const toggle = event.target.closest('.toggle-answer-btn, .case-toggle-btn');
  if (toggle) {
    const panel = document.getElementById(toggle.getAttribute('aria-controls'));
    toggle.setAttribute('aria-expanded', String(panel.matches('.visible, .open')));
  }
});
