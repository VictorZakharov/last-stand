// Keep thumbnails under the full images during decode. Moving the row as one lets the next
// shot follow the pointer, including a slow drag that comes back to its starting place.
export function installGallery(): void {
  const gallery = document.querySelector<HTMLDialogElement>('#gallery')!;
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('.shots button')];
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => gallery.querySelector<T>(selector)!;
  const slides = get('.slides');
  const previous = get<HTMLButtonElement>('.previous');
  const next = get<HTMLButtonElement>('.next');
  const fullscreen = get<HTMLButtonElement>('.fullscreen');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let closing = false;
  let ownsFullscreen = false;
  let drag: PointerEvent | undefined;
  const thumbs = buttons.map(button => button.querySelector('img')!);
  const images = thumbs.map((thumb, i) => {
    const slide = document.createElement('div');
    const image = new Image();
    image.draggable = false;
    image.alt = thumb.alt;
    slide.append(image);
    slides.append(slide);
    buttons[i].onclick = () => open(i);
    return image;
  });

  function load(index: number): void {
    const image = images[index];
    if (!image || image.hasAttribute('src')) return;
    const thumb = thumbs[index];
    image.style.backgroundImage = `url("${thumb.src}")`;
    image.onerror = () => {
      image.onerror = null;
      image.src = thumb.src;
    };
    image.src = thumb.dataset.full ?? thumb.src;
  }

  function move(offset = 0): void {
    slides.style.transform = `translate3d(calc(${-active * 100}% + ${offset}px), 0, 0)`;
  }

  function show(index: number): void {
    if (closing) return;
    active = Math.max(0, Math.min(images.length - 1, index));
    load(active);
    move();
    images.forEach((image, i) => image.setAttribute('aria-hidden', String(active !== i)));
    previous.disabled = active === 0;
    next.disabled = active === images.length - 1;
    get('.paging').textContent = `${active + 1} / ${images.length}`;
    get('p').textContent = thumbs[active].alt;
  }

  // Both ends use the actual displayed rectangles, including the letterboxing on a phone.
  function zoom(out: boolean): Animation | undefined {
    if (reduce.matches) return;
    const from = thumbs[active].getBoundingClientRect();
    const image = images[active];
    const to = image.getBoundingClientRect();
    const x = from.left + from.width / 2 - (to.left + to.width / 2);
    const y = from.top + from.height / 2 - (to.top + to.height / 2);
    const small = `translate(${x}px,${y}px) scale(${from.width / to.width})`;
    const options = { duration: 300, easing: 'cubic-bezier(0, 0, .2, 1)' };
    gallery.animate({ opacity: out ? [1, 0] : [0, 1] }, options);
    return image.animate({ transform: out ? ['none', small] : [small, 'none'] }, options);
  }

  function open(index: number): void {
    show(index);
    gallery.showModal();
    zoom(false);
  }

  async function close(): Promise<void> {
    if (closing || !gallery.open) return;
    closing = true;
    drag = undefined;
    slides.classList.remove('dragging');
    if (ownsFullscreen && document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    // A swipe can select a different thumbnail, offscreen on a phone.
    buttons[active].scrollIntoView({ block: 'nearest', behavior: 'instant' });
    slides.getAnimations().forEach(animation => animation.finish());
    images[active].getAnimations().forEach(animation => animation.finish());
    const animation = zoom(true);
    if (animation) await animation.finished.catch(() => {});
    gallery.close();
    buttons[active].focus({ preventScroll: true });
    closing = false;
  }

  get('.close').onclick = close;
  gallery.oncancel = event => { event.preventDefault(); void close(); };
  previous.onclick = () => show(active - 1);
  next.onclick = () => show(active + 1);
  gallery.onkeydown = event => {
    if (event.key === 'ArrowLeft') show(active - 1);
    if (event.key === 'ArrowRight') show(active + 1);
  };
  slides.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || closing) return;
    drag = event;
    slides.setPointerCapture(event.pointerId);
    slides.classList.add('dragging');
  };
  slides.onpointermove = event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    let dx = event.clientX - drag.clientX;
    if (Math.abs(dx) < Math.abs(event.clientY - drag.clientY)) return;
    const target = active - Math.sign(dx);
    if (!images[target]) dx /= 1 + Math.abs(dx) / slides.clientWidth;
    else load(target);
    move(dx);
  };
  slides.onpointerup = event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.clientX;
    const dy = event.clientY - drag.clientY;
    const fast = event.timeStamp - drag.timeStamp < 250;
    const swipe = Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > (fast ? 20 : slides.clientWidth / 2);
    const outside = !(drag.target instanceof HTMLImageElement) && Math.hypot(dx, dy) < 6;
    drag = undefined;
    slides.classList.remove('dragging');
    show(swipe ? active - Math.sign(dx) : active);
    if (outside) void close();
  };
  slides.onlostpointercapture = () => {
    if (!drag) return;
    drag = undefined;
    slides.classList.remove('dragging');
    move();
  };

  // Modal dialogs are already in the top layer. Fullscreen the containing document.
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        ownsFullscreen = true;
      }
    } catch {
      fullscreen.hidden = true;
    }
  };
  document.addEventListener('fullscreenchange', () => {
    const full = !!document.fullscreenElement;
    if (!full) ownsFullscreen = false;
    fullscreen.ariaLabel = full ? 'Exit fullscreen' : 'Enter fullscreen';
    fullscreen.querySelector('use')!.setAttribute('href', full ? '#restore' : '#expand');
  });
}
