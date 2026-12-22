// Small progressive-enhancement layer. The page is fully readable without it.
const root = document.documentElement;
const $ = <T extends Element>(s: string, c: ParentNode = document) => c.querySelector<T>(s);
const $$ = <T extends Element>(s: string, c: ParentNode = document) => [...c.querySelectorAll<T>(s)];

// Theme
$('#theme-toggle')?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  localStorage.setItem('theme', next);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#0b0f14' : '#f6f8f7');
});

// Mobile menu: focus is trapped inside the header (logo, links, buttons) while open; Escape / link click / outside tap close it
// and focus returns to the menu button.
const menu = $('#menu'), burger = $<HTMLButtonElement>('#menu-toggle'), header = $('.nav');
const isOpen = () => !!menu?.classList.contains('open');
const trapItems = (): HTMLElement[] => $$<HTMLElement>('a[href], button', header!).filter((el) => !el.hidden && el.getClientRects().length > 0);
const setMenu = (open: boolean, restoreFocus = false) => {
  menu?.classList.toggle('open', open);
  burger?.setAttribute('aria-expanded', String(open));
  burger?.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  // the menu is still visibility:hidden for the first frame of its transition, so focus on the next frame
  if (open) requestAnimationFrame(() => setTimeout(() => $<HTMLAnchorElement>('a', menu!)?.focus(), 30));
  else if (restoreFocus) burger?.focus();
};
burger?.addEventListener('click', () => setMenu(!isOpen(), true));
menu?.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) setMenu(false); });
document.addEventListener('pointerdown', (e) => { if (isOpen() && !(e.target as Element).closest('.nav')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (!isOpen()) return;
  if (e.key === 'Escape') { setMenu(false, true); return; }
  if (e.key !== 'Tab') return;
  const items = trapItems(), first = items[0], last = items[items.length - 1];
  if (!header!.contains(document.activeElement)) { e.preventDefault(); first.focus(); return; }
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

// Active section in nav
const links = $$<HTMLAnchorElement>('[data-nav]');
const io = new IntersectionObserver((entries) => {
  for (const en of entries) if (en.isIntersecting) links.forEach((a) => a.setAttribute('aria-current', String(a.dataset.nav === en.target.id)));
}, { rootMargin: '-45% 0px -50% 0px' });
links.forEach((a) => { const s = document.getElementById(a.dataset.nav!); if (s) io.observe(s); });

// Click-to-load intro video (nothing downloaded until the visitor asks).
// While it plays and its card scrolls out of view, it floats bottom-right as a mini player (close / back-to-card buttons).
$$<HTMLElement>('[data-video]').forEach((box) => {
  const stage = $('.stage', box) as HTMLElement | null;
  if (!stage) return;
  $('.play', box)?.addEventListener('click', () => {
    const v = document.createElement('video');
    v.controls = true; v.playsInline = true; v.preload = 'metadata';
    if (box.dataset.poster) v.poster = box.dataset.poster;
    v.setAttribute('aria-label', 'Mostafa Anter introduction');
    v.innerHTML = `<source src="${box.dataset.webm}" type="video/webm; codecs=vp9,opus"><source src="${box.dataset.mp4}" type="video/mp4"><track kind="captions" srclang="en" label="English" src="${box.dataset.captions}" default>`;
    stage.replaceChildren(v);

    const bar = document.createElement('div');
    bar.className = 'mini-bar';
    bar.innerHTML = '<button type="button" data-back aria-label="Back to the video section"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></button><button type="button" data-pip aria-label="Open in picture-in-picture window"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="5" rx="1" fill="currentColor"/></svg></button><button type="button" data-close aria-label="Close mini player"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
    stage.prepend(bar);

    // Native picture-in-picture when the visitor scrolls away while playing. Browsers only allow it right after a click/tap
    // (a few seconds), so if it is refused we fall back to the in-page mini player. The PiP button gives a guaranteed manual way.
    const canPip = 'pictureInPictureEnabled' in document && document.pictureInPictureEnabled;
    const pipBtn = $('[data-pip]', bar) as HTMLElement | null;
    if (!canPip && pipBtn) pipBtn.hidden = true;
    let visible = true, dismissed = false, autoPip = false;
    const sync = () => {
      const mini = !visible && !dismissed && !v.ended && document.pictureInPictureElement !== v;
      // GSAP leaves translate(0,0) on the reveal wrapper; any transform would trap position:fixed inside the card
      if (mini) (box.closest('[data-reveal]') as HTMLElement | null)?.style.setProperty('transform', 'none');
      stage.classList.toggle('mini', mini);
    };
    const tryPip = () => {
      if (!canPip || v.paused || v.ended || document.pictureInPictureElement) return sync();
      v.requestPictureInPicture().then(() => { autoPip = true; sync(); }).catch(() => sync());
    };
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) {
        dismissed = false;
        if (autoPip && document.pictureInPictureElement === v) void document.exitPictureInPicture().catch(() => {});
        autoPip = false;
        return sync();
      }
      tryPip();
    }, { threshold: 0.2 }).observe(box);
    v.addEventListener('ended', sync);
    v.addEventListener('play', sync);
    v.addEventListener('enterpictureinpicture', sync);
    v.addEventListener('leavepictureinpicture', () => { autoPip = false; sync(); });
    // Chrome/Edge can also pop the video out by itself when the visitor switches tab or app
    try { navigator.mediaSession.setActionHandler('enterpictureinpicture' as MediaSessionAction, () => { void v.requestPictureInPicture().catch(() => {}); }); } catch { /* not supported */ }
    pipBtn?.addEventListener('click', () => { void v.requestPictureInPicture().then(() => { autoPip = false; }).catch(() => {}); });
    $('[data-close]', bar)?.addEventListener('click', () => { v.pause(); dismissed = true; sync(); });
    $('[data-back]', bar)?.addEventListener('click', () => { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stage.classList.contains('mini')) { v.pause(); dismissed = true; sync(); } });

    v.focus();
    void v.play().catch(() => { /* user can press play */ }); // started by the visitor's click, not autoplay
  }, { once: true });
});

