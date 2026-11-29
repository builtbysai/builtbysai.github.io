(() => {
  const legacyKey = 'arieslays-mood';
  const hueKey = 'arieslays-glasswing-hue';
  const names = ['original', 'blush', 'rose', 'lavender', 'sand', 'sage'];
  const root = document.documentElement;
  const wrapHue = hue => ((Math.round(hue) % 360) + 360) % 360;
  const original = { name: 'original', hue: null };
  let locked = original;
  let applied;

  function read() {
    try {
      const stored = localStorage.getItem(hueKey);
      const hue = stored === null || stored.trim() === '' ? NaN : Number(stored);
      if (Number.isFinite(hue)) return { name: 'glasswing', hue: wrapHue(hue) };
      const name = localStorage.getItem(legacyKey);
      return { name: names.includes(name) ? name : 'original', hue: null };
    } catch { return locked; }
  }

  function apply(theme, preview = false) {
    if (applied?.name === theme.name && applied.hue === theme.hue && applied.preview === preview) return;
    applied = { ...theme, preview };
    root.dataset.theme = theme.name;
    root.toggleAttribute('data-theme-preview', preview);
    if (theme.hue !== null) root.style.setProperty('--theme-hue', theme.hue);
    else root.style.removeProperty('--theme-hue');

    if (window.parent === window && document.body) {
      for (const frame of document.querySelectorAll('iframe')) {
        frame.contentWindow?.postMessage({ type: 'arieslays-theme', theme: applied }, location.origin);
      }
    }
  }

  function restore() {
    locked = read();
    apply(locked);
  }

  restore();
  if (location.hash && location.hash !== '#top') root.dataset.skipSplash = '';
  window.addEventListener('storage', event => {
    if (event.key === hueKey || event.key === legacyKey || event.key === null) {
      restore();
      window.dispatchEvent(new Event('arieslays-theme-lock'));
    }
  });

  if (window.parent !== window) {
    // Embedded experiences inherit the current preview when they load lazily.
    try {
      const theme = window.parent.arieslaysTheme?.current;
      if (theme) apply(theme, theme.preview);
    } catch { /* Standalone experiences use their stored palette. */ }
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== window.parent || event.data?.type !== 'arieslays-theme') return;
      const { name, hue, preview } = event.data.theme || {};
      if (name === 'glasswing' && Number.isFinite(hue)) apply({ name, hue: wrapHue(hue) }, preview === true);
      else if (names.includes(name)) apply({ name, hue: null }, preview === true);
    });
  }

  window.arieslaysTheme = {
    get current() { return { ...applied }; },
    get locked() { return { ...locked }; },
    preview(hue) { apply({ name: 'glasswing', hue: wrapHue(hue) }, true); },
    revert() { apply(locked); },
    lock(hue) {
      locked = { name: 'glasswing', hue: wrapHue(hue) };
      try { localStorage.setItem(hueKey, String(locked.hue)); } catch { /* Keep the palette for this visit. */ }
      apply(locked);
    },
    reset() {
      locked = original;
      try {
        localStorage.setItem(legacyKey, 'original');
        localStorage.removeItem(hueKey);
      } catch { /* Keep the original palette for this visit. */ }
      apply(locked);
    }
  };
})();
