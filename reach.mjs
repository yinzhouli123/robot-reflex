const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
// Two freely rotating planar links, no joint limits. Choose the elbow-up branch.
// Project targets outside the annulus to the nearest reachable point first.
export function angles(a, b, d) {
  const near = Math.abs(a - b),
    far = a + b;
  const r = clamp(d, near, far);
  const phi = Math.acos(clamp((r * r - a * a - b * b) / (2 * a * b), -1, 1));
  const theta =
    r === 0
      ? -Math.PI / 2
      : -Math.atan2(b * Math.sin(phi), a + b * Math.cos(phi));
  return { theta, phi, near, far, r, can: d === r, miss: Math.abs(d - r) };
}
export function positions(a, b, theta, phi) {
  const x = a * Math.cos(theta),
    y = a * Math.sin(theta);
  return {
    joint: [x, y],
    tip: [x + b * Math.cos(theta + phi), y + b * Math.sin(theta + phi)],
  };
}
