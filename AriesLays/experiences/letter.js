import { discover } from './world-state.js?v=living';
const stage = document.querySelector('.letter');
const action = document.querySelector('.letter-action');
const message = document.querySelector('.letter-sheet');
const top = document.querySelector('#letter-first');
const bottom = document.querySelector('#letter-second');
const letters = [
  ['You’re worth a whole armful of flowers.', 'Pick a few just because. There’s no occasion required.'],
  ['I hope the day has a soft place to land.', 'If it doesn’t, I hope you’ll make one for yourself.'],
  ['Let someone be sweet to you today.', 'You get to be on the receiving end sometimes.'],
  ['You make the small things feel worth noticing.', 'A little color goes a long way in your company.'],
  ['Wear the thing you’ve been saving.', 'A perfectly ordinary afternoon will do.'],
  ['I hope someone makes you laugh mid-sentence.', 'The kind of laugh that makes you forget the rest.'],
  ['You can take the long way home.', 'There might be something blooming around the bend.'],
  ['It’s all right to need a quieter day.', 'Even the garden takes its time after rain.'],
  ['If a day goes sideways, go easy on yourself.', 'There’s still time for a nice cup of something.'],
  ['I like the way your joy has a color.', 'It’s the pink I’d pick first out of a whole box.'],
  ['You’re allowed to change your mind.', 'The right thing for you can change as you do.'],
  ['Take up the space you need.', 'I hope you never feel you have to make yourself small.'],
  ['Here’s a little affection with no errand attached.', 'Open it whenever you like. It keeps.'],
  ['I hope the next nice thing catches you off guard.', 'Like a patch of sun on a day that started in gray.'],
  ['You can put the heavy stuff down for tonight.', 'It’ll keep. You could use both hands for something sweet.'],
  ['Your softness is one of your good qualities.', 'I hope you have people who handle it with care.'],
  ['I’d give you the first tulip of spring.', 'The one that has the nerve to bloom before the rest.'],
  ['There’s room for your unfinished thoughts.', 'You don’t have to tie a bow on everything you feel.'],
  ['I hope you’re being kind to the person you are now.', 'She’s the one who gets to open all these little letters.'],
  ['Let the good part last a little longer.', 'Play the song twice. Take your coffee out into the sun.'],
  ['If I could fold up a kiss, it would go here.', 'Right in the crease, where only you would find it.'],
  ['I hope you catch yourself smiling today.', 'For a bit of good news, or for no good reason at all.'],
  ['You don’t have to be useful every minute.', 'There’s a perfectly good afternoon to daydream in.'],
  ['I hope you’re loved in ways that feel easy.', 'Like leaving a light on when someone’s coming home.']
];
const key = 'arieslays-last-letter';
const labels = ['Open the envelope', 'Unfold the letter', 'Fold the letter and put it away'];
const states = ['sealed', 'lifted', 'read'];
let state = 0;
let letter = -1;
let lastRead = -1;
let deck = [];

try { lastRead = Number(localStorage.getItem(key) ?? -1); } catch { /* Letters still rotate during this visit. */ }

function nextLetter() {
  if (!deck.length) {
    deck = letters.map((_, i) => i);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    if (deck[0] === lastRead) [deck[0], deck[1]] = [deck[1], deck[0]];
  }
  letter = deck.shift();
  [top.textContent, bottom.textContent] = letters[letter];
}
action.addEventListener('click', () => {
  state = (state + 1) % states.length;
  if (state === 1) nextLetter();
  if (state === 2) {
    discover('rose');
    lastRead = letter;
    try { localStorage.setItem(key, String(letter)); } catch { /* Keep the in-memory deck. */ }
  }
  stage.dataset.state = states[state];
  action.setAttribute('aria-label', labels[state]);
  action.setAttribute('aria-expanded', String(state === 2));
  message.setAttribute('aria-hidden', String(state !== 2));
});
