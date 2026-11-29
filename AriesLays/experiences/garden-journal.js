import { readWorld, writeWorld, discover } from './world-state.js?v=living';
import { asset, motion } from './canvas.js?v=audit';

const flowers = [
  ['Tulip', 'Tulipa', 'Each cup opens to the light and folds in on cool evenings.'],
  ['Rose', 'Rosa', 'The outer guard petals protect the softer petals as the bud opens.'],
  ['Sunflower', 'Helianthus annuus', 'The dark center is a gathering of hundreds of tiny flowers.'],
  ['Orchid', 'Phalaenopsis', 'The central lip guides pollinators into the flower.'],
  ['Cosmos', 'Cosmos bipinnatus', 'Thread-fine leaves let light through to the flowers beneath.'],
  ['Hellebore', 'Helleborus', 'The parts that look like petals are sepals. They last long after the flower has been pollinated.']
];
const icons = ['tulip', 'rose', 'daisy', 'orchid', 'cherry', 'rose'];
const maximum = 2000;
const between = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
function valid(data) {
  return Array.isArray(data) && data.length <= maximum
    && new Set(data.map(p => p?.id)).size === data.length
    && data.every(p => p && typeof p.id === 'string' && /^[a-z0-9-]{1,64}$/.test(p.id)
      && Number.isInteger(p.kind) && between(p.kind, 0, 5) && Number.isInteger(p.tint) && between(p.tint, 0, 4)
      && between(p.x, 37, 764) && between(p.base, 470, 590) && between(p.scale, .5, 1.3)
      && between(p.matureHeight, 110, 425) && between(p.lean, -90, 90) && between(p.phase, 0, 8)
      && between(p.plantedAt, 0, 8640000000000000) && (p.side === 0 || p.side === 1)
      && typeof p.note === 'string' && p.note.length <= 240);
}
function decode(text) {
  const data = JSON.parse(text);
  if (data?.version === 1 && valid(data.data)) return data.data;
  throw new Error('Unsupported garden file');
}

