## Integrate the <undefined /> component from React Bits

You are helping integrate an open-source React component into an existing application.

### Component: undefined
### Variant: JavaScript + CSS
### Dependencies: @hugeicons/react @hugeicons/core-free-icons

---

### Usage Example
```jsx
import VoicePill from './VoicePill';

<VoicePill
  accentColor="#f5f5f5"
  iconColor="#a1a1aa"
  background="#27272a"
  size={28}
  shape="pill"
  reach={8}
  showTime
  waveform
  slideToCancel
  cancelDistance={64}
  attack={40}
  release={240}
  sensitivity={1}
  floor={0.1}
  openDuration={200}
  pressScale={0.95}
  mode="auto"
  holdAfter={300}
  reactive="simulated"
  onStart={({ source }) => startRecording(source)}
  onStop={({ reason, duration }) => stopRecording(reason, duration)}
/>
```

### Props
| Prop | Type | Default | Description |
|------|------|---------|-------------|
| accentColor | string | "#f5f5f5" | The waveform, the clock and the stop mark. |
| iconColor | string | "#a1a1aa" | The mic at rest, and the hover wash. |
| background | string | "#27272a" | The capsule surface. |
| size | number | 28 | Footprint in px. The icon, the stop mark and the clock scale with it. |
| shape | 'pill' | 'rounded' | 'pill' | A circle that opens into a capsule, or a rounded square. |
| reach | number | 8 | The room the capsule leaves before the waveform, in px. |
| showTime | boolean | true | An elapsed clock in the capsule, which grows to the left to hold it. |
| waveform | boolean | true | A history of the level scrolling through the capsule, past the clock. |
| slideToCancel | boolean | true | While held, sliding left drags the capsule contents along and reveals Cancel. Crossing the distance scatters the bars and stops without a result. |
| cancelDistance | number | 64 | How far left a held pointer slides before it cancels, in px. |
| attack | number | 40 | How fast the level rises to a louder signal, in ms. |
| release | number | 240 | How long the level hangs after the sound drops, in ms. |
| sensitivity | number | 1 | Gain on the signal before the envelope. |
| floor | number | 0.1 | Waveform bar height when silent, as a fraction of its box. |
| openDuration | number | 200 | The capsule open and close, in ms. |
| pressScale | number | 0.95 | Scale of the button while a pointer is down. |
| mode | 'auto' | 'hold' | 'toggle' | 'auto' | Auto: a tap latches, a hold stops on release. Hold: release always stops. Toggle: release never stops. |
| holdAfter | number | 300 | In auto, the press length after which a release stops instead of latching, in ms. |
| reactive | 'simulated' | 'mic' | 'simulated' | What drives the level. Mic asks for microphone permission on the first press and stops if it is refused. |
| disabled | boolean | false | Dimmed and inert. A listening pill stops. |
| ariaLabel | string | "Dictate" | Accessible name. The state is carried by aria-pressed. |
| onStart | ({ source }) => void | - | Listening began, with the requested source. |
| onStop | ({ reason, duration }) => void | - | Listening ended. Reason is release, tap, key, escape, blur, cancel, disabled, mic-denied or unmount; duration in ms. |
| className | string | "" | Extra classes for the button. |

