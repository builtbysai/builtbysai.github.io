const panel = document.querySelector('.site-sound');
{
  const key = 'arieslays-sound-v1';
  const tracks = [
    { name: 'music', file: 'still-in-bloom.mp3', defaultLevel: .37, level: .37, calibration: .69 },
    { name: 'ambience', file: 'garden-air.mp3', defaultLevel: .30, level: .30, calibration: .72 }
  ];
  const toolbar = panel?.closest('.site-utilities');
  const trigger = panel?.querySelector('summary');
  const resume = panel?.querySelector('.sound-resume');
  const mute = panel?.querySelector('.master-mute');
  const message = panel?.querySelector('.sound-message');
  const ambienceChoice = panel?.querySelector('.soundscape-choice select');
  const music = tracks[0];
  const ambience = tracks[1];
  const beds = {
    garden: ambience, night: { file: 'night-air.mp3' },
    rain: { file: 'window-rain.mp3' }, water: { file: 'pond-water.mp3' }
  };
  const ramps = new WeakMap();
  const listeners = new Set();
  let choice = 'follow', scenery = 'garden', audibleBed = null;
  let owner = null, boxLevel, localSound, popNoise, lastPop = -1, effectUntil = 0;
  let context, master, duck, muted = false;
  let waking, wakeFailed = false, sleep = 0, suspending = false, published;

  function restore(serialized) {
    let saved;
    try { saved = JSON.parse(serialized) || {}; } catch { return; }
    muted = saved.muted === true;
    choice = Object.hasOwn(beds, saved.soundscape) ? saved.soundscape : 'follow';
    for (const track of tracks) {
      track.enabled = saved[track.name]?.enabled === true;
      if (!track.enabled) track.armed = false;
      const level = saved[track.name]?.level;
      track.level = Number.isFinite(level) ? Math.round(Math.min(1, Math.max(0, level)) * 100) / 100 : track.defaultLevel;
    }
  }
  try { restore(localStorage.getItem(key)); } catch { /* Audio remains usable without storage. */ }

  function save() {
    const data = Object.fromEntries(tracks.map(track => [track.name, { enabled: track.enabled, level: track.level }]));
    try { localStorage.setItem(key, JSON.stringify({ ...data, muted, soundscape: choice })); } catch { /* Keep this session's choices. */ }
  }

  function tone(parameter, value, seconds = .09) {
    if (context.state === 'closed' || ramps.get(parameter) === value) return;
    ramps.set(parameter, value);
    // A bounded fade reaches exact silence, even while another channel keeps the engine awake.
    const time = context.currentTime;
    if (parameter.cancelAndHoldAtTime) parameter.cancelAndHoldAtTime(time);
    else {
      const previous = parameter.value;
      parameter.cancelScheduledValues(time);
      parameter.setValueAtTime(previous, time);
    }
    parameter.linearRampToValueAtTime(value, time + seconds);
  }

  function wake() {
    if (waking) return waking;
    try {
      const audio = engine();
      if (audio.state === 'running' && !suspending) return Promise.resolve(true);
      waking = audio.resume().then(() => audio.state === 'running').catch(() => false).then(ready => {
        waking = null;
        wakeFailed = !ready;
        render();
        return ready;
      });
      return waking;
    } catch {
      wakeFailed = true;
      return Promise.resolve(false);
    }
  }

  function reconcileEngine(wanted) {
    if (wanted) {
      clearTimeout(sleep);
      sleep = 0;
      if (!wakeFailed && !suspending && context?.state !== 'running') wake();
    } else if (context?.state === 'running' && !sleep && !suspending) {
      sleep = setTimeout(() => {
        sleep = 0;
        suspending = true;
        context.suspend().catch(() => {}).finally(() => {
          suspending = false;
          render();
        });
      }, 450);
    }
  }

  function soundState() {
    return { muted, boxAudible: Boolean(owner && !suspending && !muted && !document.hidden && music.level > 0 && context?.state === 'running') };
  }

  function render() {
    const audible = !muted && !document.hidden;
    const wants = track => track.armed && track.level > 0;
    const musicWanted = wants(music);
    const ambienceWanted = wants(ambience);
    const wantedBed = choice === 'follow' ? scenery : choice;
    const selectedBed = beds[wantedBed];
    if (selectedBed.source) audibleBed = wantedBed;
    const effect = performance.now() < effectUntil;
    const boxWanted = Boolean(owner && music.level > 0);
    const loopsWanted = Boolean((musicWanted && !music.unavailable) ||
      (ambienceWanted && (!selectedBed.unavailable || audibleBed)));
    reconcileEngine(audible && (loopsWanted || boxWanted || effect));

    const running = context?.state === 'running' && !suspending;
    if (running && audible) {
      if (musicWanted) load(music);
      if (ambienceWanted) load(selectedBed);
    }
    if (master) tone(master.gain, audible ? 1 : 0, .075);
    if (music.gain) tone(music.gain.gain, musicWanted ? music.level ** 1.3 * music.calibration * (boxWanted ? .13 : 1) : 0);
    for (const [name, bed] of Object.entries(beds)) {
      if (bed.gain) tone(bed.gain.gain, ambienceWanted && name === audibleBed
        ? ambience.level ** 1.3 * ambience.calibration * (boxWanted ? .43 : 1) : 0, .32);
    }
    if (boxLevel) tone(boxLevel.gain, boxWanted ? music.level ** 1.05 * .68 : 0, .095);

    const musicPlaying = musicWanted && !!music.source;
    const ambiencePlaying = ambienceWanted && !!audibleBed;
    panel?.toggleAttribute('data-playing', audible && running && (musicPlaying || ambiencePlaying || boxWanted || effect));
    for (const track of tracks) {
      if (!track.toggle) continue;
      const percent = Math.round(track.level * 100);
      const source = track === music ? music : selectedBed;
      let label = 'Off';
      if (track.enabled) {
        if (muted) label = 'Muted';
        else if (!track.level) label = 'Silent';
        else if (!track.armed || wakeFailed) label = 'Paused';
        else if (track === ambience && ambiencePlaying && running) label = 'On';
        else if (source.unavailable) label = 'Paused';
        else label = running && source.source ? 'On' : 'Loading';
      }
      track.toggle.textContent = label;
      track.toggle.setAttribute('aria-pressed', String(track.enabled));
      track.range.value = percent;
      track.readout.value = percent + '%';
      track.range.style.setProperty('--volume', percent + '%');
      track.range.setAttribute('aria-valuetext', percent + '%');
    }
    if (mute) {
      mute.textContent = muted ? 'Unmute' : 'Mute all';
      mute.setAttribute('aria-pressed', String(muted));
      const unavailable = musicWanted && music.unavailable || ambienceWanted && selectedBed.unavailable;
      const engineError = wakeFailed && (musicWanted || ambienceWanted || boxWanted);
      const needsRetry = unavailable || engineError;
      const pausedSound = tracks.some(track => track.enabled && track.level > 0 && !track.armed);
      resume.textContent = needsRetry ? 'Retry sound' : 'Resume saved sound';
      resume.dataset.action = needsRetry ? 'retry' : 'resume';
      resume.hidden = muted || !(pausedSound || needsRetry);
      if (ambienceChoice.value !== choice) ambienceChoice.value = choice;
      message.textContent = muted ? '' : engineError
        ? 'Sound couldn’t start.' : ambienceWanted && selectedBed.unavailable
          ? audibleBed ? 'This soundscape couldn’t load. The previous one is still playing.' : 'This soundscape couldn’t load.'
          : musicWanted && music.unavailable ? 'Music couldn’t load.' : '';
    }
    const state = soundState();
    if (!published || state.muted !== published.muted || state.boxAudible !== published.boxAudible) {
      published = state;
      for (const listener of listeners) listener({ ...state });
    }
  }

  async function load(track) {
    if (track.source || track.pending || track.unavailable) return;
    track.pending = true;
    try {
      const url = new URL('audio/' + track.file, import.meta.url);
      const response = await fetch(url);
      if (!response.ok) throw new Error('Audio file unavailable');
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      // Retain one loop per track. Controls change gains without restarting its playhead.
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(duck);
      source.start();
      track.source = source;
      track.gain = gain;
    } catch { track.unavailable = true; }
    finally {
      track.pending = false;
      render();
    }
  }

  function engine() {
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error('No browser audio');
      try { context = new Audio({ sampleRate: 24000 }); }
      catch { context = new Audio(); }
      master = context.createGain();
      master.gain.value = document.hidden || muted ? 0 : 1;
      duck = context.createGain();
      duck.connect(master).connect(context.destination);
      localSound = context.createGain();
      localSound.connect(master);
      boxLevel = context.createGain();
      boxLevel.gain.value = 0;
      boxLevel.connect(master);
      context.addEventListener('statechange', render);
    }
    return context;
  }

  function resumeSound() {
    if (resume.dataset.action === 'resume') for (const track of tracks) track.armed = track.enabled;
    wakeFailed = false;
    music.unavailable = false;
    beds[choice === 'follow' ? scenery : choice].unavailable = false;
    render();
  }

  function releaseBox(token) {
    if (token !== owner) return;
    owner = null;
    render();
  }

  function boxNote(token, midi, weight) {
    if (owner !== token || !soundState().boxAudible) return;
    const start = context.currentTime + .009;
    const base = 440 * 2 ** ((midi - 69) / 12);
    const pan = context.createStereoPanner?.();
    if (pan) {
      pan.pan.value = Math.max(-.52, Math.min(.52, (midi - 74) / 22));
      pan.connect(boxLevel);
      setTimeout(() => pan.disconnect(), 2400);
    }
    const output = pan || boxLevel;
    // Spring steel tines ring at the fundamental and briefly at inharmonic bending modes.
    for (const [ratio, level, decay] of [[1,.30,1.73],[2.01,.077,.75],[3.97,.028,.33],[6.21,.016,.13]]) {
      const osc = context.createOscillator();
      const envelope = context.createGain();
      osc.frequency.value = base * ratio;
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(level * weight, start + .004);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + decay);
      osc.connect(envelope).connect(output);
      osc.start(start);
      osc.stop(start + decay + .015);
      osc.onended = () => { osc.disconnect(); envelope.disconnect(); };
    }
  }

  function pulse(radius) {
    if (muted || document.hidden) return;
    try {
      const audio = engine();
      effectUntil = performance.now() + 260;
      render();
      setTimeout(render, 270);
      const t = audio.currentTime;
      if (t - lastPop < .067) return;
      lastPop = t;
      duck.gain.cancelScheduledValues(t);
      duck.gain.setTargetAtTime(.76, t, .035);
      duck.gain.setTargetAtTime(1, t + .15, .17);
      const thud = audio.createOscillator();
      const thudGain = audio.createGain();
      thud.frequency.setValueAtTime(720 - radius * 4, t);
      thud.frequency.exponentialRampToValueAtTime(93, t + .07);
      thudGain.gain.setValueAtTime(.0001, t);
      thudGain.gain.exponentialRampToValueAtTime(.14, t + .006);
      thudGain.gain.exponentialRampToValueAtTime(.0001, t + .102);
      thud.connect(thudGain).connect(localSound);
      thud.start(t);
      thud.stop(t + .11);
      thud.onended = () => { thud.disconnect(); thudGain.disconnect(); };
      if (!popNoise) {
        popNoise = audio.createBuffer(1, Math.round(audio.sampleRate * .085), audio.sampleRate);
        const data = popNoise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const snap = audio.createBufferSource();
      const band = audio.createBiquadFilter();
      const level = audio.createGain();
      snap.buffer = popNoise;
      band.type = 'bandpass';
      band.frequency.value = 1450 + radius * 14;
      band.Q.value = .9;
      level.gain.setValueAtTime(.15, t);
      level.gain.exponentialRampToValueAtTime(.0001, t + .061);
      snap.connect(band).connect(level).connect(localSound);
      snap.start(t);
      snap.onended = () => { snap.disconnect(); band.disconnect(); level.disconnect(); };
    } catch { /* Local effects are optional. */ }
  }

  window.arieslaysAudio = {
    get silent() { return muted || music.level === 0; },
    subscribe(listener) {
      listeners.add(listener);
      listener(soundState());
      return () => listeners.delete(listener);
    },
    openBox(token) {
      owner = token;
      wakeFailed = false;
      render();
    },
    closeBox: releaseBox,
    note: boxNote,
    wind(token) {
      if (owner !== token || !soundState().boxAudible) return;
      const gain = context.createGain();
      const tick = context.createOscillator();
      const time = context.currentTime;
      tick.frequency.setValueAtTime(1670, time);
      tick.frequency.exponentialRampToValueAtTime(740, time + .042);
      gain.gain.setValueAtTime(.026, time);
      gain.gain.exponentialRampToValueAtTime(.0001, time + .042);
      tick.connect(gain).connect(boxLevel);
      tick.start(time);
      tick.stop(time + .045);
      tick.onended = () => { tick.disconnect(); gain.disconnect(); };
    },
    pop: pulse
  };

  if (ambienceChoice) {
    ambienceChoice.value = choice;
    ambienceChoice.addEventListener('change', () => {
      choice = ambienceChoice.value;
      save();
      render();
    });
    const frames = new Map([
      [document.querySelector('iframe[title="Written in the Stars"]'), 'night'],
      [document.querySelector('iframe[title="Petal Pond"]'), 'water']
    ]);
    const inView = new Map();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) inView.set(entry.target, entry.intersectionRatio);
      const foremost = [...inView.entries()].filter(([, ratio]) => ratio >= .6).sort((a,b) => b[1] - a[1])[0];
      const next = frames.get(foremost?.[0]) || 'garden';
      if (scenery === next) return;
      scenery = next;
      render();
    }, { threshold: [.52, .6, .8, 1] });
    for (const frame of frames.keys()) if (frame) observer.observe(frame);
  }

  for (const track of tracks) {
    track.toggle = panel?.querySelector(`[data-toggle="${track.name}"]`);
    track.range = panel?.querySelector(`[data-level="${track.name}"]`);
    if (!track.toggle || !track.range) continue;
    track.readout = track.range.parentElement.querySelector("output");
    track.toggle.addEventListener('click', () => {
      track.enabled = !track.enabled;
      track.armed = track.enabled;
      if (track.enabled) {
        wakeFailed = false;
        (track === music ? music : beds[choice === 'follow' ? scenery : choice]).unavailable = false;
      }
      save();
      render();
    });
    track.range.addEventListener('input', () => {
      track.level = Number(track.range.value) / 100;
      save();
      render();
    });
  }
  resume?.addEventListener('click', resumeSound);
  mute?.addEventListener('click', () => {
    muted = !muted;
    if (!muted) wakeFailed = false;
    save();
    render();
  });
  window.addEventListener('storage', event => {
    if (event.storageArea !== localStorage || (event.key !== key && event.key !== null)) return;
    restore(event.newValue);
    render();
  });
  panel?.addEventListener('toggle', () => {
    trigger.setAttribute('aria-expanded', String(panel.open));
    if (panel.open) toolbar.dispatchEvent(new CustomEvent('arieslays-utility-open', { detail: 'sound' }));
  });
  toolbar?.addEventListener('arieslays-utility-open', event => { if (event.detail === 'theme') panel.open = false; });
  document.addEventListener('visibilitychange', render);
  document.addEventListener('pointerdown', event => {
    if (panel?.open && !panel.contains(event.target)) panel.open = false;
  });
  document.addEventListener('focusin', event => {
    if (panel?.open && !panel.contains(event.target)) panel.open = false;
  });
  document.addEventListener('keydown', event => {
    if (panel?.open && event.key === 'Escape') {
      event.preventDefault();
      const restoreFocus = panel.contains(document.activeElement);
      panel.open = false;
      if (restoreFocus) trigger.focus();
    }
  });
  render();
}
