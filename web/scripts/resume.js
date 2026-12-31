function initResume(link) {
  if (!window.HTMLDialogElement || !link) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'resume-dialog';
  dialog.setAttribute('aria-labelledby', 'resume-title');
  dialog.innerHTML = `
    <header>
      <h2 id="resume-title">이력서</h2>
      <a target="_blank" rel="noopener noreferrer" aria-label="이력서 PDF 원본 새 탭에서 열기">원본 열기 ↗</a>
      <form method="dialog"><button aria-label="닫기" autofocus>
        <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m3 3 12 12M15 3 3 15"/></svg>
      </button></form>
    </header>
    <div class="resume-page" tabindex="0" role="region" aria-label="이력서 미리보기. 클릭하거나 두 번 탭하면 확대 또는 축소합니다. 키보드에서는 Enter를 누르세요.">
      <img draggable="false" alt="유승준 이력서 1페이지. 본문과 링크는 원본 열기에서 확인할 수 있습니다." width="1800" height="2546">
      <p hidden>미리보기를 불러오지 못했습니다. 원본 열기를 이용해 주세요.</p>
    </div>`;
  document.body.append(dialog);
  const page = dialog.querySelector('.resume-page');
  const image = page.querySelector('img');
  dialog.querySelector('a').href = link.href;
  link.setAttribute('aria-label', '이력서 PDF 미리보기');
  link.setAttribute('aria-haspopup', 'dialog');

  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (!image.src) image.src = link.dataset.src;
    dialog.showModal();
    page.scrollTo(0, 0);
  });
  image.addEventListener('error', () => {
    image.hidden = true;
    page.querySelector('p').hidden = false;
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  initResumeZoom(dialog, page, image);
}

function initResumeZoom(dialog, page, image) {
  let scale = 1;
  let pinch, tap, lastTap, drag;

  // The dialog itself can grow on small screens. Keep the same document point under the gesture.
  function anchor(x, y) {
    const rect = image.getBoundingClientRect();
    return { x:(x - rect.left) / rect.width, y:(y - rect.top) / rect.height };
  }
  function zoomTo(next, x, y, point = anchor(x, y)) {
    scale = Math.max(1, Math.min(4, next));
    image.style.width = scale * 100 + '%';
    page.classList.toggle('is-zoomed', scale > 1);
    const rect = page.getBoundingClientRect();
    page.scrollTo(point.x * image.width - (x - rect.left), point.y * image.height - (y - rect.top));
  }
  function toggleZoom(x, y) {
    zoomTo(scale > 1 ? 1 : Math.max(1.6, 850 / page.clientWidth), x, y);
  }
  page.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || image.hidden) return;
    event.preventDefault();
    const rect = page.getBoundingClientRect();
    toggleZoom(rect.left + rect.width / 2, rect.top + rect.height / 2);
  });

  image.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    drag = { x:event.clientX, y:event.clientY, left:page.scrollLeft, top:page.scrollTop };
    image.setPointerCapture(event.pointerId);
  });
  image.addEventListener('pointermove', event => {
    if (!drag || !image.hasPointerCapture(event.pointerId)) return;
    const dx = drag.x - event.clientX;
    const dy = drag.y - event.clientY;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    page.classList.add('is-dragging');
    page.scrollTo(drag.left + dx, drag.top + dy);
  });
  image.addEventListener('pointerup', event => {
    if (drag && !drag.moved && event.pointerType !== 'touch') toggleZoom(event.clientX, event.clientY);
  });
  image.addEventListener('lostpointercapture', () => {
    page.classList.remove('is-dragging');
    drag = null;
  });

  function fingers([a, b]) {
    return {
      x:(a.clientX + b.clientX) / 2, y:(a.clientY + b.clientY) / 2,
      distance:Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    };
  }
  image.addEventListener('touchstart', event => {
    const touches = event.touches;
    if (touches.length === 1) {
      tap = { x:touches[0].clientX, y:touches[0].clientY, time:event.timeStamp };
      return;
    }
    tap = lastTap = null;
    const {x, y, distance} = fingers(touches);
    pinch = { point:anchor(x, y), ratio:scale / Math.max(1, distance) };
  }, { passive:true });
  image.addEventListener('touchmove', event => {
    const touches = event.touches;
    if (tap && Math.hypot(touches[0].clientX - tap.x, touches[0].clientY - tap.y) > 10) tap = lastTap = null;
    if (!pinch || touches.length !== 2) return;
    if (event.cancelable) event.preventDefault();
    const {x, y, distance} = fingers(touches);
    zoomTo(distance * pinch.ratio, x, y, pinch.point);
  }, { passive:false });
  image.addEventListener('touchend', event => {
    pinch = null;
    if (!tap || event.touches.length) return;
    if (event.timeStamp - tap.time > 300) lastTap = null;
    else if (lastTap && tap.time - lastTap.time < 330 && Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) < 30) {
      toggleZoom(tap.x, tap.y);
      lastTap = null;
    } else lastTap = tap;
    tap = null;
  });
  image.addEventListener('touchcancel', () => { tap = lastTap = pinch = null; });
  dialog.addEventListener('close', () => {
    scale = 1;
    tap = lastTap = pinch = drag = null;
    image.style.removeProperty('width');
    page.classList.remove('is-zoomed', 'is-dragging');
  });
}
initResume(document.querySelector('.resume'));
