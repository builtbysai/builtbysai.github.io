const panel = document.querySelector('.site-sound');
if (panel) {
  const key = 'arieslays-sound-v1';
  const tracks = [
    { name: 'music', file: 'still-in-bloom.mp3', level: .37, calibration: .69 },
    { name: 'ambience', file: 'garden-air.mp3', level: .30, calibration: .72 }
  ];
  const toolbar = panel.closest('.site-utilities');
  const trigger = panel.querySelector('summary');
  const resume = panel.querySelector('.sound-resume');
  const mute = panel.querySelector('.master-mute');
  const message = panel.querySelector('.sound-message');
  let context, master, duck, active = false, muted = false;
  let generation = 0, sleep = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(key)) || {};
    muted = saved.muted === true;
    for (const track of tracks) {
      track.enabled = saved[track.name]?.enabled === true;
      const level = saved[track.name]?.level;
      if (Number.isFinite(level)) track.level = Math.min(1, Math.max(0, level));
    }
  } catch { /* Audio remains usable without storage. */ }

  function save() {
    const data = Object.fromEntries(tracks.map(track => [track.name, { enabled: !!track.enabled, level: track.level }]));
    try { localStorage.setItem(key, JSON.stringify({ ...data, muted })); } catch { /* Keep this session's choices. */ }
  }

  function tone(parameter, value, seconds = .18) {
    if (!context || context.state === 'closed') return;
    parameter.cancelScheduledValues(context.currentTime);
    parameter.setTargetAtTime(value, context.currentTime, seconds);
  }

  function restEngine(playing) {
    if (!context || context.state === 'closed') return;
    clearTimeout(sleep);
    if (playing && !document.hidden) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return;
    }
    sleep = setTimeout(() => {
      if (context.state === 'running') context.suspend().catch(() => {});
    }, 610);
  }

  function render() {
    let playing = false, wanted = false;
    for (const track of tracks) {
      const on = active && track.enabled;
      wanted ||= on && track.level > 0;
      playing ||= Boolean(on && track.source && track.level > 0);
      track.toggle.textContent = on ? 'Mute' : 'Off';
      const percent = Math.round(track.level * 100) + '%';
      track.readout.value = percent;
      track.range.style.setProperty('--volume', percent);
      track.range.setAttribute('aria-valuetext', percent);
      track.toggle.setAttribute('aria-pressed', String(on));
      if (track.gain) tone(track.gain.gain, on ? track.level ** 1.3 * track.calibration : 0);
    }
    panel.toggleAttribute('data-playing', playing && !document.hidden && !muted);
    mute.textContent = muted ? 'Unmute' : 'Mute all';
    mute.setAttribute('aria-pressed', String(muted));
    resume.hidden = active || muted || !tracks.some(track => track.enabled);
    if (master) tone(master.gain, document.hidden || muted ? 0 : 1, .075);
    restEngine(wanted && !muted);
  }

  async function load(track) {
    if (track.source || track.pending || !track.enabled) return track.pending;
    track.pending = (async () => {
      try {
        const url = new URL('audio/' + track.file, import.meta.url);
        const response = await fetch(url);
        if (!response.ok) throw new Error('Audio file unavailable');
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        // One source per track. The gain handles the mix without rewinding its playhead.
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const gain = context.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(duck);
        source.start();
        track.source = source;
        track.gain = gain;
        render();
      } catch {
        track.enabled = false;
        save();
        message.textContent = 'This track is unavailable. Tap to try again.';
        render();
      } finally {
        track.pending = null;
      }
    })();
    return track.pending;
  }

  async function start() {
    const request = ++generation;
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) throw new Error('No browser audio');
        try { context = new Audio({ sampleRate: 24000 }); }
        catch { context = new Audio(); }
        master = context.createGain();
        master.gain.value = document.hidden || muted ? 0 : 1;
        duck = context.createGain();
        duck.connect(master).connect(context.destination);
      }
      await context.resume();
      if (request !== generation) return;
      active = true;
      message.textContent = '';
      render();
      for (const track of tracks) if (track.enabled) load(track);
    } catch {
      if (request !== generation) return;
      active = false;
      message.textContent = 'Sound is unavailable in this browser session.';
      render();
    }
  }

  for (const track of tracks) {
    track.toggle = panel.querySelector(`[data-toggle="${track.name}"]`);
    track.range = panel.querySelector(`[data-level="${track.name}"]`);
    track.readout = track.range.parentElement.querySelector("output");
    track.range.value = Math.round(track.level * 100);
    track.toggle.addEventListener('click', () => {
      track.enabled = active ? !track.enabled : true;
      save();
      if (!active) start();
      else {
        render();
        if (track.enabled) load(track);
      }
    });
    track.range.addEventListener('input', () => {
      track.level = Number(track.range.value) / 100;
      save();
      render();
    });
  }
  resume.addEventListener('click', start);
  function signalMute() {
    window.arieslaysMixerMuted = muted;
    const bubble = document.querySelector('iframe[title="Bubble Daydream"]');
    bubble?.contentWindow?.postMessage({ type: 'arieslays-master-mute', muted }, location.origin);
  }
  mute.addEventListener('click', () => {
    muted = !muted;
    save();
    signalMute();
    render();
    if (!muted && !active && tracks.some(track => track.enabled)) start();
  });
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    try { muted = JSON.parse(event.newValue)?.muted === true; } catch { return; }
    signalMute();
    render();
  });
  panel.addEventListener('toggle', () => {
    trigger.setAttribute('aria-expanded', String(panel.open));
    if (panel.open) toolbar.dispatchEvent(new CustomEvent('arieslays-utility-open', { detail: 'sound' }));
  });
  toolbar.addEventListener('arieslays-utility-open', event => { if (event.detail === 'theme') panel.open = false; });
  document.addEventListener('visibilitychange', render);
  document.addEventListener('pointerdown', event => {
    if (panel.open && !panel.contains(event.target)) panel.open = false;
  });
  document.addEventListener('focusin', event => {
    if (panel.open && !panel.contains(event.target)) panel.open = false;
  });
  document.addEventListener('keydown', event => {
    if (panel.open && event.key === 'Escape') {
      event.preventDefault();
      panel.open = false;
      if (panel.contains(document.activeElement)) trigger.focus();
    }
  });
  // A locally enabled bubble pop briefly softens the background mix.
  window.addEventListener('message', event => {
    const frame = document.querySelector('iframe[title="Bubble Daydream"]');
    if (!duck || muted || event.origin !== location.origin || event.source !== frame?.contentWindow
        || event.data?.type !== 'arieslays-bubble-pop') return;
    const now = context.currentTime;
    duck.gain.cancelScheduledValues(now);
    duck.gain.setTargetAtTime(.76, now, .033);
    duck.gain.setTargetAtTime(1, now + .16, .19);
  });
  signalMute();
  render();
}
