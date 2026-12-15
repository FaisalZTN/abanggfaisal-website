export function initWheel(signal) {
  if (signal.aborted || new URLSearchParams(location.search).get('scroll') === 'native') return;
  const media = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let active = false;
  async function enable() {
    if (!media.matches || active) return;
    const module = await import('./vendor/lenis-1.3.26/lenis.js').catch(() => null);
    if (!module || !media.matches || active || signal.aborted) return;
    active = true;
    startWheel(module.default, signal, media, () => { active = false; });
  }
  media.addEventListener('change', enable, { signal });
  enable();
}

// Standalone study modules do not run the public page lifecycle.
if (location.pathname.startsWith('/modul/')) initWheel(new AbortController().signal);

function startWheel(Lenis, signal, media, onStop) {
  let trackpadUntil = 0;
  const lenis = new Lenis({
    lerp: 0.14,
    smoothWheel: true,
    virtualScroll({ event }) {
      // WheelEvent has no device identifier. Prefer native for ambiguous gestures.
      const delta = Math.abs(event.deltaY);
      const discrete = event.deltaMode === 1 || (event.deltaMode === 0 &&
        delta >= 100 && (delta % 100 === 0 || delta % 120 === 0));
      if (!discrete || event.deltaX) trackpadUntil = performance.now() + 250;
      if (performance.now() < trackpadUntil || event.defaultPrevented || event.ctrlKey ||
          event.shiftKey || event.metaKey || event.altKey ||
          event.target.closest('dialog, textarea, select, [contenteditable], [role="listbox"]') ||
          document.querySelector('dialog[open]')) {
        if (lenis.isScrolling === 'smooth') lenis.reset();
        return false;
      }
      for (const node of event.composedPath()) {
        if (node === document.body) break;
        if (node instanceof HTMLElement && node.scrollHeight > node.clientHeight &&
            /auto|scroll/.test(getComputedStyle(node).overflowY)) return false;
      }
      return true;
    }
  });

  let frame;
  function tick(time) {
    lenis.raf(time);
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  function stop() {
    cancelAnimationFrame(frame);
    lenis.destroy();
    onStop();
    signal.removeEventListener('abort', stop);
    media.removeEventListener('change', stop);
  }
  signal.addEventListener('abort', stop);
  media.addEventListener('change', stop);
}
