function initStrip(controls) {
  const [previous, next] = controls.querySelectorAll('button');
  const strip = document.getElementById(previous.getAttribute('aria-controls'));
  const items = [...strip.children];
  const counter = controls.querySelector('.gallery-index');

  function update() {
    const limit = strip.scrollWidth - strip.clientWidth;
    controls.hidden = limit <= 1;
    previous.disabled = strip.scrollLeft <= 1;
    next.disabled = strip.scrollLeft >= limit - 1;
    if (counter) {
      strip.tabIndex = controls.hidden ? -1 : 0;
      if (controls.hidden) return;
      const width = items[0].getBoundingClientRect().width;
      const start = Math.round(strip.scrollLeft / width);
      const end = start + Math.round(strip.clientWidth / width);
      const label = `${start + 1}–${end} / ${items.length}`;
      if (counter.textContent !== label) counter.textContent = label;
    }
  }

  function move(direction) {
    const left = strip.getBoundingClientRect().left;
    const offsets = items.map(item => item.getBoundingClientRect().left - left);
    const delta = direction > 0
      ? offsets.find(offset => offset > 2)
      : offsets.findLast(offset => offset < -2);
    if (delta === undefined) return;
    strip.scrollBy({ left:delta, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  strip.addEventListener('scroll', update, { passive:true });
  new ResizeObserver(update).observe(strip);
  update();
}

document.querySelectorAll('.strip-controls').forEach(initStrip);
