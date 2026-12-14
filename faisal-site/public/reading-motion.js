// Follow only the shrinking edge of a pinned panel. Rewinding on click
// would flash the beginning of the panel before the closing transition.
document.addEventListener('click', event => {
  const title = event.target.closest('details[open] > summary, button.section-header[aria-expanded="true"]');
  if (!title) return;
  const card = title.parentElement;
  const style = getComputedStyle(title);
  if (style.position !== 'sticky') return;
  const top = parseFloat(style.top);
  if (card.getBoundingClientRect().top >= top || title.getBoundingClientRect().bottom <= top) return;

  const follow = new ResizeObserver(([entry]) => {
    if (!card.isConnected || card.matches('[open], .open')) return follow.disconnect();
    const rect = title.getBoundingClientRect();
    const delta = rect.top - top;
    if (delta < -0.5) window.scrollBy({ top: delta, behavior: 'instant' });
    if (entry.contentRect.height <= rect.height) follow.disconnect();
  });
  follow.observe(card);
}, true);