### Full Component Source
```jsx
'use client';

import { useEffect, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, Mic01Icon } from '@hugeicons/core-free-icons';
import './VoicePill.css';

const LOOP = 4.8;
const SYLLABLES = [
  [0.1, 0.16, 0.9],
  [0.3, 0.12, 0.7],
  [0.5, 0.2, 1],
  [0.95, 0.14, 0.8],
  [1.15, 0.1, 0.6],
  [1.3, 0.22, 0.95],
  [1.9, 0.16, 0.85],
  [2.12, 0.12, 0.7],
  [2.3, 0.18, 0.9],
  [2.55, 0.1, 0.5],
  [3.05, 0.24, 1],
  [3.4, 0.12, 0.75],
  [3.6, 0.16, 0.9]
];
const MIC_BINS = [
  [1, 4],
  [4, 11],
  [11, 33]
];
const MIC_GAIN = 2.2;
const DT_MAX = 0.05;
const SLIDE_MIN = 4;
const WAVE_EVERY = 4;
const WAVE_MAX = 80;

const simulatedLevel = t => {
  const u = t % LOOP;
  let a = 0.06;
  for (const [s, d, p] of SYLLABLES) {
    const x = (u - s) / d;
    if (x >= 0 && x <= 1) a = Math.max(a, p * 0.5 * (1 - Math.cos(2 * Math.PI * x)));
  }
  return a * (0.7 + 0.3 * Math.abs(Math.sin(2 * Math.PI * 7.1 * u)));
};
const micLevel = (analyser, buf) => {
  analyser.getByteFrequencyData(buf);
  let total = 0;
  for (const [lo, hi] of MIC_BINS) {
    let s = 0;
    for (let i = lo; i < hi; i += 1) s += buf[i];
    total += s / ((hi - lo) * 255);
  }
  return (total / MIC_BINS.length) * MIC_GAIN;
};
const drawWave = (s, canvas, level, color, floor) => {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  const W = Math.max(1, Math.round(rect.width * dpr));
  const H = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  s.acc = Math.max(s.acc, level);
  s.tick = (s.tick + 1) % WAVE_EVERY;
  if (s.tick === 0) {
    s.hist.push(s.acc);
    s.acc = 0;
    if (s.hist.length > WAVE_MAX) s.hist.shift();
  }
  const bw = 2 * dpr;
  const step = 3 * dpr;
  const shift = (s.tick / WAVE_EVERY) * step;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = color;
  for (let i = 0; i < s.hist.length; i += 1) {
    const v = s.hist[s.hist.length - 1 - i];
    const x = W - (i + 1) * step - shift;
    if (x + bw < 0) break;
    const h = Math.max(bw, (floor + (1 - floor) * v) * H);
    const t = Math.min(1, Math.max(0, (x + bw / 2) / (W * 0.55)));
    const fade = t * t * (3 - 2 * t);
    ctx.globalAlpha = (0.35 + 0.65 * v) * fade;
    ctx.beginPath();
    ctx.roundRect(x, (H - h) / 2, bw, h, bw / 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};
const clock = ms => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const openMic = async s => {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx || !navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
  s.audio ??= { ctx: new Ctx() };
  const a = s.audio;
  if (a.ctx.state === 'suspended') a.ctx.resume();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  if (!s.listening) {
    stream.getTracks().forEach(t => t.stop());
    return;
  }
  a.stream = stream;
  a.src = a.ctx.createMediaStreamSource(stream);
  a.analyser = a.ctx.createAnalyser();
  a.analyser.fftSize = 256;
  a.analyser.smoothingTimeConstant = 0;
  a.src.connect(a.analyser);
  a.buf = new Uint8Array(a.analyser.frequencyBinCount);
};
const closeMic = s => {
  const a = s.audio;
  if (!a?.stream) return;
  a.stream.getTracks().forEach(t => t.stop());
  a.src?.disconnect();
  a.stream = null;
  a.src = null;
  a.analyser = null;
  a.buf = null;
};

export default function VoicePill({
  accentColor = '#f5f5f5',
  iconColor = '#a1a1aa',
  background = '#27272a',
  size = 28,
  shape = 'pill',
  reach = 8,
  showTime = true,
  waveform = true,
  slideToCancel = true,
  cancelDistance = 64,
  attack = 40,
  release = 240,
  sensitivity = 1,
  floor = 0.1,
  openDuration = 200,
  pressScale = 0.95,
  mode = 'auto',
  holdAfter = 300,
  reactive = 'simulated',
  disabled = false,
  ariaLabel = 'Dictate',
  onStart,
  onStop,
  className = ''
}) {
  const [listening, setListening] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [input, setInput] = useState('pointer');
  const timeRef = useRef(null);
  const rootRef = useRef(null);
  const waveRef = useRef(null);
  const st = useRef({
    listening: false,
    pointerId: null,
    ownPress: false,
    downX: 0,
    sliding: false,
    hist: [],
    tick: 0,
    acc: 0,
    downAt: 0,
    startedAt: 0,
    raf: 0,
    last: 0,
    env: 0,
    t0: 0,
    audio: null
  });
  const cfg = useRef({});
  cfg.current = {
    attack,
    release,
    sensitivity,
    floor,
    mode,
    holdAfter,
    reactive,
    showTime,
    waveform,
    slideToCancel,
    cancelDistance,
    accentColor,
    onStart,
    onStop
  };

  const frame = now => {
    const s = st.current;
    const c = cfg.current;
    const dt = Math.min((now - s.last) / 1000, DT_MAX);
    s.last = now;
    let target = 0;
    if (s.listening) {
      if (s.audio?.analyser) target = micLevel(s.audio.analyser, s.audio.buf);
      else if (c.reactive !== 'mic') target = simulatedLevel((now - s.t0) / 1000);
    }
    target = Math.min(1, target * c.sensitivity);
    const tau = Math.max(1, target > s.env ? c.attack : c.release) / 1000;
    s.env += (target - s.env) * (1 - Math.exp(-dt / tau));
    if (s.listening && c.showTime && timeRef.current) {
      const text = clock(now - s.startedAt);
      if (timeRef.current.textContent !== text) timeRef.current.textContent = text;
    }
    if (s.listening && c.waveform && waveRef.current) drawWave(s, waveRef.current, s.env, c.accentColor, c.floor);
    s.raf = s.listening ? requestAnimationFrame(frame) : 0;
  };

  const begin = kind => {
    const s = st.current;
    const c = cfg.current;
    if (s.listening || disabled) return;
    s.listening = true;
    s.hist = [];
    s.tick = 0;
    s.acc = 0;
    s.env = 0;
    s.startedAt = performance.now();
    s.t0 = s.startedAt;
    s.last = s.startedAt;
    if (timeRef.current) timeRef.current.textContent = '0:00';
    setListening(true);
    setInput(kind);
    if (!s.raf) s.raf = requestAnimationFrame(frame);
    c.onStart?.({ source: c.reactive });
    if (c.reactive === 'mic') openMic(s).catch(() => end('mic-denied'));
  };
  const end = reason => {
    const s = st.current;
    const c = cfg.current;
    if (!s.listening) return;
    s.listening = false;
    closeMic(s);
    setListening(false);
    setInput(reason === 'key' || reason === 'escape' ? 'key' : 'pointer');
    c.onStop?.({ reason, duration: Math.round(performance.now() - s.startedAt) });
  };

  const settleSlide = () => {
    const s = st.current;
    const root = rootRef.current;
    s.sliding = false;
    if (!root) return;
    delete root.dataset.sliding;
    root.style.setProperty('--vp-slide', '0px');
    root.style.setProperty('--vp-cancel', '0');
  };
  const onPointerMove = e => {
    const s = st.current;
    const c = cfg.current;
    const root = rootRef.current;
    if (!root || s.pointerId !== e.pointerId || !c.slideToCancel || !s.listening || !s.ownPress) return;
    const dx = e.clientX - s.downX;
    if (!s.sliding && dx > -SLIDE_MIN) return;
    s.sliding = true;
    root.dataset.sliding = '';
    const pull = Math.min(c.cancelDistance + 24, Math.max(0, -dx));
    root.style.setProperty('--vp-slide', `${-pull}px`);
    const progress = Math.min(1, pull / c.cancelDistance);
    root.style.setProperty('--vp-cancel', progress.toFixed(3));
    if (progress >= 1) {
      settleSlide();
      end('cancel');
    }
  };
  const onPointerDown = e => {
    const s = st.current;
    if (disabled || e.button !== 0 || !e.isPrimary || s.pointerId !== null) return;
    s.pointerId = e.pointerId;
    s.downX = e.clientX;
    s.downAt = performance.now();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    setPressed(true);
    s.ownPress = !s.listening;
    if (!s.listening) begin('pointer');
  };
  const onPointerUp = e => {
    const s = st.current;
    const c = cfg.current;
    if (e.pointerId !== s.pointerId) return;
    s.pointerId = null;
    setPressed(false);
    if (s.sliding) settleSlide();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    if (!s.listening) return;
    const held = performance.now() - s.downAt;
    const isHold = c.mode === 'hold' || (c.mode === 'auto' && held >= c.holdAfter);
    if (s.ownPress) {
      if (isHold) end('release');
    } else {
      end(held < c.holdAfter ? 'tap' : 'release');
    }
  };
  const onKeyDown = e => {
    if (e.key === 'Escape') {
      end('escape');
      return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      if (st.current.listening) end('key');
      else begin('key');
    }
  };
  const onClick = e => {
    if (e.detail === 0 && st.current.pointerId === null && !e.nativeEvent.pointerType) {
      if (st.current.listening) end('key');
      else begin('key');
    }
  };

  useEffect(() => {
    if (!pressed) return undefined;
    const stop = () => end('blur');
    const onVis = () => {
      if (document.hidden) stop();
    };
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pressed]);
  useEffect(() => {
    if (disabled) end('disabled');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);
  useEffect(() => {
    const s = st.current;
    return () => {
      end('unmount');
      cancelAnimationFrame(s.raf);
      s.audio?.ctx.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const radius = shape === 'rounded' ? Math.round(size * 0.29) : size / 2;
  const hit = Math.max(0, Math.min(10, (44 - size) / 2));
  const timeSize = Math.max(10, Math.round(size * 0.36));
  const clockW = showTime ? Math.round(timeSize * 2.5) + 4 : 0;
  const waveW = waveform ? Math.round(size * 1.9) : 0;
  const extra = clockW + waveW;

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={listening}
      className={`voice-pill${className ? ` ${className}` : ''}`}
      data-state={listening ? 'listening' : 'idle'}
      data-pressed={pressed ? '' : undefined}
      data-input={input}
      data-time={showTime ? '' : undefined}
      ref={rootRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onLostPointerCapture={onPointerUp}
      onKeyDown={onKeyDown}
      onClick={onClick}
      onContextMenu={e => e.preventDefault()}
      style={{
        '--vp-accent': accentColor,
        '--vp-icon': iconColor,
        '--vp-bg': background,
        '--vp-size': `${size}px`,
        '--vp-radius': `${radius}px`,
        '--vp-reach': `${reach}px`,
        '--vp-extra': `${extra}px`,
        '--vp-clock-w': `${clockW}px`,
        '--vp-wave-w': `${waveW}px`,
        '--vp-stop': `${Math.round(size * 0.32)}px`,
        '--vp-icon-size': `${Math.round(size * 0.54)}px`,
        '--vp-time-size': `${timeSize}px`,
        '--vp-open': `${openDuration}ms`,
        '--vp-press': pressScale,
        '--vp-hit': `${hit}px`
      }}
    >
      <span className="voice-pill__capsule" aria-hidden="true" />
      {waveform ? <canvas ref={waveRef} className="voice-pill__wave" aria-hidden="true" /> : null}
      {slideToCancel ? (
        <span className="voice-pill__cancel" aria-hidden="true">
          <HugeiconsIcon icon={ArrowLeft01Icon} size={12} strokeWidth={2.2} />
          <span>Cancel</span>
        </span>
      ) : null}
      {showTime ? (
        <span ref={timeRef} className="voice-pill__time" aria-hidden="true">
          0:00
        </span>
      ) : null}
      <span className="voice-pill__glyph">
        <span className="voice-pill__mic">
          <HugeiconsIcon icon={Mic01Icon} size={Math.round(size * 0.54)} strokeWidth={2} />
        </span>
        <span className="voice-pill__stop" aria-hidden="true" />
      </span>
    </button>
  );
}

```

