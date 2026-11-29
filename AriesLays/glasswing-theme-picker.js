const wings = [
  { id: 'rose', shape: 'forewing', label: 'Rose, peony and peach', start: 340, end: 395 },
  { id: 'sky', shape: 'forewing', label: 'Sky, periwinkle and lavender', start: 195, end: 285, right: true },
  { id: 'honey', shape: 'hindwing', label: 'Chamomile, honey and matcha', start: 50, end: 140 },
  { id: 'sage', shape: 'hindwing', label: 'Sage, lilac and orchid', start: 155, end: 325, right: true }
];
const art = new URL('images/glasswing-interface.svg', import.meta.url).href;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = n => Math.min(1, Math.max(0, n));
const blend = (a, b, t) => a + (b - a) * t;

class GlasswingThemePicker extends HTMLElement {
  connectedCallback() {
    if (this.querySelector('button')) return;
    this.innerHTML = `
      <button type="button" class="utility-trigger theme-trigger" aria-expanded="false" aria-controls="glasswing-flight">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.26" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 13C9 9 5 4 2.8 6.2c-1.6 1.9.8 6.4 3.2 7.3-2.3 1.1-3.1 3.1-2 4.5 1.5 2.1 5.6-.3 8-5Zm0 0c3-4 7-9 9.2-6.8 1.6 1.9-.8 6.4-3.2 7.3 2.3 1.1 3.1 3.1 2 4.5-1.5 2.1-5.6-.3-8-5Zm0-1.8v5.1m0-5.1-2.2-3.5m2.2 3.5 2.2-3.5"/>
        </svg>
        <span>Theme</span><i class="theme-live-dot" aria-hidden="true"></i>
      </button>
      <dialog class="glasswing-flight" id="glasswing-flight" aria-label="Glasswing theme selector" aria-describedby="glasswing-guidance">
        <p class="utility-sr" id="glasswing-guidance">Glide across the wings to preview and release to choose. With a keyboard, Tab to a wing and use the arrow keys to preview, then press Enter to choose. The center chooses a surprise. Escape cancels. O restores the original palette.</p>
        <div class="glasswing-flyer">
          <svg viewBox="0 0 336 224" aria-label="Glasswing colors" role="group">
            <g class="glasswing-left"><use href="${art}#left-wings" aria-hidden="true"/></g>
            <g class="glasswing-right"><use href="${art}#right-wings" aria-hidden="true"/></g>
            <use href="${art}#glasswing-body" aria-hidden="true"/>
            ${wings.map(wing => `<use class="wing-target" data-wing="${wing.id}" href="${art}#${wing.shape}"
              ${wing.right ? 'transform="translate(336 0) scale(-1 1)"' : ''}
              tabindex="0" role="button" aria-label="${wing.label}"/>`).join('')}
            <ellipse class="wing-target" data-wing="surprise" cx="168" cy="126" rx="17" ry="30" tabindex="0" role="button" aria-label="Surprise Bloom"/>
          </svg>
        </div>
        <button type="button" class="glasswing-original">Original palette</button>
        <p class="utility-sr" role="status"></p>
      </dialog>
      <p class="utility-sr theme-result" role="status"></p>`;

    const trigger = this.querySelector('.theme-trigger');
    const icon = trigger.querySelector('svg');
    const dialog = this.querySelector('dialog');
    const flyer = this.querySelector('.glasswing-flyer');
    const status = dialog.querySelector('[role=status]');
    const result = this.querySelector('.theme-result');
    const theme = window.arieslaysTheme;
    let state = '', flight = 0, previewFrame = 0, pointer = null;
    let bounds, active, pending, keyboardHue;
    let position;

    const center = () => ({ x: dialog.clientWidth / 2, y: dialog.clientHeight / 2, scale: 1, bank: 0 });
    function dock() {
      const r = icon.getBoundingClientRect();
      const mid = center();
      // The mobile toolbar scrolls with the page. If it leaves the viewport, fly through
      // the same edge in its direction and let the last part of the trip clip naturally.
      return { x: r.left + r.width / 2,
        y: Math.min(mid.y * 2 + 36, Math.max(-36, r.top + r.height / 2)),
        scale: r.width / flyer.offsetWidth, bank: 0 };
    }
    function pose(next, flap = 0) {
      position = next;
      flyer.style.transform = `translate(${next.x}px,${next.y}px) translate(-50%,-50%) rotate(${next.bank}deg) scale(${next.scale})`;
      flyer.style.setProperty('--left-fold', String(1 - flap * .44));
      flyer.style.setProperty('--right-fold', String(1 - flap * .61));
    }
    function glide(opening, finish) {
      cancelAnimationFrame(flight);
      const from = position || dock();
      const length = opening ? 740 : 655;
      let started;
      function step(now) {
        started ??= now;
        const t = reduced.matches ? 1 : clamp((now - started) / length);
        const path = t * t * (3 - 2 * t);
        const dest = opening ? center() : dock();
        const arc = Math.sin(Math.PI * path);
        const swing = Math.sin(Math.PI * 2 * path);
        pose({
          x: blend(from.x, dest.x, path) + arc * (opening ? -22 : -34),
          y: blend(from.y, dest.y, path) + arc * Math.min(89, dialog.clientHeight * .14),
          scale: blend(from.scale, dest.scale, path),
          bank: blend(from.bank, dest.bank, path) + swing * (opening ? -17 : 13)
        }, Math.sin(t * Math.PI * (opening ? 4.5 : 4)) ** 2 * Math.sin(Math.PI * t));
        if (t < 1) flight = requestAnimationFrame(step);
        else { flight = 0; finish(); }
      }
      step(performance.now());
    }
    function measure() {
      bounds = new Map([...dialog.querySelectorAll('.wing-target')].map(node => [node, node.getBoundingClientRect()]));
    }
    function clearPreview(revert) {
      cancelAnimationFrame(previewFrame);
      previewFrame = 0;
      pending = null;
      active?.removeAttribute('data-active');
      active = null;
      if (revert) theme.revert();
    }
    function preview(target, value, speak = false) {
      if (target !== active) {
        active?.removeAttribute('data-active');
        target?.setAttribute('data-active', '');
        active = target;
      }
      pending = { value, speak };
      if (previewFrame) return;
      previewFrame = requestAnimationFrame(() => {
        previewFrame = 0;
        if (pending.value == null) theme.revert();
        else {
          theme.preview(pending.value);
          if (pending.speak) status.textContent = `Previewing hue ${theme.current.hue} degrees.`;
        }
      });
    }
    const finishClose = () => {
      dialog.close();
      dialog.removeAttribute('data-state');
      this.removeAttribute('data-released');
      trigger.setAttribute('aria-expanded', 'false');
      position = null;
      state = '';
      trigger.focus({ preventScroll: true });
    };
    function close(selection) {
      if (!state || state === 'returning') return;
      state = 'returning';
      dialog.dataset.state = state;
      const id = pointer;
      pointer = null;
      if (id !== null && dialog.hasPointerCapture(id)) dialog.releasePointerCapture(id);
      clearPreview(selection === undefined);
      if (selection === null) {
        theme.reset();
        result.textContent = 'Original palette restored.';
      } else if (selection !== undefined) {
        theme.lock(selection);
        result.textContent = `Hue ${theme.locked.hue} degrees selected.`;
      }
      if (document.hidden) {
        cancelAnimationFrame(flight);
        finishClose();
      } else glide(false, finishClose);
    }
    trigger.addEventListener('click', () => {
      if (state) return;
      this.closest('.site-utilities').dispatchEvent(new CustomEvent('arieslays-utility-open', { detail: 'theme' }));
      state = 'leaving';
      dialog.dataset.state = state;
      dialog.showModal();
      trigger.setAttribute('aria-expanded', 'true');
      pose(dock());
      this.setAttribute('data-released','');
      dialog.focus({ preventScroll: true });
      glide(true, () => {
        state = 'floating';
        dialog.dataset.state = state;
        measure();
      });
    });
    function hit(event) {
      const node = document.elementFromPoint(event.clientX,event.clientY)?.closest('.wing-target');
      return node && dialog.contains(node) ? node : null;
    }
    function hue(target, event) {
      const wing = wings.find(item => item.id === target?.dataset.wing);
      if (!wing) return null;
      const rect = bounds.get(target);
      const x = clamp((event.clientX - rect.left) / rect.width);
      const y = clamp((event.clientY - rect.top) / rect.height);
      return blend(wing.start, wing.end, clamp((wing.right ? 1 - x : x) * 1.16 + y * .16 - .16));
    }
    const surprise = () => (theme.locked.hue ?? Math.random() * 360) + 35 + Math.random() * 290;
    dialog.addEventListener('pointerdown', event => {
      if (event.target.closest('button') || !event.isPrimary || event.button !== 0 || state !== 'floating') return;
      const target = hit(event);
      if (!target) { close(); return; }
      event.preventDefault();
      pointer = event.pointerId;
      dialog.setPointerCapture(pointer);
      preview(target, hue(target,event));
    });
    dialog.addEventListener('pointermove', event => {
      if (state !== 'floating' || !event.isPrimary || (pointer === null && event.pointerType === 'touch')) return;
      const target = hit(event);
      preview(target, hue(target,event));
    });
    dialog.addEventListener('pointerup', event => {
      if (pointer !== event.pointerId) return;
      const target = hit(event);
      close(target?.dataset.wing === 'surprise' ? surprise() : hue(target,event) ?? undefined);
    });
    function interrupted() { if (pointer !== null) close(); }
    dialog.addEventListener('pointercancel', interrupted);
    dialog.addEventListener('lostpointercapture', interrupted);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('focusin', event => {
      const wing = wings.find(item => item.id === event.target.dataset.wing);
      keyboardHue = wing ? (wing.start + wing.end) / 2 : null;
      if (state === 'floating' && event.target.classList.contains('wing-target')) preview(event.target, keyboardHue, Boolean(wing));
    });
    dialog.addEventListener('keydown', event => {
      if (event.key.toLowerCase() === 'o' && !event.ctrlKey && !event.altKey && !event.metaKey) { event.preventDefault(); close(null); return; }
      const target = event.target.closest('.wing-target');
      if (!target || state !== 'floating') return;
      const wing = wings.find(item => item.id === target.dataset.wing);
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        close(wing ? keyboardHue : surprise());
      } else if (wing && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) {
        event.preventDefault();
        const delta = ['ArrowLeft','ArrowDown'].includes(event.key) ? -5 : 5;
        keyboardHue = event.key === 'Home' ? wing.start : event.key === 'End' ? wing.end
          : Math.min(wing.end, Math.max(wing.start, keyboardHue + delta));
        preview(target, keyboardHue, true);
      }
    });
    dialog.querySelector('button').addEventListener('click', () => close(null));
    dialog.addEventListener('click', event => {
      const target = event.target.closest('.wing-target');
      if (state === 'floating' && target && event.detail === 0) {
        const wing = wings.find(item => item.id === target.dataset.wing);
        close(wing ? (wing.start + wing.end) / 2 : surprise());
      }
    });
    new ResizeObserver(() => {
      if (state === 'floating') { pose(center()); measure(); }
    }).observe(dialog);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden || !state) return;
      if (state === 'returning') { cancelAnimationFrame(flight); finishClose(); }
      else close();
    });
  }
}

customElements.define('glasswing-theme-picker', GlasswingThemePicker);
