function osceModuleProgress(storageKey, restore) {
  const embedded = window.parent !== window;
  let changed = false;
  function send(type, scores) {
    window.parent.postMessage({ type: 'osce-module-' + type, scores }, location.origin);
  }
  if (embedded) {
    window.addEventListener('message', event => {
      if (event.source !== window.parent || event.origin !== location.origin ||
          event.data?.type !== 'osce-module-scores') return;
      if (!changed) restore(event.data.scores);
    });
    document.querySelector('.osce-back').addEventListener('click', event => {
      event.preventDefault();
      send('back');
    });
    send('read');
  } else {
    queueMicrotask(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (saved) restore(saved);
      } catch {
        // Browser storage is optional.
      }
    });
  }
  return {
    save(scores) {
      changed = true;
      if (embedded) send('save', scores);
      else {
        try {
          localStorage.setItem(storageKey, JSON.stringify(scores));
        } catch {
          // Browser storage is optional.
        }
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

{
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
