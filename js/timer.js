// Timestamp-based rest timer so phone screen locks / backgrounding never cause drift.

export class RestTimer {
  constructor(onTick, { soundEnabled = true } = {}) {
    this.onTick = onTick;
    this.soundEnabled = soundEnabled;
    this.intervalId = null;
    this.audioCtx = null;

    this.state = {
      active: false,
      paused: false,
      finished: false,
      label: '',
      totalSeconds: 0,
      remainingSeconds: 0,
      endTime: null
    };
  }

  setSoundEnabled(enabled) {
    this.soundEnabled = Boolean(enabled);
  }

  getState() {
    return { ...this.state };
  }

  start(seconds, label = 'Przerwa') {
    const secs = Math.max(1, Math.round(Number(seconds) || 60));
    this.clearInterval();
    this.state = {
      active: true,
      paused: false,
      finished: false,
      label,
      totalSeconds: secs,
      remainingSeconds: secs,
      endTime: Date.now() + secs * 1000
    };
    this.emit();
    this.intervalId = window.setInterval(() => this.tick(), 200);
  }

  adjust(deltaSeconds) {
    if (!this.state.active) return;
    const delta = Math.round(Number(deltaSeconds) || 0);
    if (this.state.finished) {
      if (delta > 0) this.start(delta, this.state.label || 'Przerwa');
      return;
    }

    if (this.state.paused) {
      const nextRemaining = Math.max(1, this.state.remainingSeconds + delta);
      this.state.remainingSeconds = nextRemaining;
      if (nextRemaining > this.state.totalSeconds) {
        this.state.totalSeconds = nextRemaining;
      }
    } else {
      const remaining = Math.max(0, (this.state.endTime - Date.now()) / 1000);
      const nextRemaining = Math.max(1, Math.ceil(remaining + delta));
      this.state.endTime = Date.now() + nextRemaining * 1000;
      this.state.remainingSeconds = nextRemaining;
      if (nextRemaining > this.state.totalSeconds) {
        this.state.totalSeconds = nextRemaining;
      }
    }
    this.emit();
  }

  togglePause() {
    if (!this.state.active || this.state.finished) return;
    if (this.state.paused) {
      this.state.paused = false;
      this.state.endTime = Date.now() + this.state.remainingSeconds * 1000;
      this.clearInterval();
      this.intervalId = window.setInterval(() => this.tick(), 200);
    } else {
      const remaining = Math.max(0, (this.state.endTime - Date.now()) / 1000);
      this.state.remainingSeconds = Math.ceil(remaining);
      this.state.paused = true;
      this.clearInterval();
    }
    this.emit();
  }

  stop() {
    this.clearInterval();
    this.state = {
      active: false,
      paused: false,
      finished: false,
      label: '',
      totalSeconds: 0,
      remainingSeconds: 0,
      endTime: null
    };
    this.emit();
  }

  tick() {
    if (!this.state.active || this.state.paused || this.state.finished) return;
    const msLeft = this.state.endTime - Date.now();
    if (msLeft <= 0) {
      this.clearInterval();
      this.state.remainingSeconds = 0;
      this.state.finished = true;
      this.state.endTime = null;
      this.notifyComplete();
      this.emit();
      return;
    }
    const secLeft = Math.ceil(msLeft / 1000);
    if (secLeft !== this.state.remainingSeconds) {
      this.state.remainingSeconds = secLeft;
      this.emit();
    }
  }

  clearInterval() {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  emit() {
    if (typeof this.onTick === 'function') {
      this.onTick(this.getState());
    }
  }

  notifyComplete() {
    if (!this.soundEnabled) return;
    if (navigator.vibrate) {
      try {
        navigator.vibrate([180, 90, 180]);
      } catch {
        // ignore vibration errors
      }
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      const now = this.audioCtx.currentTime;
      const playTone = (freq, startOffset, duration) => {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.18, now + startOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      };
      playTone(660, 0, 0.18);
      playTone(880, 0.22, 0.28);
    } catch {
      // ignore audio errors when blocked by autoplay policy
    }
  }
}

export function formatSeconds(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