### Component CSS
```css
.voice-pill {
  --vp-accent: #f5f5f5;
  --vp-icon: #a1a1aa;
  --vp-bg: #27272a;
  --vp-size: 28px;
  --vp-radius: 14px;
  --vp-reach: 8px;
  --vp-extra: 0px;
  --vp-clock-w: 0px;
  --vp-wave-w: 0px;
  --vp-slide: 0px;
  --vp-cancel: 0;
  --vp-stop: 9px;
  --vp-icon-size: 15px;
  --vp-time-size: 10px;
  --vp-open: 200ms;
  --vp-press: 0.95;
  --vp-hit: 8px;
  --vp-ease-out: cubic-bezier(0.23, 1, 0.32, 1);

  position: relative;
  display: inline-grid;
  place-items: center;
  isolation: isolate;
  width: var(--vp-size);
  height: var(--vp-size);
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: var(--vp-radius);
  background: transparent;
  color: var(--vp-icon);
  font-family: inherit;
  cursor: pointer;
  outline: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  touch-action: none;
  transition:
    transform 160ms var(--vp-ease-out),
    color 150ms ease;
}

.voice-pill::before {
  content: '';
  position: absolute;
  inset: calc(-1 * var(--vp-hit));
}

.voice-pill[data-state='listening'] {
  z-index: 1;
  color: var(--vp-accent);
}

.voice-pill[data-pressed] {
  transform: scale(var(--vp-press));
}

.voice-pill:disabled {
  opacity: 0.55;
  cursor: default;
  pointer-events: none;
}

.voice-pill__capsule {
  position: absolute;
  inset: 0 0 0 calc(-1 * (var(--vp-reach) + var(--vp-extra)));
  border-radius: var(--vp-radius);
  background: var(--vp-bg);
  clip-path: inset(0 0 0 calc(var(--vp-reach) + var(--vp-extra)) round var(--vp-radius));
  pointer-events: none;
  transition:
    clip-path var(--vp-open) var(--vp-ease-out),
    background-color 150ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .voice-pill[data-state='idle']:not(:disabled):hover .voice-pill__capsule {
    background: color-mix(in srgb, var(--vp-icon) 10%, var(--vp-bg));
  }
}

.voice-pill[data-state='listening'] .voice-pill__capsule {
  clip-path: inset(0 0 round var(--vp-radius));
}

.voice-pill__time {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 100%;
  display: grid;
  place-items: center;
  width: var(--vp-clock-w);
  box-sizing: border-box;
  color: var(--vp-accent);
  font-size: var(--vp-time-size);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  opacity: 0;
  filter: blur(2px);
  transform: translateX(var(--vp-slide));
  pointer-events: none;
  transition:
    opacity 200ms ease,
    filter 200ms ease,
    transform 240ms var(--vp-ease-out);
}

.voice-pill[data-state='listening'] .voice-pill__time {
  opacity: calc(1 - var(--vp-cancel));
  filter: blur(0);
}

.voice-pill__wave {
  position: absolute;
  top: 18%;
  right: calc(100% + var(--vp-clock-w));
  width: var(--vp-wave-w);
  height: 64%;
  opacity: 0;
  filter: blur(2px);
  transform: translateX(var(--vp-slide));
  pointer-events: none;
  transition:
    opacity 200ms ease,
    filter 200ms ease,
    transform 240ms var(--vp-ease-out);
}

.voice-pill[data-state='listening'] .voice-pill__wave {
  opacity: calc(1 - var(--vp-cancel));
  filter: blur(0);
}

.voice-pill__cancel {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  width: var(--vp-extra);
  color: var(--vp-accent);
  font-size: var(--vp-time-size);
  font-weight: 500;
  line-height: 1;
  opacity: var(--vp-cancel);
  pointer-events: none;
}

.voice-pill[data-sliding] .voice-pill__time,
.voice-pill[data-sliding] .voice-pill__wave,
.voice-pill[data-sliding] .voice-pill__glyph {
  transition-property: opacity, filter;
}

.voice-pill__glyph {
  position: relative;
  display: grid;
  place-items: center;
  width: var(--vp-size);
  height: var(--vp-size);
  transform: translateX(var(--vp-slide));
  transition: transform 240ms var(--vp-ease-out);
}

.voice-pill__glyph > * {
  grid-area: 1 / 1;
  transition:
    opacity 200ms ease,
    filter 200ms ease,
    transform 200ms var(--vp-ease-out);
}

.voice-pill__mic {
  display: inline-flex;
}

.voice-pill__stop {
  width: var(--vp-stop);
  height: var(--vp-stop);
  border-radius: 22%;
  background: currentColor;
  opacity: 0;
  filter: blur(2px);
  transform: scale(0.6);
}

.voice-pill[data-state='listening'] .voice-pill__mic {
  opacity: 0;
  filter: blur(2px);
  transform: scale(0.7);
}

.voice-pill[data-state='listening'] .voice-pill__stop {
  opacity: 1;
  filter: blur(0);
  transform: scale(1);
}

.voice-pill[data-input='key'] .voice-pill__capsule,
.voice-pill[data-input='key'] .voice-pill__time,
.voice-pill[data-input='key'] .voice-pill__glyph > * {
  transition-duration: 0ms;
}

@media (prefers-reduced-motion: reduce) {
  .voice-pill {
    transform: none !important;
    transition: color 150ms ease;
  }

  .voice-pill__capsule {
    transition: background-color 150ms ease;
  }

  .voice-pill__glyph > * {
    filter: none !important;
    transform: none !important;
    transition: opacity 200ms ease;
  }

  .voice-pill__time,
  .voice-pill__wave,
  .voice-pill__glyph {
    filter: none !important;
    transition-property: opacity;
  }
}

```

### Integration Instructions
1. Install any listed dependencies.
2. Copy the component source into the appropriate directory in the project.
3. Import the CSS file alongside the component.
4. Import and render the component using the usage example above as a starting point.
5. Adjust props as needed for the specific use case — refer to the props table for all available options.

### More from React Bits
The full library index, including everything reactbits.dev offers, is at https://reactbits.dev/llms.txt — fetch it if this component is not the right fit or the project needs more pieces.
