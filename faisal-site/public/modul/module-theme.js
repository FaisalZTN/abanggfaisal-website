// Apply the public preference before the module paints. Learning records stay independent.
(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  let button;

  function apply(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.colorScheme = root.dataset.theme;
    if (button) button.textContent = dark ? 'Mode Terang' : 'Mode Gelap';
  }

  function sync() {
    let saved;
    try { saved = localStorage.getItem('theme') || localStorage.getItem('osce_sl4_theme'); } catch {}
    apply(saved === 'dark' || (saved !== 'light' && system.matches));
  }

  sync();
  document.addEventListener('DOMContentLoaded', () => {
    button = document.getElementById('themeToggleBtn');
    button.removeAttribute('aria-label');
    apply(root.dataset.theme === 'dark');
    button.addEventListener('click', () => {
      apply(root.dataset.theme !== 'dark');
      try { localStorage.setItem('theme', root.dataset.theme); } catch {}
    });
  });
  system.addEventListener('change', sync);
  window.addEventListener('storage', event => {
    if (!event.key || event.key === 'theme') sync();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) sync();
  });
})();
