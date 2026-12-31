// Keep published section links working after moving projects to detail pages.
function openProjectSection() {
  const section = location.hash.slice(1);
  if (!section || document.getElementById(section)) return;
  for (const link of document.querySelectorAll('.project a[data-sections]')) {
    if (!link.dataset.sections.split(' ').includes(section)) continue;
    const target = new URL(link.href);
    target.search = location.search;
    target.hash = section;
    location.replace(target);
    return;
  }
}
openProjectSection();
window.addEventListener('hashchange', openProjectSection);

function initNavigation() {
  const menu = document.getElementById('main-menu');
  const toggle = document.querySelector('.menu-toggle');
  function setOpen(open) {
    menu.classList.toggle('expanded', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  matchMedia('(max-width: 1000px)').addEventListener('change', () => setOpen(false));
  toggle.addEventListener('click', event => {
    const open = !menu.classList.contains('expanded');
    setOpen(open);
    if (open && event.detail === 0) menu.querySelector('a').focus({preventScroll:true});
  });
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('expanded')) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!menu.contains(event.target) && event.target !== toggle) setOpen(false);
  });
}
initNavigation();

// Keep the selected heading in place when a long panel above it closes.
for (const summary of document.querySelectorAll('details[name] > summary')) {
  summary.addEventListener('click', () => {
    if (summary.parentElement.open) return;
    const before = summary.getBoundingClientRect().top;
    requestAnimationFrame(() => {
      const shift = summary.getBoundingClientRect().top - before;
      if (shift < 0) window.scrollBy({ top:shift, behavior:'instant' });
    });
  });
}

