// Original Web Audio API retro synth loop & SFX engine for Neon Mohalla.
// Zero external audio files, zero copyrighted melodies.

export function createSoundEngine(initialMuted = false) {
  let ctx = null;
  let muted = Boolean(initialMuted);
  let loopTimer = null;
  let stepIndex = 0;
  let urgentMode = false;
  let musicPlaying = false;

  // Original sunset bass + synth arpeggio (A minor pentatonic / Dorian flavour)
  const bassNotes = [110, 110, 130.81, 130.81, 146.83, 146.83, 98.0, 110];
  const leadNotes = [440, 523.25, 587.33, 659.25, 587.33, 523.25, 392, 440];

  function ensureContext() {
    if (muted || typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone({ freq, type = "square", duration = 0.1, gain = 0.06, slideTo = null, delay = 0 }) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function scheduleLoopStep() {
    if (!musicPlaying || muted) return;
    const bassFreq = bassNotes[stepIndex % bassNotes.length];
    const leadFreq = leadNotes[(stepIndex + (urgentMode ? 2 : 0)) % leadNotes.length];
    playTone({ freq: bassFreq, type: "triangle", duration: 0.18, gain: 0.045 });
    if (stepIndex % 2 === 0 || urgentMode) {
      playTone({ freq: leadFreq, type: "sine", duration: 0.11, gain: 0.025 });
    }
    if (urgentMode && stepIndex % 2 === 1) {
      playTone({ freq: 980, type: "square", duration: 0.035, gain: 0.016 });
    }
    stepIndex += 1;
    const intervalMs = urgentMode ? 185 : 275;
    loopTimer = window.setTimeout(scheduleLoopStep, intervalMs);
  }

  return {
    unlock() {
      ensureContext();
    },
    isMuted() {
      return muted;
    },
    setMuted(next) {
      muted = Boolean(next);
      if (muted && loopTimer) {
        clearTimeout(loopTimer);
        loopTimer = null;
      } else if (!muted && musicPlaying && !loopTimer) {
        scheduleLoopStep();
      }
    },
    setUrgent(isUrgent) {
      urgentMode = Boolean(isUrgent);
    },
    startMusic() {
      musicPlaying = true;
      if (!muted && !loopTimer && typeof window !== "undefined") {
        scheduleLoopStep();
      }
    },
    stopMusic() {
      musicPlaying = false;
      if (loopTimer) {
        clearTimeout(loopTimer);
        loopTimer = null;
      }
    },
    sfx: {
      tap: () => playTone({ freq: 520, type: "triangle", duration: 0.055, gain: 0.05, slideTo: 680 }),
      coin: () => {
        playTone({ freq: 784, type: "sine", duration: 0.09, gain: 0.07 });
        playTone({ freq: 1046.5, type: "sine", duration: 0.16, gain: 0.07, delay: 0.07 });
      },
      success: () => {
        playTone({ freq: 523.25, type: "triangle", duration: 0.1, gain: 0.065 });
        playTone({ freq: 659.25, type: "triangle", duration: 0.1, gain: 0.065, delay: 0.08 });
        playTone({ freq: 783.99, type: "triangle", duration: 0.18, gain: 0.07, delay: 0.16 });
      },
      error: () => {
        playTone({ freq: 210, type: "sawtooth", duration: 0.12, gain: 0.06, slideTo: 120 });
        playTone({ freq: 155, type: "sawtooth", duration: 0.16, gain: 0.055, delay: 0.1 });
      },
      snoozeBoing: () => playTone({ freq: 280, type: "sine", duration: 0.15, gain: 0.075, slideTo: 690 }),
      whistle: () => playTone({ freq: 1320, type: "sine", duration: 0.32, gain: 0.06, slideTo: 1760 }),
      horn: () => {
        playTone({ freq: 310, type: "sawtooth", duration: 0.14, gain: 0.055 });
        playTone({ freq: 392, type: "sawtooth", duration: 0.14, gain: 0.055 });
      },
      bark: () => {
        playTone({ freq: 340, type: "sawtooth", duration: 0.07, gain: 0.06, slideTo: 170 });
        playTone({ freq: 360, type: "sawtooth", duration: 0.08, gain: 0.05, slideTo: 160, delay: 0.11 });
      },
      stamp: () => {
        playTone({ freq: 140, type: "triangle", duration: 0.14, gain: 0.12, slideTo: 55 });
        playTone({ freq: 880, type: "square", duration: 0.05, gain: 0.025, delay: 0.03 });
      },
      fanfare: () => {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          playTone({ freq: f, type: "triangle", duration: 0.22, gain: 0.07, delay: i * 0.1 });
        });
      },
      combo: () => {
        playTone({ freq: 587.33, type: "sine", duration: 0.08, gain: 0.065 });
        playTone({ freq: 880, type: "sine", duration: 0.12, gain: 0.065, delay: 0.06 });
      },
      bonus: () => {
        [659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
          playTone({ freq: f, type: "sine", duration: 0.14, gain: 0.06, delay: i * 0.06 });
        });
      },
      cluePin: () => {
        playTone({ freq: 440, type: "triangle", duration: 0.09, gain: 0.07 });
        playTone({ freq: 660, type: "triangle", duration: 0.14, gain: 0.06, delay: 0.07 });
      },
      waterSplash: () => {
        playTone({ freq: 480, type: "sine", duration: 0.07, gain: 0.05, slideTo: 920 });
        playTone({ freq: 620, type: "sine", duration: 0.09, gain: 0.05, slideTo: 1120, delay: 0.06 });
      },
    },
  };
}
