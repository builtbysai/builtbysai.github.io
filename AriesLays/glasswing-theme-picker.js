const wings = [
  { id: 'rose', shape: 'forewing', label: 'Rose, peony and peach', name: 'Petal', start: 340, end: 395 },
  { id: 'sky', shape: 'forewing', label: 'Sky, periwinkle and lavender', name: 'Sky', start: 195, end: 285, right: true },
  { id: 'honey', shape: 'hindwing', label: 'Chamomile, honey and matcha', name: 'Meadow', start: 50, end: 140 },
  { id: 'sage', shape: 'hindwing', label: 'Sage, lilac and orchid', name: 'Orchard', start: 155, end: 325, right: true }
];
const art = new URL('images/glasswing-interface.svg', import.meta.url).href;
const href = id => art + '#' + id;
const hint = 'Glide wings · Click to lock';
const clamped = position => Math.max(0, Math.min(1, position));

class GlasswingThemePicker extends HTMLElement {
  connectedCallback() {
    if (this.querySelector('button')) return;
    this.innerHTML = `
      <button type="button" class="utility-trigger theme-trigger" aria-expanded="false" aria-controls="glasswing-panel">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.26" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 13C9 9 5 4 2.8 6.2c-1.6 1.9.8 6.4 3.2 7.3-2.3 1.1-3.1 3.1-2 4.5 1.5 2.1 5.6-.3 8-5Zm0 0c3-4 7-9 9.2-6.8 1.6 1.9-.8 6.4-3.2 7.3 2.3 1.1 3.1 3.1 2 4.5-1.5 2.1-5.6-.3-8-5Zm0-1.8v5.1m0-5.1-2.2-3.5m2.2 3.5 2.2-3.5"/>
        </svg>
        <span>Theme</span><i class="theme-live-dot" aria-hidden="true"></i>
      </button>
      <div class="utility-popover theme-panel" id="glasswing-panel" role="region" aria-labelledby="glasswing-title" hidden>
        <div class="utility-content">
          <header class="utility-heading">
            <h2 id="glasswing-title">Glasswing</h2>
            <span>Choose a hue</span>
          </header>
          <p class="utility-sr" id="glasswing-instructions">Use the arrow keys to explore a wing’s colors. Press Enter to lock a color, or use Surprise Bloom in the center.</p>
          <svg class="theme-butterfly" viewBox="0 0 336 224" aria-label="Glasswing color palette" role="group">
            <use class="theme-art" href="${href('glasswing-art')}" aria-hidden="true"/>
            ${wings.map(wing => `
              <use class="wing-target" data-wing="${wing.id}" href="${href(wing.shape)}"
                ${wing.right ? 'transform="translate(336 0) scale(-1 1)"' : ''}
                tabindex="0" role="button" aria-label="${wing.label}" aria-describedby="glasswing-instructions"/>`).join('')}
            <ellipse cx="168" cy="127" rx="25" ry="25" class="wing-target surprise-target" tabindex="0"
              role="button" aria-label="Surprise Bloom"><title>Surprise Bloom</title></ellipse>
          </svg>
          <div class="theme-footer">
            <span class="theme-status" aria-hidden="true">${hint}</span>
            <button class="utility-link theme-reset" type="button">Original</button>
          </div>
          <span class="utility-sr theme-announce" role="status"></span>
        </div>
      </div>`;

    const toolbar = this.closest('.site-utilities');
    const trigger = this.querySelector('.theme-trigger');
    const panel = this.querySelector('.theme-panel');
    const status = this.querySelector('.theme-status');
    const announce = this.querySelector('.theme-announce');
    const theme = window.arieslaysTheme;
    let pinned = false;
    let closeTimer = 0;
    let frame = 0;
    let pending;
    let keyboardHue = null;

    function statusLocked() {
      status.textContent = theme.locked.hue === null ? hint : `Locked ${theme.locked.hue}° · Glide to preview`;
    }

    function revert() {
      cancelAnimationFrame(frame);
      frame = 0;
      pending = null;
      theme.revert();
      statusLocked();
    }

    function close(restoreFocus = false) {
      if (panel.hidden) return;
      clearTimeout(closeTimer);
      pinned = false;
      keyboardHue = null;
      revert();
      panel.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus) trigger.focus();
    }

