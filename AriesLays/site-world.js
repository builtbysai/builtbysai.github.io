const names = new Set(['butterfly','rose','tulip','daisy','orchid','cherry','night']);
const root = document.documentElement;
const hueIcons = ['rose','cherry','daisy','tulip','tulip','orchid','orchid','rose'];
if (window.parent === window) {
  const icon = document.querySelector('link[rel=icon][type="image/svg+xml"]');
  let current;
  window.arieslaysWorld = {
    visit(name) {
      if (!icon || !names.has(name) || current === name) return;
      current = name;
      icon.href = new URL('images/marks/' + name + '.svg', import.meta.url);
    }
  };
  const getMoodIcon = () => {
    const theme = window.arieslaysTheme?.locked;
    return theme?.hue != null ? hueIcons[Math.floor((theme.hue + 22.5) % 360 / 45)]
      : ({ blush: 'cherry', rose: 'rose', lavender: 'orchid', sage: 'tulip', sand: 'daisy' })[theme?.name] || 'butterfly';
  };
  window.arieslaysWorld.visit(root.dataset.worldIcon || getMoodIcon());
  window.addEventListener('arieslays-world-mood', () => window.arieslaysWorld.visit(getMoodIcon()));
}
