export function initArchive(root, signal) {
  const board = root.querySelector('.archive-board');
  const frames = [...board.querySelectorAll('.archive-frame')];
  const stickers = [...root.querySelectorAll('.archive-sticker')];
  const movable = [...frames, ...stickers];
  const reset = root.querySelector('[data-archive-reset]');
  const dialog = root.querySelector('.archive-dialog');
  if (typeof dialog.showModal !== 'function') return;
  const photo = dialog.querySelector('figure');
  const print = dialog.querySelector('.archive-print');
  const image = photo.querySelector('img');
  const story = dialog.querySelector('.archive-dialog-story');
  const flip = dialog.querySelector('[data-archive-flip]');
  const thread = root.querySelector('.archive-thread path');
  const desktop = matchMedia('(min-width: 820px) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const positions = new Map();
  const options = { signal };
  let drag, opener, zIndex = 0, animation, threadFrame, dragFrame, flight, closing;

  function paintThread() {
      const area = board.getBoundingClientRect();
      const points = frames.filter(frame => !frame.hidden).map(frame => {
        const pin = frame.querySelector('.archive-pin').getBoundingClientRect();
        return [pin.left + pin.width / 2 - area.left, pin.top + pin.height / 2 - area.top];
      });
      let path = '';
      for (const [index, [x, y]] of points.entries()) {
        if (index === 0) { path = `M ${x} ${y}`; continue; }
        const [px, py] = points[index - 1];
        const mid = (px + x) / 2;
        const sag = Math.min(28, Math.abs(x - px) * .12);
        path += ` C ${mid} ${py + sag}, ${mid} ${y + sag}, ${x} ${y}`;
      }
      thread.setAttribute('d', points.length > 1 ? path : '');
  }

  function drawThread() {
    if (threadFrame) return;
    threadFrame = requestAnimationFrame(() => {
      threadFrame = undefined;
      paintThread();
    });
  }

  let resetFrame;
  const returning = new Map();

  function resetFrames() {
    if (resetFrame || drag || !positions.size) return;
    for (const [item, position] of positions) returning.set(item, position);
    const start = performance.now();

    function step(now) {
      const progress = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 520));
      const remaining = (1 - progress) ** 3;
      for (const [item, { x, y }] of returning) {
        if (progress < 1) {
          move(item, x * remaining, y * remaining);
        } else {
          positions.delete(item);
          item.style.removeProperty('translate');
          item.style.removeProperty('z-index');
        }
      }
      paintThread();
      if (progress < 1 && returning.size) {
        resetFrame = requestAnimationFrame(step);
      } else {
        returning.clear();
        resetFrame = undefined;
        if (!positions.size) zIndex = 0;
      }
    }
    step(start);
  }

  function updateLayout() {
    root.classList.toggle('can-drag', desktop.matches);
    reset.hidden = false;
  }

  function move(frame, x, y) {
    positions.set(frame, { x, y });
    frame.style.translate = `calc(var(--frame-x, 0%) + ${x}px) calc(var(--frame-y, 0%) + ${y}px)`;
  }

  function paintDrag() {
    dragFrame = undefined;
    if (!drag?.moved) return;
    move(drag.frame, drag.position.x + drag.dx, drag.position.y + drag.dy);
    const tilt = reduced.matches ? 0 : Math.max(-5, Math.min(5, drag.dx * .055));
    drag.frame.style.setProperty('--drag-tilt', tilt + 'deg');
    paintThread();
  }

  async function fly(opening) {
    const frame = opener.parentElement;
    const start = frame.getBoundingClientRect();
    const end = print.getBoundingClientRect();
    const angle = parseFloat(getComputedStyle(frame).rotate) || 0;
    const timing = {
      duration: 560, fill: 'both', direction: opening ? 'normal' : 'reverse',
      easing: 'cubic-bezier(.38, 0, .25, 1)'
    };
    // Animate the real caption and crop without replacing nodes or reflowing text.
    const scale = Math.max(opener.offsetWidth / end.width, opener.offsetHeight / end.height);
    const x = Math.max(0, (end.width - opener.offsetWidth / scale) / 2);
    const y = Math.max(0, (end.height - opener.offsetHeight / scale) / 2);
    const parts = [];
    function align(element, source, isPhoto = false) {
      if (!source) return;
      const rect = element.getBoundingClientRect();
      const w = source.offsetWidth / scale;
      const h = source.offsetHeight / scale;
      const zoom = isPhoto ? Math.max(w / rect.width, h / rect.height)
        : parseFloat(getComputedStyle(source).fontSize) / parseFloat(getComputedStyle(element).fontSize) / scale;
      const dx = x + source.offsetLeft / scale - rect.left + end.left + (isPhoto ? (w - rect.width) / 2 : 0);
      const dy = y + source.offsetTop / scale - rect.top + end.top + (isPhoto ? (h - rect.height) / 2 : 0);
      const first = { transform: `translate(${dx}px, ${dy}px) scale(${zoom})` };
      const last = { transform: 'none' };
      if (isPhoto) {
        const cropY = Math.max(0, (rect.height - h / zoom) / 2);
        const cropX = Math.max(0, (rect.width - w / zoom) / 2);
        first.clipPath = `inset(${cropY}px ${cropX}px round 5px)`;
        last.clipPath = 'inset(0 round 5px)';
      }
      parts.push(element.animate([first, last], timing));
    }
    if (!print.classList.contains('is-back')) {
      align(image, opener.querySelector('img'), true);
      align(print.querySelector('h3'), opener.querySelector('.archive-caption strong'));
      align(print.querySelector('[data-archive-date]'), opener.querySelector('.archive-date'));
    }
    const dx = start.left + start.width / 2 - end.left - end.width / 2;
    const dy = start.top + start.height / 2 - end.top - end.height / 2;
    flight = print.animate([
      { transform: `translate(${dx}px, ${dy}px) rotate(${angle}deg) scale(${scale})`,
        clipPath: `inset(${y}px ${x}px round 9px)` },
      { transform: 'none', clipPath: 'inset(0 round 10px)' }
    ], timing);
    try {
      await flight.finished;
    } catch {
      // Navigation interrupted the transition.
    } finally {
      parts.forEach(part => part.cancel());
      flight.cancel();
    }
  }

  function openFrame(link) {
    if (dialog.open) return;

    opener = link;
    link.style.visibility = 'hidden';
    const frame = link.closest('.archive-frame');
    const src = link.dataset.image;
    dialog.querySelector('h3').textContent = link.querySelector('.archive-caption strong').textContent;
    dialog.querySelector('[data-archive-date]').textContent = link.querySelector('.archive-date')?.textContent || '';
    story.replaceChildren(...[...frame.querySelector('.archive-story').children].map(node => node.cloneNode(true)));
    const thumbnail = link.querySelector('img');
    image.alt = thumbnail?.alt || '';
    if (thumbnail?.naturalWidth) {
      photo.style.setProperty('--photo-ratio', thumbnail.naturalWidth / thumbnail.naturalHeight);
      photo.classList.add('has-ratio');
    } else {
      photo.classList.remove('has-ratio');
    }
    if (src) image.src = src;
    photo.hidden = !src;
    story.hidden = !!src;
    flip.hidden = !src || !story.querySelector('p');
    print.classList.remove('is-back');
    const heading = document.createElement('h4');
    heading.textContent = dialog.querySelector('h3').textContent;
    if (src) story.prepend(heading);
    story.scrollTop = 0;
    flip.setAttribute('aria-label', 'Flip ke cerita');
    dialog.classList.toggle('reserve-scrollbar', innerWidth > document.documentElement.clientWidth);
    dialog.showModal();
    dialog.scrollTop = 0;
    if (!reduced.matches && (!src || thumbnail?.naturalWidth)) {
      fly(true);
    }
    requestAnimationFrame(() => {
      if (dialog.open && !closing) dialog.classList.add('is-present');
    });
  }

  async function closeFrame() {
    if (!dialog.open || closing) return;
    closing = true;
    while (animation?.playState === 'running') {
      await animation.finished.catch(() => {});
    }
    if (!dialog.open) return;
    if (flight?.playState === 'running') await flight.finished.catch(() => {});
    if (!dialog.open) return;
    dialog.classList.add('is-returning');
    const target = opener.getBoundingClientRect();
    if (!reduced.matches && target.width && target.bottom > 0 && target.top < innerHeight) {
      await fly(false);
    }
    opener.style.removeProperty('visibility');
    dialog.classList.remove('is-present', 'is-returning');
    if (dialog.open) dialog.close();
  }

  stickers.forEach(item => { item.hidden = false; });
  for (const frame of movable) {
    const isSticker = stickers.includes(frame);
    const link = isSticker ? frame : frame.querySelector('.archive-open');
    let suppressClick = false;
    let lastTap = 0;
    link.addEventListener('pointerdown', event => {
      suppressClick = false;
      if (drag || !event.isPrimary || event.button !== 0) return;
      if (!isSticker && !(desktop.matches && event.pointerType === 'mouse') && !event.target.closest('.archive-pin')) return;
      returning.delete(frame);
      const position = positions.get(frame) || { x: 0, y: 0 };
      link.setPointerCapture(event.pointerId);
      drag = { frame, pointer: event.pointerId, startX: event.clientX, startY: event.clientY, position };
    }, options);
    link.addEventListener('pointermove', event => {
      if (drag?.frame !== frame || drag.pointer !== event.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < (event.pointerType === 'touch' ? 10 : 6)) return;
        lastTap = 0;
        drag.moved = suppressClick = true;
        if (!isSticker) frame.style.zIndex = ++zIndex;
        frame.classList.add('is-dragging');
      }
      drag.dx = dx;
      drag.dy = dy;
      if (!dragFrame) dragFrame = requestAnimationFrame(paintDrag);
    }, options);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      link.addEventListener(type, event => {
        if (drag?.frame !== frame || drag.pointer !== event.pointerId) return;
        cancelAnimationFrame(dragFrame);
        paintDrag();
        drag = undefined;
        frame.classList.remove('is-dragging');
        frame.style.removeProperty('--drag-tilt');
        drawThread();
      }, options);
    }
    link.addEventListener('dragstart', event => event.preventDefault(), options);
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (suppressClick && event.detail > 0) { suppressClick = false; return; }
      if (frame.dataset.social) {
        const now = performance.now();
        if (!event.detail || (lastTap && now - lastTap < 450)) {
          window.open(frame.dataset.social, '_blank', 'noopener,noreferrer');
          lastTap = 0;
        } else {
          lastTap = now;
        }
      } else if (isSticker) {
        positions.delete(frame);
        frame.style.removeProperty('translate');
      } else {
        openFrame(link);
      }
    }, options);
    link.addEventListener('keydown', event => {
      if (!desktop.matches && !isSticker) return;
      const shifts = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
      if (event.key !== 'Home' && !shifts[event.key]) return;
      event.preventDefault();
      returning.delete(frame);
      const current = positions.get(frame) || { x: 0, y: 0 };
      if (event.key === 'Home') {
        positions.delete(frame);
        frame.style.removeProperty('translate');
        frame.style.removeProperty('z-index');
        drawThread();
      } else {
        const [x, y] = shifts[event.key];
        move(frame, current.x + x, current.y + y);
        if (!isSticker) frame.style.zIndex = ++zIndex;
        drawThread();
      }
    }, options);
  }

  reset.addEventListener('click', resetFrames, options);
  dialog.querySelector('[data-archive-close]').addEventListener('click', closeFrame, options);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeFrame();
  }, options);
  dialog.addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]') && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      dialog.close();
      return;
    }
    if (event.target === dialog || event.target.matches('.archive-dialog-body, .archive-dialog-bar')) closeFrame();
  }, options);
  dialog.addEventListener('close', () => {
    animation?.cancel();
    flight?.cancel();
    closing = false;
    dialog.classList.remove('is-present', 'is-returning');
    image.removeAttribute('src');
    opener.style.removeProperty('visibility');
    opener?.focus({ preventScroll: true });
  }, options);
  flip.addEventListener('click', async () => {
    if (closing || animation?.playState === 'running') return;
    const showStory = story.hidden;
    const turn = !reduced.matches;
    const edge = showStory ? 90 : -90;
    if (turn) {
      if (flight?.playState === 'running') await flight.finished.catch(() => {});
      if (closing || !dialog.open || animation?.playState === 'running') return;
      animation = print.animate(
        [{ transform: 'perspective(1600px) rotateY(0deg)' },
         { transform: `perspective(1600px) rotateY(${edge}deg)` }],
        { duration: 350, easing: 'cubic-bezier(.55, 0, .85, .48)', fill: 'forwards' }
      );
      try { await animation.finished; } catch { return; }
      animation.cancel();
    }
    story.hidden = !showStory;
    print.classList.toggle('is-back', showStory);
    story.scrollTop = 0;
    flip.setAttribute('aria-label', showStory ? 'Flip ke foto' : 'Flip ke cerita');
    if (turn) {
      animation = print.animate(
        [{ transform: `perspective(1600px) rotateY(${-edge}deg)` },
         { transform: 'perspective(1600px) rotateY(0deg)' }],
        { duration: 350, easing: 'cubic-bezier(.15, .52, .45, 1)' }
      );
    }
  }, options);
  desktop.addEventListener('change', updateLayout, options);
  window.addEventListener('resize', drawThread, options);
  const resize = new ResizeObserver(drawThread);
  resize.observe(board);
  signal.addEventListener('abort', () => {
    opener?.style.removeProperty('visibility');
    cancelAnimationFrame(resetFrame);
    resize.disconnect();
    cancelAnimationFrame(threadFrame);
    cancelAnimationFrame(dragFrame);
    flight?.cancel();
    if (dialog.open) dialog.close();
  }, { once: true });
  root.dataset.archiveReady = '';
  updateLayout();
}
