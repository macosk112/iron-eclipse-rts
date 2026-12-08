// ============================================================================
// IRON ECLIPSE — Faction-Asymmetric Procedural Web Audio Synthesizer
// Vanguard: Metallic clanks, ballistic cracks & hydraulic hisses
// Hellborn: Wet guttural chitters, acid spits & bursting bio-sacs
// Aetherian: Harmonic fifths, resonant hums & crystalline chimes
// ============================================================================

window.RTS_AUDIO = (() => {
  let ctx = null;
  let muted = false;
  let masterGain = null;
  const lastPlayed = {};

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.28;
      masterGain.connect(ctx.destination);
    } catch (e) {
      ctx = null;
    }
  }

  function setMuted(val) {
    muted = !!val;
    if (masterGain && ctx) {
      masterGain.gain.setValueAtTime(muted ? 0 : 0.28, ctx.currentTime);
    }
  }

  function isMuted() {
    return muted;
  }

  function canPlay(tag, minGapMs = 55) {
    if (muted || !ctx) return false;
    const now = performance.now();
    if (lastPlayed[tag] && now - lastPlayed[tag] < minGapMs) return false;
    lastPlayed[tag] = now;
    return true;
  }

  function playTone(freqStart, freqEnd, duration, type = 'sine', vol = 0.22, delaySec = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freqStart), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t + duration);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.015);
  }

  function playNoise(duration, filterFreq = 900, vol = 0.2, filterType = 'lowpass', q = 1.0, delaySec = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delaySec;
    const bufferSize = Math.max(256, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.3);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t);
    filter.Q.setValueAtTime(q, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start(t);
  }

  function play(sound, faction = 'vanguard') {
    init();
    if (!ctx || muted) return;

    switch (sound) {
      case 'click':
        if (!canPlay('click', 30)) return;
        playTone(680, 920, 0.045, 'triangle', 0.14);
        break;

      case 'order':
        if (!canPlay('order', 80)) return;
        if (faction === 'hellborn') {
          // Wet insectoid chitter-growl
          playTone(190, 95, 0.08, 'sawtooth', 0.14);
          playTone(320, 140, 0.05, 'square', 0.08, 0.045);
        } else if (faction === 'aetherian') {
          // Harmonic crystalline fifth chime
          playTone(587, 880, 0.11, 'sine', 0.13);
          playTone(880, 1174, 0.13, 'sine', 0.09, 0.02);
        } else {
          // Vanguard metallic clank + hydraulic hiss
          playTone(340, 180, 0.06, 'square', 0.12);
          playNoise(0.08, 2600, 0.09, 'bandpass', 2.5, 0.02);
        }
        break;

      case 'shoot_light':
        if (!canPlay('shoot_light', 65)) return;
        if (faction === 'aetherian') {
          // Prismatic light beam chime-hum
          playTone(1120, 560, 0.085, 'sine', 0.11);
          playTone(1680, 840, 0.065, 'triangle', 0.06);
        } else if (faction === 'hellborn') {
          // Wet acid spit / bio-spine snap
          playTone(390, 115, 0.075, 'sawtooth', 0.10);
          playNoise(0.06, 1200, 0.09, 'bandpass', 4.5);
        } else {
          // Vanguard ballistic rifle crack + faint shell ping
          playTone(480, 140, 0.055, 'square', 0.09);
          playNoise(0.048, 1900, 0.10, 'lowpass', 1.2);
          playTone(2400, 2100, 0.025, 'sine', 0.035, 0.04);
        }
        break;

      case 'shoot_heavy':
        if (!canPlay('shoot_heavy', 110)) return;
        if (faction === 'aetherian') {
          // Resonant Warden prism convergence
          playTone(440, 220, 0.24, 'sine', 0.18);
          playTone(660, 330, 0.22, 'triangle', 0.13);
        } else if (faction === 'hellborn') {
          // Pressurized acid sac belch
          playTone(145, 48, 0.24, 'sawtooth', 0.19);
          playNoise(0.19, 750, 0.16, 'bandpass', 3.8);
        } else {
          // Dual-barrel cannon boom + rear steam vent hiss!
          playTone(155, 44, 0.22, 'sawtooth', 0.21);
          playNoise(0.17, 620, 0.20, 'lowpass', 1.0);
          playNoise(0.18, 3200, 0.09, 'highpass', 1.5, 0.12);
        }
        break;

      case 'explosion':
        if (!canPlay('explosion', 95)) return;
        if (faction === 'hellborn') {
          // Bursting viscous sac
          playTone(135, 38, 0.28, 'sawtooth', 0.22);
          playNoise(0.26, 900, 0.22, 'bandpass', 3.0);
        } else if (faction === 'aetherian') {
          // Shattering prismatic crystal light
          playTone(960, 240, 0.26, 'sine', 0.18);
          playTone(1440, 480, 0.20, 'triangle', 0.12, 0.03);
          playNoise(0.22, 1800, 0.15, 'highpass', 1.2);
        } else {
          playTone(120, 34, 0.34, 'triangle', 0.26);
          playNoise(0.32, 520, 0.26);
        }
        break;

      case 'orbital':
        if (!canPlay('orbital', 200)) return;
        playTone(880, 90, 0.65, 'sawtooth', 0.26);
        playNoise(0.6, 950, 0.28);
        break;

      case 'spell':
        if (!canPlay('spell', 110)) return;
        if (faction === 'hellborn') {
          playTone(260, 520, 0.20, 'sawtooth', 0.15);
          playNoise(0.16, 1100, 0.12, 'bandpass', 4.0);
        } else if (faction === 'aetherian') {
          playTone(523, 1046, 0.24, 'sine', 0.17);
          playTone(784, 1568, 0.22, 'sine', 0.11, 0.03);
        } else {
          playTone(380, 760, 0.18, 'triangle', 0.16);
          playNoise(0.10, 2400, 0.08, 'bandpass', 2.0);
        }
        break;

      case 'build':
        if (!canPlay('build', 120)) return;
        if (faction === 'hellborn') {
          playTone(160, 290, 0.16, 'sawtooth', 0.16);
        } else if (faction === 'aetherian') {
          playTone(440, 880, 0.18, 'sine', 0.17);
        } else {
          playTone(260, 420, 0.12, 'square', 0.14);
          playNoise(0.08, 2200, 0.09, 'bandpass', 2.0, 0.05);
        }
        break;

      case 'complete':
        if (!canPlay('complete', 180)) return;
        playTone(440, 660, 0.12, 'triangle', 0.18);
        playTone(660, 880, 0.16, 'sine', 0.18, 0.09);
        break;

      case 'salvage':
        if (!canPlay('salvage', 140)) return;
        playTone(580, 290, 0.2, 'triangle', 0.18);
        playNoise(0.14, 1800, 0.1, 'bandpass', 2.0);
        break;

      case 'alert':
        if (!canPlay('alert', 600)) return;
        playTone(520, 390, 0.16, 'sawtooth', 0.16);
        break;

      case 'victory':
        playTone(440, 554, 0.2, 'triangle', 0.22);
        playTone(554, 659, 0.2, 'triangle', 0.22, 0.16);
        playTone(659, 880, 0.45, 'sine', 0.25, 0.32);
        break;

      default:
        break;
    }
  }

  return { init, play, setMuted, isMuted };
})();