function initReadingProgress() {
  const menu = [...document.querySelectorAll('#main-menu > a')];
  const sections = menu.map(link => document.getElementById(link.hash.slice(1)));
  const darkSections = sections.filter(section => section.classList.contains('dark'));
  const ruler = document.querySelector('.section-ruler');
  const bar = document.querySelector('.reading-progress');
  const page = document.scrollingElement;
  const ticks = menu.map(link => {
    const tick = document.createElement('a');
    tick.href = link.hash;
    tick.lang = link.lang;
    const label = document.createElement('span');
    label.textContent = link.textContent;
    tick.append(label);
    ruler.append(tick);
    return tick;
  });

  let frame = 0;
  function update() {
    frame = 0;
    const range = page.scrollHeight - document.documentElement.clientHeight;
    ruler.hidden = bar.hidden = range <= 0;
    const top = page.scrollTop;
    const fraction = range > 0 ? Math.min(1, Math.max(0, top / range)) : 0;
    bar.style.setProperty('--read', fraction);
    bar.setAttribute('aria-valuenow', String(Math.round(fraction * 100)));

    const starts = sections.map(section => section.getBoundingClientRect().top + top - 110);
    const track = ruler.getBoundingClientRect();
    const darkAreas = track.height ? darkSections.map(section => section.getBoundingClientRect()) : [];
    starts[0] = 0;
    const active = top >= range - 1 ? sections.length - 1 : Math.max(0, starts.findLastIndex(start => start <= top));
    for (let i = 0; i < ticks.length; i++) {
      const y = track.top + (i + .5) * track.height / ticks.length;
      ticks[i].classList.toggle('on-dark', darkAreas.some(rect => y >= rect.top && y < rect.bottom));
      for (const link of [menu[i], ticks[i]]) {
        if (i === active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
      const end = Math.min(starts[i + 1] ?? range, range);
      const progress = (top - starts[i]) / Math.max(1, end - starts[i]);
      const fill = i < active || fraction === 1 ? 1 : Math.max(0, Math.min(1, progress));
      ticks[i].style.setProperty('--fill', (100 * fill) + '%');
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive:true });
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.body);
  update();
}
initReadingProgress();

function monthIndex(date) {
  const [year, month] = date.split('-').map(Number);
  return year * 12 + month - 1;
}

function initTimeline() {
  const timeline = document.getElementById('timeline');
  const panel = timeline.querySelector('.period-panel');
  const items = panel.querySelectorAll('ol > li');
  const origin = monthIndex(items[0].dataset.start);
  const limit = monthIndex(panel.dataset.end) + 1;
  const recentStart = monthIndex(panel.dataset.split);
  function position(month, earlyShare) {
    if (month < recentStart) return earlyShare * (month - origin) / (recentStart - origin);
    return earlyShare + (100 - earlyShare) * (month - recentStart) / (limit - recentStart);
  }
  const chapter = document.createElement('section');
  chapter.className = 'chron-chapter';
  const heading = document.createElement('h3');
  heading.className = 'timeline-ticks';
  heading.setAttribute('aria-label', '시간축');
  const chart = document.createElement('div');
  chart.className = 'chron-chart';
  for (const month of [origin, recentStart, limit - 1]) {
    const tick = document.createElement('span');
    tick.textContent = Math.floor(month / 12) + '.' + String(month % 12 + 1).padStart(2, '0');
    heading.append(tick);
  }
  chapter.append(heading, chart);
  panel.insertBefore(chapter, panel.querySelector('ol'));

  const bounds = [];
  const entries = [];
  for (const item of items) {
    const start = Math.max(origin, monthIndex(item.dataset.start));
    const ongoing = item.hasAttribute('data-ongoing');
    const end = ongoing ? limit : Math.min(limit, monthIndex(item.dataset.end || item.dataset.start) + 1);
    if (end <= start) continue;
    let lane = bounds.findIndex(value => value <= start);
    if (lane < 0) lane = bounds.length;
    bounds[lane] = end;
    const mark = document.createElement('span');
    mark.className = 'chart-mark ' + item.className;
    const label = item.querySelector('.row-name').cloneNode(true);
    label.className = 'chart-label ' + item.className;
    if (ongoing) label.classList.add('ongoing');
    const date = item.querySelector('.row-date').cloneNode(true);
    label.append(date);
    const leader = document.createElement('span');
    leader.className = 'chart-leader';
    label.title = label.textContent.replace('↘', '').trim();
    for (const el of [mark, leader]) el.setAttribute('aria-hidden', 'true');
    const entry = document.createElement('div');
    entry.className = 'chart-entry';
    entry.append(leader, mark, label);
    chart.append(entry);
    entries.push({start, end, lane, mark, label, leader});
  }
  const axis = document.createElement('div');
  axis.className = 'chart-axis';
  chart.prepend(axis);

  function layout() {
    const width = chart.clientWidth;
    if (!width) return;
    const earlyShare = Math.min(33, Math.max(22, 22000 / width));
    chapter.style.setProperty('--early-share', earlyShare + '%');
    const sides = [[], []];
    const rows = [];
    const gap = 10;
    const step = Math.max(...entries.map(entry => entry.label.offsetHeight)) + gap;
    for (const [index, entry] of entries.entries()) {
      const x = position(entry.start, earlyShare);
      entry.mark.style.left = entry.leader.style.left = x + '%';
      entry.mark.style.width = (position(entry.end, earlyShare) - x) + '%';
      const anchor = width * x / 100;
      const w = entry.label.offsetWidth;
      const left = Math.min(width - w, Math.max(0, anchor - 8));
      const choices = sides.map(levels => {
        const available = levels.findIndex(right => right + gap <= left);
        return available < 0 ? levels.length : available;
      });
      let side = choices[0] === choices[1] ? index % 2 : Number(choices[1] < choices[0]);
      // For a shared start month, route the upper lane up and the lower lane down.
      if (entries[index + 1]?.start === entry.start) side = 0;
      if (entries[index - 1]?.start === entry.start) side = 1;
      const level = choices[side];
      sides[side][level] = left + w;
      rows.push({side, level, left});
    }
    const axisY = sides[0].length * step + 14;
    const trackHeight = Math.max(1, bounds.length) * 8;
    axis.style.top = axisY + 'px';
    axis.style.height = trackHeight + 'px';
    chart.style.height = axisY + trackHeight + 14 + sides[1].length * step + 'px';
    entries.forEach(({lane, label, mark, leader}, i) => {
      const {side, level, left} = rows[i];
      const y = axisY + lane * 8 + 3;
      const labelY = side ? axisY + trackHeight + 14 + level * step : axisY - 14 - level * step - label.offsetHeight;
      const tip = side ? labelY : labelY + label.offsetHeight;
      Object.assign(label.style, {left:left + 'px', top:labelY + 'px'});
      mark.style.top = y + 'px';
      Object.assign(leader.style, {top:Math.min(tip,y) + 'px', height:Math.abs(y-tip) + 'px'});
    });
  }
  const observer = new ResizeObserver(layout);
  observer.observe(chapter);
  document.fonts.ready.then(layout);
  layout();
  timeline.classList.add('plotted');
}
initTimeline();

function renderPixelEdge(shore) {
  const maskUrl = 'url(#pixel-shore-mask)';
  if (!CSS.supports('mask-image', maskUrl) && !CSS.supports('-webkit-mask-image', maskUrl)) return;
  const footer = shore.parentElement;
  const mask = document.querySelector('#pixel-shore-mask');
  const [footerArea, silhouette, particles] = mask.children;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const phase = Math.random() * Math.PI * 2;
  const cells = [];
  let timer, visible = false, time = 0, last = 0;

  function rectangle(x, y, width, height) {
    return `M${x} ${y}h${width}v${height}H${x}Z`;
  }
  function setup() {
    const {width, height} = shore.getBoundingClientRect();
    if (!width || !height) return;
    const footerHeight = footer.getBoundingClientRect().height;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const pitch = width < 600 ? 5 : 7;
    const spread = height * .19;
    const path = [];
    const dots = document.createDocumentFragment();
    cells.length = 0;
    for (let x = 0; x < width; x += pitch) {
      const u = x / width;
      const contour = height * (.50 + .13 * Math.sin(u * 12 + phase)
        + .095 * Math.sin(u * 21 - phase) + .036 * Math.sin(x / 29 + phase));
      const solid = Math.min(Math.ceil((contour + spread) / pitch) * pitch, height);
      if (solid < height) path.push(rectangle(x, solid, pitch, height - solid + 1));
      for (let y = Math.max(0, solid - Math.ceil(2.75 * spread / pitch) * pitch); y < solid; y += pitch) {
        const depth = (y + pitch / 2 - contour) / spread;
        const density = Math.max(0, Math.min(1, (depth + 1.55) / 2.55));
        if (Math.random() > density ** 1.25) continue;
        const edgeSize = Math.min(pitch, pitch * (.12 + density ** 1.6 * (1 + Math.random() * .55)));
        const pixels = Math.round(edgeSize * scale);
        if (pixels < 1) continue;
        const size = pixels / scale;
        const left = Math.round((x + pitch / 2) * scale - pixels / 2) / scale;
        const top = Math.round((y + pitch / 2) * scale - pixels / 2) / scale;
        if (density > .85 || Math.random() > .46) {
          path.push(rectangle(left, top, size, size));
        } else {
          const node = document.createElementNS(mask.namespaceURI, 'rect');
          node.setAttribute('x', left);
          node.setAttribute('y', top);
          node.setAttribute('width', size);
          node.setAttribute('height', size);
          dots.append(node);
          cells.push({node, from:Math.random(), to:Math.random(),
            start:-Math.random() * 2, duration:2 + Math.random() * 3});
        }
      }
    }
    // The mask only defines geometry. The timeline and footer supply the visible colors.
    mask.setAttribute('width', width);
    mask.setAttribute('height', footerHeight);
    footerArea.setAttribute('y', height);
    footerArea.setAttribute('width', width);
    footerArea.setAttribute('height', footerHeight - height);
    silhouette.setAttribute('d', path.join(''));
    particles.replaceChildren(dots);
    draw();
    footer.dataset.pixelEdge = '';
  }
  function draw() {
    for (const cell of cells) {
      let t = (time - cell.start) / cell.duration;
      if (t >= 1) {
        cell.from = cell.to;
        cell.to = Math.random();
        cell.start = time;
        cell.duration = 2 + Math.random() * 4;
        t = 0;
      }
      const blend = t * t * (3 - 2 * t);
      cell.node.setAttribute('opacity', cell.from + (cell.to - cell.from) * blend);
    }
  }
  function tick() {
    const now = performance.now();
    time += Math.min(.3, (now - last) / 1000);
    last = now;
    draw();
    timer = setTimeout(tick, 100);
  }
  function sync() {
    clearTimeout(timer);
    last = performance.now();
    if (visible && !reduced.matches && !document.hidden) tick();
  }
  setup();
  new ResizeObserver(setup).observe(footer);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(shore);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
}
renderPixelEdge(document.querySelector('.pixel-shore'));

if ('IntersectionObserver' in window) {
  // Match the overscroll background without changing the surface behind the pixel mask.
  new IntersectionObserver(([entry]) => {
    document.documentElement.classList.toggle('footer-visible', entry.isIntersecting);
  }).observe(document.querySelector('footer'));
}

const certificateDialog = document.getElementById('certificate-dialog');
const certificateButton = document.querySelector('.certificate-open');
certificateButton.addEventListener('click', () => {
  certificateDialog.querySelectorAll('img[data-src]').forEach(image => {
    image.src = image.dataset.src;
    image.removeAttribute('data-src');
  });
  certificateDialog.showModal();
  certificateDialog.querySelector('.certificate-pages').scrollTop = 0;
});
certificateDialog.addEventListener('click', event => {
  if (event.target === certificateDialog) certificateDialog.close();
});
