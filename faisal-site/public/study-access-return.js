if (location.hash) {
  for (const element of document.querySelectorAll('a[href], form[action]')) {
    const attribute = element.matches('form') ? 'action' : 'href';
    const url = new URL(element.getAttribute(attribute), location.origin);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/study-account/')) continue;
    const target = url.searchParams.get('return');
    if (target) {
      url.searchParams.set('return', target + location.hash);
      element.setAttribute(attribute, url.pathname + url.search);
    }
  }
}
