## Integrate the <SquishSwitch /> component from React Bits

You are helping integrate an open-source React component into an existing application.

### Component: SquishSwitch
### Variant: JavaScript + CSS
### Dependencies: motion

---

### Usage Example
```jsx
import { useState } from 'react';
import SquishSwitch from './SquishSwitch';

const [airplane, setAirplane] = useState(false);

<SquishSwitch
  checked={airplane}
  onChange={setAirplane}
  label="Airplane mode"
  trackColor="#27272a"
  trackOnColor="#f5f5f5"
  width={76}
  height={38}
  radius={19}
  speed={50}
  stretch={36}
  hoverScale={1.035}
  colorDuration={320}
/>
```

### Props
| Prop | Type | Default | Description |
|------|------|---------|-------------|
| checked | boolean | undefined | Controlled state. Leave it out to let the switch keep its own. |
| defaultChecked | boolean | false | Initial state when uncontrolled. |
| onChange | (checked: boolean) => void | - | A tap, a drag past the middle, or a key. |
| label | string | "" | A label beside the switch, wired to it. |
| disabled | boolean | false | Dimmed and inert. |
| trackColor | string | "#27272a" | The track while off. |
| trackOnColor | string | "#f5f5f5" | The track while on. |
| thumbColor | string | "" | The thumb while off. Empty mixes the on colour faintly into the track. |
| thumbOnColor | string | "" | The thumb while on. Empty uses the off track colour. |
| width | number | 76 | Track width in px. |
| height | number | 38 | Track height in px. The thumb and its inset follow. |
| radius | number | 19 | Track corner radius in px, capped at half the height. |
| speed | number | 50 | Stiffness of the settle spring, 0 to 100. Low is lazy, high is snappy. |
| stretch | number | 36 | How much the thumb lengthens with speed, 0 to 100. It narrows to keep its area. |
| hoverScale | number | 1.035 | The thumb swells to this on hover. |
| colorDuration | number | 320 | The colour cross-fade, in ms. |
| ariaLabel | string | - | Accessible name when there is no label. |
| className | string | "" | Extra classes for the root element. |
| id | string | - | Id for the switch button; the label uses it. |

