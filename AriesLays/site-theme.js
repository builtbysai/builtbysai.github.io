(() => {
  const key = 'arieslays-mood';
  const names = ['original', 'blush', 'rose', 'lavender', 'sand', 'sage'];
  const set = name => {
    document.documentElement.dataset.theme = names.includes(name) ? name : 'original';
  };
  try { set(localStorage.getItem(key)); } catch { set('original'); }
  window.addEventListener('storage', event => {
    if (event.key === key) set(event.newValue);
  });
  window.addEventListener('DOMContentLoaded', () => {
    const field = document.querySelector('#mood-picker');
    if (!field) return;
    const sync = () => {
      for (const radio of field.elements) if (radio.name === 'mood') {
        radio.checked = radio.value === document.documentElement.dataset.theme;
      }
    };
    sync();
    field.addEventListener('change', event => {
      if (event.target.name !== 'mood') return;
      set(event.target.value);
      try { localStorage.setItem(key, event.target.value); } catch { /* The mood still applies to this page. */ }
    });
    window.addEventListener('storage', event => { if (event.key === key) sync(); });
  });
})();