// Projects: filter + show more
const items = $$<HTMLElement>('#project-grid > .item');
const more = $<HTMLButtonElement>('#project-more');
const LIMIT = 9;
let group = 'all', expanded = false;
function renderProjects() {
  const match = items.filter((i) => group === 'all' || i.dataset.group === group);
  items.forEach((i) => { i.hidden = true; });
  match.forEach((i, n) => { i.hidden = !expanded && n >= LIMIT; });
  if (more) {
    more.parentElement!.hidden = match.length <= LIMIT;
    more.textContent = expanded ? 'Show fewer' : `Show all ${match.length} projects`;
    more.setAttribute('aria-expanded', String(expanded));
  }
}
$$<HTMLButtonElement>('[data-filter]').forEach((b) => b.addEventListener('click', () => {
  group = b.dataset.filter!; expanded = false;
  $$('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  renderProjects();
}));
more?.addEventListener('click', () => { expanded = !expanded; renderProjects(); });
renderProjects();

// Certificates: filter + lightbox
$$<HTMLButtonElement>('[data-cert-filter]').forEach((b) => b.addEventListener('click', () => {
  const c = b.dataset.certFilter!;
  $$('[data-cert-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  $$<HTMLElement>('.cert').forEach((el) => { el.hidden = c !== 'All' && el.dataset.cat !== c; });
}));
const dlg = $<HTMLDialogElement>('#lightbox');
const dImg = $<HTMLImageElement>('#lightbox-img'), dCap = $('#lightbox-cap');
let lastTrigger: HTMLElement | null = null;
$$<HTMLButtonElement>('[data-lightbox]').forEach((b) => b.addEventListener('click', () => {
  lastTrigger = b;
  const base = b.dataset.lightbox!;
  dImg!.src = `${base}.webp`; dImg!.alt = `${b.dataset.title} certificate`;
  dCap!.textContent = b.dataset.title ?? '';
  dlg?.showModal();
}));
dlg?.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
dlg?.addEventListener('close', () => lastTrigger?.focus());

// Scroll progress line (not animation: kept for everyone)
const bar = $<HTMLElement>('#progress');
const prog = () => { const h = root.scrollHeight - innerHeight; if (bar) bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`; };
addEventListener('scroll', prog, { passive: true }); addEventListener('resize', prog); prog();

// Tell the motion layer when a modal opens so smooth-scroll pauses behind it
dlg?.addEventListener('toggle', () => window.dispatchEvent(new CustomEvent(dlg.open ? 'modal:open' : 'modal:close')));


// Copy email (clipboard API with a textarea fallback) + visible and spoken confirmation
const copyBtn = $<HTMLButtonElement>('#copy-email');
copyBtn?.addEventListener('click', async () => {
  const email = copyBtn.dataset.email!, label = $('[data-label]', copyBtn)!, status = $('#copy-status');
  let ok = false;
  try { await navigator.clipboard.writeText(email); ok = true; } catch {
    const t = Object.assign(document.createElement('textarea'), { value: email });
    t.style.position = 'fixed'; t.style.opacity = '0'; document.body.append(t); t.select();
    try { ok = document.execCommand('copy'); } catch { /* ignore */ } t.remove();
  }
  const msg = ok ? 'Copied ✓' : 'Press Ctrl/Cmd+C to copy';
  label.textContent = msg; if (status) status.textContent = ok ? 'Email address copied to clipboard' : 'Copy failed';
  setTimeout(() => { label.textContent = 'Copy email'; if (status) status.textContent = ''; }, 2200);
});

// Contact form (rendered only when a Web3Forms key is configured). Posts as JSON; falls back to a normal form POST without JS.
const form = $<HTMLFormElement>('#contact-form');
form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const status = $('#cf-status')!, btn = $<HTMLButtonElement>('button[type=submit]', form)!;
  if (!form.reportValidity()) return;
  btn.disabled = true; status.classList.remove('err'); status.textContent = 'Sending…';
  try {
    const res = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const data = await res.json();
    if (data.success) { status.textContent = 'Thanks! Your message was sent.'; form.reset(); } else throw new Error(data.message || 'failed');
  } catch { status.classList.add('err'); status.textContent = 'Sorry, that did not send. Please email me directly.'; }
  btn.disabled = false;
});

export {};