### Full Component Source
```jsx
'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from 'motion/react';
import './SquishSwitch.css';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const FLOW_SPRING = { stiffness: 320, damping: 40, mass: 0.6 };
const SWELL_SPRING = { stiffness: 520, damping: 34, mass: 0.6 };
const MAX_STRETCH = 0.4;
const STRETCH_SPEED = 600;
const TAP_SLOP = { fine: 4, coarse: 8 };

export default function SquishSwitch({
  checked,
  defaultChecked = false,
  onChange,
  label = '',
  disabled = false,
  trackColor = '#27272a',
  trackOnColor = '#f5f5f5',
  thumbColor = '',
  thumbOnColor = '',
  width = 76,
  height = 38,
  radius = 19,
  speed = 50,
  stretch = 36,
  hoverScale = 1.035,
  colorDuration = 320,
  ariaLabel,
  className = '',
  id
}) {
  const reduce = useReducedMotion();
  const inset = Math.max(3, Math.round(height * 0.11));
  const thumb = height - inset * 2;
  const min = inset;
  const max = width - inset - thumb;
  const mid = (min + max) / 2;
  const trackRadius = Math.min(radius, height / 2);
  const thumbRadius = Math.max(2, trackRadius - inset);

  const isControlled = checked !== undefined;
  const [inner, setInner] = useState(defaultChecked);
  const on = isControlled ? checked : inner;
  const [dragging, setDragging] = useState(false);
  const trackRef = useRef(null);
  const grip = useRef(null);
  const onRef = useRef(on);
  onRef.current = on;
  const skipClick = useRef(false);
  const autoId = useId();
  const buttonId = id ?? autoId;

  const x = useMotionValue(on ? max : min);
  const flow = useSpring(useVelocity(x), FLOW_SPRING);
  const swell = useSpring(1, SWELL_SPRING);
  const gain = reduce ? 0 : clamp(stretch, 0, 100) / 100;
  const stretchOf = v => 1 + Math.min(MAX_STRETCH, Math.abs(v) / STRETCH_SPEED) * gain;
  const scaleX = useTransform([flow, swell], ([v, h]) => stretchOf(v) * h);
  const scaleY = useTransform([flow, swell], ([v, h]) => h / stretchOf(v));

  const commit = next => {
    if (next === onRef.current) return;
    onRef.current = next;
    if (!isControlled) setInner(next);
    onChange?.(next);
  };

  useEffect(() => {
    if (dragging) return undefined;
    const target = on ? max : min;
    if (reduce) {
      x.jump(target);
      return undefined;
    }
    const controls = animate(x, target, {
      type: 'spring',
      stiffness: 170 - (50 - clamp(speed, 0, 100)) * 1.1,
      damping: 21.5,
      mass: 0.9,
      restDelta: 0.001,
      restSpeed: 0.01
    });
    return () => controls.stop();
  }, [on, dragging, min, max, speed, reduce, x]);

  const localX = clientX => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const scale = rect.width / (el.offsetWidth || rect.width) || 1;
    return (clientX - rect.left) / scale;
  };
  const down = e => {
    if (disabled || grip.current || e.button !== 0) return;
    grip.current = {
      id: e.pointerId,
      grab: null,
      moved: false,
      startX: e.clientX,
      onAtPress: onRef.current,
      slop: e.pointerType === 'touch' ? TAP_SLOP.coarse : TAP_SLOP.fine
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    setDragging(true);
  };
  const move = e => {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    const lx = localX(e.clientX);
    if (g.grab === null) {
      g.grab = lx - x.get();
      return;
    }
    if (!g.moved && Math.abs(e.clientX - g.startX) > g.slop) g.moved = true;
    if (!g.moved) return;
    const nx = clamp(lx - g.grab, min, max);
    x.set(nx);
    commit(nx > mid);
  };
  const up = (e, cancelled) => {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    grip.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    if (cancelled) commit(g.onAtPress);
    else if (!g.moved) commit(!onRef.current);
    skipClick.current = true;
    setTimeout(() => {
      skipClick.current = false;
    }, 0);
    setDragging(false);
  };
  const click = () => {
    if (skipClick.current) {
      skipClick.current = false;
      return;
    }
    if (!disabled) commit(!onRef.current);
  };

  return (
    <span className={`squish-switch-root${className ? ` ${className}` : ''}`}>
      <button
        id={buttonId}
        type="button"
        role="switch"
        aria-checked={on}
        aria-disabled={disabled || undefined}
        aria-label={ariaLabel}
        className="squish-switch"
        data-on={on ? '' : undefined}
        data-held={dragging ? '' : undefined}
        style={{
          '--ss-w': `${width}px`,
          '--ss-h': `${height}px`,
          '--ss-inset': `${inset}px`,
          '--ss-thumb': `${thumb}px`,
          '--ss-r': `${trackRadius}px`,
          '--ss-thumb-r': `${thumbRadius}px`,
          '--ss-track': trackColor,
          '--ss-track-on': trackOnColor,
          '--ss-thumb-color': thumbColor || `color-mix(in srgb, ${trackOnColor} 19%, ${trackColor})`,
          '--ss-thumb-on': thumbOnColor || trackColor,
          '--ss-fade': `${colorDuration}ms`
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={e => up(e, false)}
        onPointerCancel={e => up(e, true)}
        onPointerEnter={e => {
          if (e.pointerType === 'mouse' && !disabled) swell.set(hoverScale);
        }}
        onPointerLeave={() => swell.set(1)}
        onKeyDown={e => {
          if (e.key === 'Escape' && grip.current)
            up({ pointerId: grip.current.id, currentTarget: e.currentTarget }, true);
        }}
        onClick={click}
      >
        <span ref={trackRef} className="squish-switch__track">
          <motion.span className="squish-switch__thumb" aria-hidden="true" style={{ x, scaleX, scaleY }} />
        </span>
      </button>
      {label ? (
        <label htmlFor={buttonId} className="squish-switch__label">
          {label}
        </label>
      ) : null}
    </span>
  );
}

```

### Component CSS
```css
.squish-switch-root {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.squish-switch {
  --ss-w: 76px;
  --ss-h: 38px;
  --ss-inset: 4px;
  --ss-thumb: 30px;
  --ss-r: 19px;
  --ss-thumb-r: 15px;
  --ss-track: #27272a;
  --ss-track-on: #f5f5f5;
  --ss-thumb-color: #4e4e51;
  --ss-thumb-on: #27272a;
  --ss-fade: 320ms;

  position: relative;
  display: inline-block;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  outline: none;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}

.squish-switch::after {
  content: '';
  position: absolute;
  inset: -8px;
}

.squish-switch[data-held] {
  cursor: grabbing;
}

.squish-switch[aria-disabled='true'] {
  cursor: not-allowed;
  opacity: 0.5;
}

.squish-switch__track {
  position: relative;
  display: block;
  width: var(--ss-w);
  height: var(--ss-h);
  border-radius: var(--ss-r);
  background: var(--ss-track);
  transition: background-color var(--ss-fade) ease;
}

.squish-switch[data-on] .squish-switch__track {
  background: var(--ss-track-on);
}

.squish-switch__thumb {
  position: absolute;
  top: var(--ss-inset);
  left: 0;
  width: var(--ss-thumb);
  height: var(--ss-thumb);
  border-radius: var(--ss-thumb-r);
  background: var(--ss-thumb-color);
  transition: background-color var(--ss-fade) ease;
}

.squish-switch[data-on] .squish-switch__thumb {
  background: var(--ss-thumb-on);
}

.squish-switch__label {
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
}

@media (prefers-reduced-motion: reduce) {
  .squish-switch__track,
  .squish-switch__thumb {
    transition-duration: 1ms;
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
