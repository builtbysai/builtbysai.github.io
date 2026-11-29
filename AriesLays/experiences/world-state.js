const prefix = 'arieslays-world-';

export function readWorld(name, version, validate, fallback) {
  try {
    for (const suffix of ['', '-backup']) {
      try {
        const item = JSON.parse(localStorage.getItem(prefix + name + suffix));
        if (item?.version === version && validate(item.data)) return item.data;
      } catch { /* Try the previous valid copy. */ }
    }
  } catch { /* Storage is optional. */ }
  return fallback;
}

export function writeWorld(name, version, data, previous) {
  try {
    const key = prefix + name;
    const next = JSON.stringify({ version, data });
    localStorage.setItem(key, next);
    if (previous !== undefined) {
      try { localStorage.setItem(key + '-backup', JSON.stringify({ version, data: previous })); }
      catch { /* The primary copy is already saved. */ }
    }
    return true;
  } catch { return false; }
}

export function discover(icon) {
  try { (window.parent.arieslaysWorld || window.arieslaysWorld)?.visit(icon); }
  catch { window.arieslaysWorld?.visit(icon); }
}
