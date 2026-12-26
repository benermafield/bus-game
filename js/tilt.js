const RAD = Math.PI / 180;

// Which way is up, in the phone's own axes (x right, y top edge, z out of screen).
// Working with this vector rather than raw beta/gamma avoids the angles flipping
// when the phone is held close to upright.
export function upVector(beta, gamma) {
  const b = beta * RAD;
  const g = gamma * RAD;
  return { x: -Math.cos(b) * Math.sin(g), y: Math.sin(b), z: Math.cos(b) * Math.cos(g) };
}

// How far the phone has tipped from its neutral pose, in degrees: +x is towards
// the right of the screen, +y towards the bottom.
export function tiltFrom(neutral, up, screenAngle = 0) {
  // Rotate so that `neutral` becomes straight up, and see where `up` lands.
  const n = neutral;
  let x, y;
  if (n.z < -0.999) {
    x = up.x;
    y = -up.y;
  } else {
    const k = (up.x * n.x + up.y * n.y + up.z * n.z + up.z) / (1 + n.z);
    x = up.x - k * n.x;
    y = up.y - k * n.y;
  }
  const size = Math.hypot(x, y);
  const degrees = size ? Math.asin(Math.min(1, size)) / RAD / size : 0;
  // "Downhill" is the opposite way to up; device y points up the screen.
  const downX = -x * degrees;
  const downY = -y * degrees;
  const a = screenAngle * RAD;
  return {
    x: downX * Math.cos(a) - downY * Math.sin(a),
    y: -(downX * Math.sin(a) + downY * Math.cos(a)),
  };
}

export function tiltToSteer(tilt, deadZone, full) {
  const size = Math.hypot(tilt.x, tilt.y);
  if (size <= deadZone) return { x: 0, y: 0 };
  const power = Math.min(1, (size - deadZone) / (full - deadZone));
  return { x: (tilt.x / size) * power, y: (tilt.y / size) * power };
}
