function initProjectGallery(gallery) {
  const frames = [...gallery.querySelectorAll('.gallery-slide')];
  const expand = gallery.querySelector('.gallery-expand');
  const viewer = expand && document.getElementById(expand.getAttribute('aria-controls'));
  const tools = gallery.querySelector('.gallery-tools');
  const toggle = tools.querySelector('[data-toggle]');
  const counter = gallery.querySelector('.gallery-index');
  const caption = gallery.querySelector('figcaption strong');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let requested = 0;
  let transition;
  const slideIndex = index => (index + frames.length) % frames.length;
  const images = frames.map(frame => frame.querySelector('img'));

  function preloadNearby() {
    for (const offset of [0, 1, -1]) {
      images[slideIndex(current + offset)].loading = 'eager';
    }
  }
  let visible = false;
  let hovered = false;
  let playing = false;
  let timer;
  let start;
  const stage = gallery.querySelector('.gallery-stage');
  stage.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(45, 2 * Math.abs(end.clientY - start.clientY))) {
      playing = false;
      advance(dx < 0 ? 1 : -1);
    }
    start = null;
  }, {passive:true});

  async function advance(offset) {
    const target = requested = slideIndex(requested + offset);
    if (target === current) return schedule();
    const image = images[target];
    image.loading = 'eager';
    try {
      await image.decode();
    } catch {
      if (target === requested) {
        requested = current;
        playing = false;
        schedule();
      }
      return;
    }
    if (transition) await transition.finished;
    if (target !== requested || target === current) return;
    const previous = frames[current];
    current = target;
    frames[current].hidden = false;
    counter.textContent = `${current + 1} / ${frames.length}`;
    caption.textContent = frames[current].dataset.caption;
    if (viewer?.open) syncView();
    preloadNearby();
    schedule();

    // Keep one opaque image underneath throughout the transition.
    if (!motion.matches && !viewer?.open) {
      previous.setAttribute('aria-hidden', 'true');
      transition = previous.animate({opacity:[1, 0]}, {duration:260, easing:'ease-in-out'});
      await transition.finished;
      transition = null;
      previous.removeAttribute('aria-hidden');
    }
    previous.hidden = true;
  }
  function schedule() {
    clearTimeout(timer);
    toggle.setAttribute('aria-label',playing ? '자동 전환 일시정지' : '자동 전환 재생');
    toggle.toggleAttribute('data-paused', !playing);
    if (requested === current && visible && playing && !hovered && !document.hidden && !viewer?.open) {
      timer = setTimeout(() => advance(1), 5500);
    }
  }
  function syncView() {
    const source = images[current];
    const viewImage = viewer.querySelector('.gallery-view-image');
    viewImage.parentElement.scrollTo(0, 0);
    viewImage.src = source.dataset.fullSrc || source.currentSrc || source.src;
    viewImage.alt = source.alt;
    viewer.querySelector('.gallery-view-bar strong').textContent = caption.textContent;
    viewer.querySelector('.gallery-view-count').textContent = counter.textContent;
  }
  if (viewer) {
    const frame = viewer.querySelector('.dash-view-frame');
    const zoom = viewer.querySelector('.gallery-zoom');
    function setZoom(enabled) {
      frame.classList.toggle('is-zoomed', enabled);
      zoom.setAttribute('aria-pressed', String(enabled));
      zoom.textContent = enabled ? '전체' : '확대';
      frame.scrollTo(0, 0);
    }
    zoom.addEventListener('click', () => setZoom(!frame.classList.contains('is-zoomed')));
    expand.hidden = false;
    expand.addEventListener('click', () => {
      syncView();
      viewer.showModal();
      schedule();
    });
    viewer.querySelector('[data-dismiss]').addEventListener('click', () => viewer.close());
    viewer.querySelectorAll('[data-step]').forEach(button => {
      button.addEventListener('click', () => advance(Number(button.dataset.step)));
    });
    viewer.addEventListener('click', event => {
      if (event.target !== viewer) return;
      const {left, right, top, bottom} = viewer.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) viewer.close();
    });
    viewer.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (event.target === frame && frame.scrollWidth > frame.clientWidth) return;
      event.preventDefault();
      advance(event.key === 'ArrowLeft' ? -1 : 1);
    });
    viewer.addEventListener('close', () => {
      setZoom(false);
      expand.focus({preventScroll:true});
      schedule();
    });
  }
  tools.hidden = false;
  tools.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button === expand) return;
    if (button === toggle) {
      playing = !playing;
    } else {
      playing = false;
      advance(Number(button.dataset.move));
    }
    schedule();
  });
  gallery.addEventListener('pointerenter', event => {
    hovered = event.pointerType === 'mouse';
    schedule();
  });
  gallery.addEventListener('pointerleave', () => { hovered = false; schedule(); });
  gallery.addEventListener('focusin', event => {
    if (event.target.matches(':focus-visible')) { playing = false; schedule(); }
  });
  const approaching = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    preloadNearby();
    approaching.disconnect();
  }, { rootMargin:'480px 0px' });
  approaching.observe(gallery);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .4;
    schedule();
  }, { threshold:[0,.4] }).observe(gallery);
  motion.addEventListener('change', () => {
    if (motion.matches) {
      playing = false;
      transition?.finish();
    }
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  schedule();
}
document.querySelectorAll('.project-gallery').forEach(initProjectGallery);

function initStack(stack) {
  let active;
  let pinned = false;
  let hoverTimer;

  function close() {
    clearTimeout(hoverTimer);
    if (!active) return;
    active.nextElementSibling.hidden = true;
    active.setAttribute('aria-expanded', 'false');
    active = null;
    pinned = false;
  }

  function show(button) {
    if (active === button) return;
    close();
    active = button;
    button.setAttribute('aria-expanded', 'true');
    button.nextElementSibling.hidden = false;
  }

  for (const button of stack.querySelectorAll('button')) {
    button.setAttribute('aria-describedby', button.getAttribute('aria-controls'));
    button.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || pinned) return;
      // Allow crossing another row of buttons on the way to the open note.
      hoverTimer = setTimeout(() => show(button), 140);
    });
    button.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) show(button);
    });
    button.addEventListener('click', () => {
      if (active === button && pinned) return close();
      show(button);
      pinned = true;
    });
  }
  stack.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !pinned && !active?.matches(':focus-visible')) close();
  });
  stack.addEventListener('focusout', event => {
    if (event.relatedTarget && !stack.contains(event.relatedTarget)) close();
  });
  document.addEventListener('click', event => {
    if (!stack.contains(event.target)) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') close();
  });
}
document.querySelectorAll('.stack').forEach(initStack);
