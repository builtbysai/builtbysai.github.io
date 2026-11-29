const panel = document.querySelector('.site-sound');
{
  const key = 'arieslays-sound-v1';
  const tracks = [
    { name: 'music', file: 'still-in-bloom.mp3', level: .37, calibration: .69 },
    { name: 'ambience', file: 'garden-air.mp3', level: .30, calibration: .72 }
  ];
  const toolbar = panel?.closest('.site-utilities');
  const trigger = panel?.querySelector('summary');
  const resume = panel?.querySelector('.sound-resume');
  const mute = panel?.querySelector('.master-mute');
  const message = panel?.querySelector('.sound-message');
  const ambienceChoice = panel?.querySelector('.soundscape-choice select');
  const sceneFiles = { garden: 'garden-air.mp3', night: 'night-air.mp3', rain: 'window-rain.mp3', water: 'pond-water.mp3' };
  const ambience = tracks[1];
  const beds = Object.fromEntries(Object.entries(sceneFiles).map(([name, file]) =>
    [name, name === 'garden' ? ambience : { name, file }]));
  let choice = 'follow', scenery = 'garden', audibleBed = null, owner = null, boxLevel, localSound, popNoise, lastPop = -1;
  let effectUntil = 0;
  const desiredAmbience = () => choice === 'follow' ? scenery : choice;
  let context, master, duck, active = false, muted = false;
  let generation = 0, sleep = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(key)) || {};
    muted = saved.muted === true;
    if (Object.hasOwn(beds, saved.soundscape)) choice = saved.soundscape;
    for (const track of tracks) {
      track.enabled = saved[track.name]?.enabled === true;
      const level = saved[track.name]?.level;
      if (Number.isFinite(level)) track.level = Math.min(1, Math.max(0, level));
    }
  } catch { /* Audio remains usable without storage. */ }

  function save() {
    const data = Object.fromEntries(tracks.map(track => [track.name, { enabled: !!track.enabled, level: track.level }]));
    try { localStorage.setItem(key, JSON.stringify({ ...data, muted, soundscape: choice })); } catch { /* Keep this session's choices. */ }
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
    let playing = Boolean(owner), wanted = Boolean(owner) || performance.now() < effectUntil;
    for (const track of tracks) {
      const on = active && track.enabled;
      wanted ||= on && track.level > 0;
      playing ||= Boolean(on && (track === ambience ? beds[desiredAmbience()].source : track.source) && track.level > 0);
      if (track.toggle) {
        track.toggle.textContent = on ? 'Mute' : 'Off';
        const percent = Math.round(track.level * 100) + '%';
        track.readout.value = percent;
        track.range.style.setProperty('--volume', percent);
        track.range.setAttribute('aria-valuetext', percent);
        track.toggle.setAttribute('aria-pressed', String(on));
      }
    }
    const music = tracks[0];
    if (music.gain) tone(music.gain.gain, active && music.enabled
      ? music.level ** 1.3 * music.calibration * (owner ? .13 : 1) : 0);
    if (beds[desiredAmbience()].source) audibleBed = desiredAmbience();
    for (const [name, bed] of Object.entries(beds)) {
      if (bed.gain) tone(bed.gain.gain, active && ambience.enabled && name === audibleBed
        ? ambience.level ** 1.3 * ambience.calibration * (owner ? .43 : 1) : 0, .38);
    }
    if (boxLevel) tone(boxLevel.gain, owner ? music.level ** 1.05 * .68 : 0, .095);
    panel?.toggleAttribute('data-playing', playing && !document.hidden && !muted);
    if (mute) {
      mute.textContent = muted ? 'Unmute' : 'Mute all';
      mute.setAttribute('aria-pressed', String(muted));
      resume.hidden = active || muted || !tracks.some(track => track.enabled);
    }
    if (master) tone(master.gain, document.hidden || muted ? 0 : 1, .075);
    restEngine((wanted && !muted) || performance.now() < effectUntil);
  }

  function loadEnabled() {
    if (tracks[0].enabled) load(tracks[0]);
    if (ambience.enabled) load(beds[desiredAmbience()]);
  }

  async function load(track) {
    if (track.source || track.pending || !context) return track.pending;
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
        if (track !== tracks[0] && track !== ambience) {
          choice = 'garden';
          if (ambienceChoice) ambienceChoice.value = choice;
          load(ambience);
        } else track.enabled = false;
        save();
        if (message) message.textContent = 'This track is unavailable. Tap to try again.';
        render();
      } finally {
        track.pending = null;
      }
    })();
    return track.pending;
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
    }
    return context;
  }

  async function start() {
    const request = ++generation;
    try {
      await engine().resume();
      if (request !== generation) return;
      active = true;
      if (message) message.textContent = '';
      render();
      loadEnabled();
    } catch {
      if (request !== generation) return;
      active = false;
      if (message) message.textContent = 'Sound is unavailable in this browser session.';
      render();
    }
  }

  function releaseBox(token) {
    if (token !== owner) return;
    owner = null;
    render();
  }

  function boxNote(token, midi, weight) {
    if (owner !== token || !context || context.state !== 'running' || muted || document.hidden) return;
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
      audio.resume().catch(() => {});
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
    get silent() { return muted || tracks[0].level === 0; },
    openBox(token) {
      try {
        const audio = engine();
        owner = token;
        render();
        return audio.resume().then(() => owner === token && audio.state === 'running').catch(() => {
          releaseBox(token);
          return false;
        });
      } catch { return Promise.resolve(false); }
    },
    closeBox: releaseBox,
    note: boxNote,
    wind(token) {
      if (owner !== token || !context || context.state !== 'running' || muted || document.hidden) return;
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
      if (active) loadEnabled();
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
      if (choice === 'follow' && active) loadEnabled();
      render();
    }, { threshold: [.52, .6, .8, 1] });
    for (const frame of frames.keys()) if (frame) observer.observe(frame);
  }

  for (const track of tracks) {
    track.toggle = panel?.querySelector(`[data-toggle="${track.name}"]`);
    track.range = panel?.querySelector(`[data-level="${track.name}"]`);
    if (!track.toggle || !track.range) continue;
    track.readout = track.range.parentElement.querySelector("output");
    track.range.value = Math.round(track.level * 100);
    track.toggle.addEventListener('click', () => {
      track.enabled = active ? !track.enabled : true;
      save();
      if (!active) start();
      else {
        render();
        if (track.enabled) loadEnabled();
      }
    });
    track.range.addEventListener('input', () => {
      track.level = Number(track.range.value) / 100;
      save();
      render();
    });
  }
  resume?.addEventListener('click', start);
  mute?.addEventListener('click', () => {
    muted = !muted;
    save();
    render();
    if (!muted && !active && tracks.some(track => track.enabled)) start();
  });
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    try { muted = JSON.parse(event.newValue)?.muted === true; } catch { return; }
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
      panel.open = false;
      if (panel.contains(document.activeElement)) trigger.focus();
    }
  });
  render();
}