    const open = () => {
      clearTimeout(closeTimer);
      if (!panel.hidden) return;
      toolbar.dispatchEvent(new CustomEvent('arieslays-utility-open', { detail: 'theme' }));
      statusLocked();
      panel.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
    };

    trigger.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') open();
    });
    this.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') clearTimeout(closeTimer);
    });
    this.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'mouse' || pinned) return;
      revert();
      closeTimer = setTimeout(() => {
        if (!panel.contains(document.activeElement)) close();
      }, 115);
    });
    trigger.addEventListener('click', event => {
      if (panel.hidden) {
        pinned = true;
        open();
      } else if (pinned || !event.detail || !matchMedia('(any-hover: hover)').matches) {
        close();
      } else {
        pinned = true;
      }
    });
    toolbar.addEventListener('arieslays-utility-open', event => { if (event.detail === 'sound') close(); });
    document.addEventListener('pointerdown', event => { if (!this.contains(event.target)) close(); });
    document.addEventListener('focusin', event => { if (!this.contains(event.target)) close(); });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || panel.hidden) return;
      event.preventDefault();
      close(this.contains(document.activeElement));
    });
    window.addEventListener('arieslays-theme-lock', statusLocked);

    function preview(hue, name, fromKeyboard = false) {
      pending = { hue, name, fromKeyboard };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        theme.preview(pending.hue);
        status.textContent = `${pending.name} · ${theme.current.hue}°`;
        if (pending.fromKeyboard) announce.textContent = `${pending.name}. Previewing hue ${theme.current.hue} degrees.`;
      });
    }
    function lock(hue, name) {
      revert();
      theme.lock(hue);
      statusLocked();
      announce.textContent = `${name}. Hue ${theme.locked.hue} degrees locked.`;
    }
    function hitHue(event, wing, target) {
      const bounds = target.getBoundingClientRect();
      const horizontal = clamped((event.clientX - bounds.left) / bounds.width);
      const vertical = clamped((event.clientY - bounds.top) / bounds.height);
      const span = wing.right ? 1 - horizontal : horizontal;
      const position = clamped(span * 1.16 + vertical * .16 - .16);
      return wing.start + (wing.end - wing.start) * position;
    }

    for (const wing of wings) {
      const target = this.querySelector(`[data-wing="${wing.id}"]`);
      const middle = (wing.start + wing.end) / 2;
      target.addEventListener('pointermove', event => {
        if (event.pointerType !== 'touch') preview(hitHue(event, wing, target), wing.name);
      });
      target.addEventListener('pointerleave', revert);
      target.addEventListener('click', event => lock(event.detail ? hitHue(event, wing, target) : keyboardHue ?? middle, wing.name));
      target.addEventListener('focus', () => {
        keyboardHue = middle;
        if (target.matches(':focus-visible')) preview(keyboardHue, wing.name, true);
      });
      target.addEventListener('blur', () => { keyboardHue = null; revert(); });
      target.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          lock(keyboardHue ?? middle, wing.name);
          return;
        }
        const movement = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[event.key];
        if (!movement && event.key !== 'Home' && event.key !== 'End') return;
        event.preventDefault();
        if (event.key === 'Home') keyboardHue = wing.start;
        else if (event.key === 'End') keyboardHue = wing.end;
        else keyboardHue = Math.min(wing.end, Math.max(wing.start, (keyboardHue ?? middle) + movement));
        preview(keyboardHue, wing.name, true);
      });
    }

    const surprise = this.querySelector('.surprise-target');
    function surpriseBloom() {
      const previous = theme.locked.hue;
      const hue = previous === null ? Math.random() * 360 : previous + 35 + Math.random() * 290;
      lock(hue, 'Surprise Bloom');
    }
    surprise.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      revert();
      status.textContent = 'Surprise Bloom · Click to lock';
    });
    surprise.addEventListener('pointerleave', statusLocked);
    surprise.addEventListener('click', surpriseBloom);
    surprise.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      surpriseBloom();
    });
    this.querySelector('.theme-reset').addEventListener('click', () => {
      revert();
      theme.reset();
      statusLocked();
      announce.textContent = 'Original palette restored.';
    });
  }
}

customElements.define('glasswing-theme-picker', GlasswingThemePicker);
