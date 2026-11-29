import { seeded, motion } from './canvas.js?v=audit';
import { readWorld, writeWorld, discover } from './world-state.js?v=living';

const sky = document.querySelector('.night-sky');
const stars = [
  [19, 26, 'A quieter kind of light', 'You make the ordinary feel worth noticing.'],
  [32, 40, 'A little leap', 'There’s a kind of joy that stays in the air.', 'arieslays-zipline.jpg', 'AriesLay on a zipline'],
  [41, 19, 'For the in-between days', 'You are allowed to take your time. Even the moon takes a whole month.'],
  [56, 38, 'Something soft', 'There is room for every version of you here.'],
  [67, 22, 'A small portrait', 'Some things are worth looking at a little longer.', 'arieslays-painted.jpg', 'A painted portrait of AriesLay'],
  [78, 38, 'The way home', 'May the world be gentle on your way back to yourself.'],
  [88, 24, 'A little weather', 'Even the blur has a kind of beauty.', 'snowplows-blizzard.png', 'Snowplows in the blizzard']
];
const letters = {
  letter: ['A letter in the dark', 'Whenever the day feels too loud, there’s a little patch of sky here with your name on it. You can come back as often as you need.'],
  constellation: ['Two wings, one sky', 'Thank you for making this little corner of the world feel like somewhere worth coming back to.']
};
const links = [[0,1],[1,2],[2,0],[2,3],[1,3],[3,4],[4,5],[5,6],[6,4]];
const valid = data => Array.isArray(data) && data.every(id => Number.isInteger(id) && id >= 0 && id < stars.length || Object.hasOwn(letters, id));
let seen = readWorld('sky', 1, valid, []);
const plate = sky.querySelector('.night-plate');
const svg = sky.querySelector('.night-map');
const field = sky.querySelector('.night-stars');
const memory = sky.querySelector('.sky-memory');
const shooting = sky.querySelector('.shooting-star');
const status = sky.querySelector('[role=status]');
const rng = seeded(7184);
let selected = null, opener = null, last = null, cometTimer, hideComet, visible = false;
const paint = [];
for (let i = 0; i < 58; i++) {
  const point = document.createElement('i');
  point.style.cssText = `--x:${2 + rng() * 96}%;--y:${rng() * 94}%;--size:${.7 + rng() ** 3 * 1.8}px;--delay:${-rng() * 11}s;--duration:${5 + rng() * 8}s;--light:${.24 + rng() * .56};--star:${['#f8edda','#bcc9ff','#ffe1d5'][i % 3]}`;
  paint.push(point);
}
plate.append(...paint);
const ns = 'http://www.w3.org/2000/svg';
const lines = links.map(([a,b]) => {
  const line = document.createElementNS(ns, 'line');
  for (const [key,value] of Object.entries({ x1: stars[a][0]*8, y1: stars[a][1]*6, x2: stars[b][0]*8, y2: stars[b][1]*6 })) line.setAttribute(key,value);
  svg.append(line);
  return { line, a, b };
});
const buttons = stars.map(([x,y,title], index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.style.cssText = `--x:${x}%;--y:${y}%;--star:${['#fee3d2','#c6d5ff','#f9ecd3'][index % 3]};--core:${[4,5.1,4.6,4.2,5.3,3.8,4.4][index]}px`;
  button.setAttribute('aria-label', `Star ${index + 1}: ${title}`);
  button.addEventListener('click', () => open(index, button));
  field.append(button);
  return button;
});
const hidden = document.createElement('button');
hidden.type = 'button';
hidden.className = 'constellation-heart';
hidden.hidden = true;
hidden.style.cssText = '--x:48%;--y:30%;--star:#fcdbc8';
hidden.setAttribute('aria-label','Open the constellation’s hidden message');
hidden.addEventListener('click', () => open('constellation', hidden));
field.append(hidden);

function update() {
  for (const { line, a, b } of lines) line.classList.toggle('traced', seen.includes(a) && seen.includes(b));
  buttons.forEach((button, i) => button.toggleAttribute('data-seen', seen.includes(i)));
  hidden.hidden = !stars.every((_,i) => seen.includes(i));
}
function open(id, button) {
  const entry = typeof id === 'number' ? stars[id].slice(2) : letters[id];
  if (!seen.includes(id)) {
    const previous = seen;
    seen = [...seen, id];
    writeWorld('sky', 1, seen, previous);
  }
  update();
  if (selected !== null) opener?.removeAttribute('aria-current');
  selected = id;
  opener = button;
  button.setAttribute('aria-current', 'true');
  const [heading, copy, file, alt] = entry;
  memory.querySelector('h2').textContent = heading;
  memory.querySelector('.sky-copy').textContent = copy;
  memory.querySelector('.sky-type').textContent = id === 'letter' ? 'A folded letter' : file ? 'A photograph' : 'A little thought';
  const photo = memory.querySelector('img');
  photo.hidden = !file;
  if (file) {
    photo.src = new URL('../images/' + file, import.meta.url);
    photo.alt = alt;
  } else photo.removeAttribute('src');
  memory.hidden = false;
  if (!motion.matches) {
    last?.cancel();
    last = memory.animate([{ opacity: .28, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: 'ease-out' });
  }
  status.textContent = heading + '. ' + copy;
  if (id === 'letter') shooting.classList.remove('streak');
  discover('night');
}
function close() {
  if (selected === null) return;
  selected = null;
  opener.removeAttribute('aria-current');
  memory.hidden = true;
  if (opener !== shooting || !shooting.hidden) opener.focus({ preventScroll: true });
  else buttons[4].focus({ preventScroll: true });
}
memory.querySelector('button').addEventListener('click', close);
sky.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
shooting.addEventListener('click', () => open('letter', shooting));

function schedule() {
  clearTimeout(cometTimer);
  clearTimeout(hideComet);
  shooting.classList.remove('streak');
  sky.classList.toggle('observed', visible && !document.hidden);
  if (!visible || document.hidden) { shooting.hidden = true; return; }
  if (seen.includes('letter')) { shooting.hidden = false; shooting.classList.remove('streak'); return; }
  cometTimer = setTimeout(() => {
    shooting.hidden = false;
    shooting.classList.add('streak');
    hideComet = setTimeout(() => {
      if (document.activeElement === shooting || seen.includes('letter')) {
        shooting.classList.remove('streak');
        return;
      }
      shooting.hidden = true;
      schedule();
    }, 14000);
  }, (seen.filter(Number.isInteger).length >= 3 ? 8500 : 23000) + rng() * 8500);
}
const observer = new IntersectionObserver(([entry]) => {
  const next = entry.isIntersecting;
  if (next === visible) return;
  visible = next;
  schedule();
}, { threshold: .22 });
observer.observe(sky);
document.addEventListener('visibilitychange', schedule);
sky.addEventListener('pointermove', event => {
  if (motion.matches || event.pointerType !== 'mouse') return;
  const bounds = sky.getBoundingClientRect();
  sky.style.setProperty('--pan-x', ((event.clientX - bounds.left) / bounds.width - .5) * -8 + 'px');
  sky.style.setProperty('--pan-y', ((event.clientY - bounds.top) / bounds.height - .5) * -5 + 'px');
});
sky.addEventListener('pointerleave', () => { sky.style.removeProperty('--pan-x'); sky.style.removeProperty('--pan-y'); });
update();
