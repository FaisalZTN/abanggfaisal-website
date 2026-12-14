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

function osceReadingLinks(container) {
  const checklist = container.querySelector('.score-pill, .score-btn');
  const section = checklist?.closest('.section-card') || checklist?.closest('.section-block');
  const link = document.querySelector('.reading-links a[href="#tilik"]');
  link.hidden = !section;
  if (section) {
    section.id = 'tilik';
    link.onclick = () => {
      if (section.matches('details')) section.open = true;
      section.querySelector('.section-header[aria-expanded="false"]')?.click();
    };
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
