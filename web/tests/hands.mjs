/** Made-up hands for the tests: 21 landmarks in the MediaPipe order, built from finger lengths and bends. */
const BASE = { 1: [-0.028, -0.02], 5: [-0.026, -0.088], 9: [-0.006, -0.092], 13: [0.014, -0.086], 17: [0.032, -0.074] };
const BONES = [[0.045, 0.027, 0.023], [0.044, 0.026, 0.023], [0.046, 0.029, 0.024], [0.042, 0.027, 0.024], [0.034, 0.021, 0.02]];
const ALL = { open: [1, 1, 1, 1], point: [1, 0, 0, 0], two: [1, 1, 0, 0], side: [1, 1, 1, 1], like: [0, 0, 0, 0], fist: [0, 0, 0, 0], ok: [0.55, 0.9, 0.92, 0.95] };

/** tilt leans the hand towards the camera, yaw turns it around the arm (1.57 = its edge to the camera), both in radians. */
export function world(pose, { tilt = 0, yaw = pose === "side" ? 1.4 : 0, curl = ALL[pose] } = {}) {
  const w = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  curl.forEach((c, f) => { // index to little finger: every joint bends by the same angle, towards the camera
    const b = 5 + f * 4, bend = (1 - c) * 1.55;
    let a = bend * 0.9, p = { x: BASE[b][0], y: BASE[b][1], z: 0 };
    w[b] = p;
    BONES[f + 1].forEach((len, j) => { p = { x: p.x, y: p.y - Math.cos(a) * len, z: p.z - Math.sin(a) * len }; w[b + j + 1] = p; a += bend; });
  });
  const tip = pose === "ok" ? { x: w[8].x - 0.008, y: w[8].y + 0.012, z: w[8].z + 0.004 } : pose === "fist" ? { x: w[6].x + 0.012, y: w[6].y + 0.012, z: w[6].z - 0.012 } : pose === "like" ? { x: -0.045, y: -0.155, z: 0 } : pose === "open" || pose === "side" ? { x: -0.085, y: -0.075, z: 0 } : { x: 0.004, y: -0.062, z: -0.03 };
  w[1] = { x: BASE[1][0], y: BASE[1][1], z: 0 };
  for (const [i, k] of [[2, 0.4], [3, 0.72], [4, 1]]) w[i] = { x: w[1].x + (tip.x - w[1].x) * k, y: w[1].y + (tip.y - w[1].y) * k, z: w[1].z + (tip.z - w[1].z) * k };
  return w.map(({ x, y, z }) => ({ x: x * Math.cos(yaw) + z * Math.sin(yaw), y, z: z * Math.cos(yaw) - x * Math.sin(yaw) })).map(({ x, y, z }) => ({ x, y: y * Math.cos(tilt) - z * Math.sin(tilt), z: y * Math.sin(tilt) + z * Math.cos(tilt) }));
}

export const ASPECT = 16 / 9;
/** x, y: where the palm is in the picture. size: palm length as a share of the picture height. */
export function hand(pose, x = 0.5, y = 0.5, { size = 0.2, noise = 0, random = Math.random, ...shape } = {}) {
  const w = world(pose, shape), k = size / 0.092;
  const n = () => (noise ? (random() - 0.5) * 2 * noise : 0);
  return { world: w, points: w.map((p) => ({ x: x + (p.x * k) / ASPECT + n(), y: y + (p.y + 0.068) * k + n(), z: p.z * k })) };
}
/** The same numbers in every run. */
export function seeded(seed = 7) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}