export function mountJournal(stage, updateGarden) {
  let records = readWorld('garden', 1, valid, []);
  let pressed = readWorld('pressed-flower', 1, value => value === true, false);
  let page = 0;
  const toggle = stage.querySelector('.journal-open');
  toggle.disabled = false;
  const dialog = stage.querySelector('.journal');
  const title = dialog.querySelector('h2');
  const caption = dialog.querySelector('.journal-detail');
  const latin = dialog.querySelector('.journal-latin');
  const date = dialog.querySelector('time');
  const photo = dialog.querySelector('img');
  const note = dialog.querySelector('textarea');
  const leaf = dialog.querySelector('.journal-leaf');
  const previous = dialog.querySelector('.journal-back');
  const next = dialog.querySelector('.journal-next');
  const status = dialog.querySelector('.journal-status');
  const book = dialog.querySelector('.journal-book');
  const file = dialog.querySelector('input[type=file]');
  let turn;

  function save(nextRecords, renderGarden = false) {
    const saved = writeWorld('garden', 1, nextRecords, records);
    records = nextRecords;
    if (renderGarden) updateGarden(records);
    if (!saved) status.textContent = 'Your browser couldn’t save this change. You can still export your garden.';
  }

  function draw() {
    const item = records[page];
    const flower = item && flowers[item.kind];
    const cover = !item;
    title.textContent = cover ? 'Her Own Garden Journal' : flower[0];
    date.hidden = cover;
    if (item) {
      const planted = new Date(item.plantedAt);
      date.dateTime = planted.toISOString();
      date.textContent = planted.toLocaleDateString(undefined, { dateStyle: 'long' });
    }
    latin.textContent = cover ? '' : flower[1];
    caption.textContent = cover ? 'A specimen will appear here when you plant a flower.' : flower[2];
    photo.src = asset(cover ? 'cosmos.webp' : flower[0].toLowerCase() + '.webp');
    photo.alt = cover ? '' : `Pressed ${flower[0].toLowerCase()} blossom`;
    photo.style.filter = item ? `saturate(.72) hue-rotate(${[ -6, 4, -3, 7, -9 ][item.tint]}deg)` : '';
    note.hidden = cover;
    note.value = item?.note || '';
    const focused = document.activeElement;
    previous.disabled = page === 0;
    next.disabled = page >= records.length - 1;
    if (focused === previous && previous.disabled && !next.disabled) next.focus();
    if (focused === next && next.disabled && !previous.disabled) previous.focus();
    leaf.hidden = !pressed && (records.length < 3 || page !== records.length - 1);
    leaf.setAttribute('aria-expanded', 'false');
    dialog.querySelector('.journal-secret').hidden = true;
  }
  function changePage(offset) {
    const nextPage = Math.max(0, Math.min(records.length - 1, page + offset));
    if (page === nextPage) return;
    page = nextPage;
    draw();
    if (!motion.matches) {
      turn?.cancel();
      turn = book.animate([{ transform: `perspective(850px) rotateY(${offset * 9}deg)`, opacity: .55 }, {transform:'none',opacity:1}], { duration: 280, easing: 'ease-out' });
    }
  }
  previous.addEventListener('click', () => changePage(-1));
  next.addEventListener('click', () => changePage(1));
  dialog.addEventListener('keydown', event => {
    if (event.target === note || event.target === file) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      changePage(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  toggle.addEventListener('click', () => {
    page = Math.max(0, records.length - 1);
    draw();
    dialog.showModal();
    toggle.setAttribute('aria-expanded', 'true');
    discover(records[page] ? icons[records[page].kind] : 'tulip');
  });
  dialog.querySelector('.journal-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); });
  note.addEventListener('input', () => {
    const item = records[page];
    if (!item || item.note === note.value) return;
    const updated = records.slice();
    updated[page] = { ...item, note: note.value };
    save(updated);
  });
  leaf.addEventListener('click', () => {
    const secret = dialog.querySelector('.journal-secret');
    secret.hidden = !secret.hidden;
    leaf.setAttribute('aria-expanded', String(!secret.hidden));
    if (!secret.hidden) {
      pressed = true;
      writeWorld('pressed-flower', 1, true);
      discover('cherry');
    }
  });
  dialog.querySelector('.journal-export').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, data: records }, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'arieslays-garden.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  });
  file.addEventListener('change', async () => {
    const selected = file.files[0];
    file.value = '';
    if (!selected) return;
    try {
      if (selected.size > 2700000) throw new Error('File too large');
      const imported = decode(await selected.text());
      const merged = new Map(imported.map(record => [record.id, record]));
      for (const item of records) merged.set(item.id, item);
      const combined = [...merged.values()].sort((a,b) => a.plantedAt - b.plantedAt);
      if (!valid(combined)) throw new Error('Garden is too large to merge');
      status.textContent = imported.length ? 'Garden entries brought together.' : 'This file contains no plantings.';
      save(combined, true);
      page = Math.max(0, records.length - 1);
      draw();
    } catch { status.textContent = 'This file couldn’t be opened as an AriesLays garden.'; }
  });
  window.addEventListener('storage', event => {
    if (event.key !== 'arieslays-world-garden') return;
    const id = records[page]?.id;
    records = readWorld('garden', 1, valid, records);
    page = Math.max(0, records.findIndex(item => item.id === id));
    updateGarden(records);
    if (dialog.open && document.activeElement !== note) draw();
  });
  return {
    get records() { return records; },
    plant(specimen) {
      if (records.length >= maximum) return false;
      const id = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
      const { x, base, kind, scale, matureHeight, lean, phase, side, tint } = specimen;
      save([...records, { id, x, base, kind, scale, matureHeight, lean, phase, side, tint, plantedAt: Date.now(), note: '' }]);
      discover(icons[kind]);
      return true;
    }
  };
}
