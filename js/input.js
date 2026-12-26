import { CONFIG } from './config.js';
import { upVector, tiltFrom, tiltToSteer } from './tilt.js';

const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export class TiltInput {
  constructor() {
    this.up = null;
    this.neutral = null;
    this.onReading = this.onReading.bind(this);
  }

  // Must be called straight from a tap: iPhones only show the permission prompt
  // then. Resolves to whether a working sensor was found.
  async start() {
    if (this.up) return true;
    const Sensor = window.DeviceOrientationEvent;
    if (!Sensor) return false;
    try {
      // Only a clear "denied" is final. Some browsers have this call but give
      // other answers, so for those just see whether readings arrive.
      if ((await Sensor.requestPermission?.()) === 'denied') return false;
    } catch {
      // As above: fall through and listen.
    }
    window.addEventListener('deviceorientation', this.onReading);
    // Devices with no sensor either stay silent or send one empty reading.
    for (let waited = 0; waited < 1200 && !this.up; waited += 50) {
      await new Promise((done) => setTimeout(done, 50));
    }
    if (!this.up) window.removeEventListener('deviceorientation', this.onReading);
    return Boolean(this.up);
  }

  onReading({ beta, gamma }) {
    if (beta === null || gamma === null) return;
    const next = upVector(beta, gamma);
    if (!this.up) {
      this.up = next;
      return;
    }
    for (const axis of ['x', 'y', 'z']) this.up[axis] += (next[axis] - this.up[axis]) * 0.4;
  }

  // Treat however the phone is being held right now as level.
  calibrate() {
    this.neutral = this.up && { ...this.up };
  }

  read() {
    if (!this.up || !this.neutral) return { x: 0, y: 0 };
    const angle = screen.orientation?.angle ?? window.orientation ?? 0;
    return tiltToSteer(tiltFrom(this.neutral, this.up, angle), CONFIG.tiltDeadZone, CONFIG.tiltFull);
  }
}

// The joypad rests at the bottom of the screen, but a touch anywhere on the map
// moves it under the thumb.
export class JoypadInput {
  constructor(surface, pad) {
    this.pad = pad;
    this.knob = pad.firstElementChild;
    this.value = { x: 0, y: 0 };
    this.pointer = null;
    this.enabled = false;
    surface.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.pointer !== null) return;
      e.preventDefault();
      this.pointer = e.pointerId;
      try {
        surface.setPointerCapture(e.pointerId);
      } catch {
        // The pointer has already gone; its release event will reset the pad.
      }
      const box = pad.getBoundingClientRect();
      this.radius = box.width / 2;
      this.home = { x: box.left + this.radius, y: box.top + this.radius };
      const onPad = Math.hypot(e.clientX - this.home.x, e.clientY - this.home.y) < this.radius * 1.3;
      this.centre = onPad ? this.home : { x: e.clientX, y: e.clientY };
      pad.style.translate = `${this.centre.x - this.home.x}px ${this.centre.y - this.home.y}px`;
      pad.classList.add('held');
      this.follow(e);
    });
    surface.addEventListener('pointermove', (e) => e.pointerId === this.pointer && this.follow(e));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      surface.addEventListener(type, (e) => e.pointerId === this.pointer && this.release());
    }
  }

  follow(e) {
    const reach = this.radius * 0.62;
    let x = (e.clientX - this.centre.x) / reach;
    let y = (e.clientY - this.centre.y) / reach;
    const size = Math.hypot(x, y);
    if (size > 1) {
      x /= size;
      y /= size;
    }
    this.knob.style.translate = `${x * reach}px ${y * reach}px`;
    this.value = size < 0.15 ? { x: 0, y: 0 } : { x, y };
  }

  release() {
    this.pointer = null;
    this.value = { x: 0, y: 0 };
    this.pad.style.translate = this.knob.style.translate = '';
    this.pad.classList.remove('held');
  }

  setEnabled(on) {
    this.enabled = on;
    this.pad.hidden = !on;
    this.release();
  }

  read() {
    return this.value;
  }
}

export class KeyboardInput {
  constructor() {
    this.held = new Set();
    window.addEventListener('keydown', (e) => {
      if (!KEYS[e.code]) return;
      this.held.add(e.code);
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
  }

  read() {
    let x = 0;
    let y = 0;
    for (const key of this.held) {
      x += KEYS[key][0];
      y += KEYS[key][1];
    }
    const size = Math.hypot(x, y) || 1;
    return { x: x / size, y: y / size };
  }
}
