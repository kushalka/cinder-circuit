// The circuit's geometry: a closed Catmull-Rom spline through hand-placed control points, sampled
// once into a centreline with tangents, normals, arc length, curvature and a start line. The
// simulation, the rival drivers and the renderer all read this one track; nothing about it depends
// on the frame rate or on the window size.

import { FIELD, TRACK } from './config.js';

/** Control points in racing order, from the start line along the bottom straight. */
const CONTROL = [
  [300, 612], [500, 616], [700, 602], [860, 566], [980, 500],
  [1052, 410], [1068, 310], [1030, 222], [948, 168], [846, 148],
  [764, 196], [686, 210], [608, 168], [512, 144], [412, 150],
  [336, 190], [292, 258], [286, 332], [318, 398], [352, 456],
  [358, 524], [340, 578],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildTrack() {
  const count = TRACK.samples;
  const controlCount = CONTROL.length;
  const points = [];
  for (let i = 0; i < count; i += 1) {
    const along = (i / count) * controlCount;
    const segment = Math.floor(along) % controlCount;
    const t = along - Math.floor(along);
    const p0 = CONTROL[(segment + controlCount - 1) % controlCount];
    const p1 = CONTROL[segment];
    const p2 = CONTROL[(segment + 1) % controlCount];
    const p3 = CONTROL[(segment + 2) % controlCount];
    points.push(catmull(p0, p1, p2, p3, t));
  }
  points[count - 1] = points[0].slice();

  const tangents = [];
  const normals = [];
  const length = new Array(count);
  let total = 0;
  for (let i = 0; i < count; i += 1) {
    const prev = points[(i + count - 1) % count];
    const next = points[(i + 1) % count];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const size = Math.hypot(dx, dy) || 1;
    const tx = dx / size;
    const ty = dy / size;
    tangents.push([tx, ty]);
    normals.push([-ty, tx]);
    if (i > 0) total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    length[i] = total;
  }

  // Curvature at each sample: the turn of the tangent over the arc that 12 samples span.
  const curvature = new Array(count).fill(0);
  for (let i = 0; i < count; i += 1) {
    const a = tangents[(i + count - 6) % count];
    const b = tangents[(i + 6) % count];
    const cross = a[0] * b[1] - a[1] * b[0];
    const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]));
    curvature[i] = Math.abs(Math.atan2(cross, dot)) / Math.max(1, Math.abs(length[(i + 6) % count] - length[(i + count - 6) % count]));
  }

  return {
    points,
    tangents,
    normals,
    length,
    curvature,
    total,
    count,
    width: TRACK.half * 2,
    half: TRACK.half,
    startIndex: 0,
    field: FIELD,
  };
}

export const TRACK_PATH = buildTrack();

/** Wrap a sample index into the track. */
export function wrapIndex(track, index) {
  const count = track.count;
  return ((index % count) + count) % count;
}

/** The centreline point and frame at a fractional sample index. */
export function frameAt(track, index) {
  const i = wrapIndex(track, Math.floor(index));
  const f = index - Math.floor(index);
  const a = track.points[i];
  const b = track.points[wrapIndex(track, i + 1)];
  return {
    x: a[0] + (b[0] - a[0]) * f,
    y: a[1] + (b[1] - a[1]) * f,
    tx: track.tangents[i][0],
    ty: track.tangents[i][1],
    nx: track.normals[i][0],
    ny: track.normals[i][1],
    index: i,
  };
}

/**
 * The nearest centreline sample to a world point, with the signed lateral offset (positive to the
 * right of the racing direction) and the distance from the centreline.
 */
export function locate(track, x, y) {
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < track.count; i += 1) {
    const dx = x - track.points[i][0];
    const dy = y - track.points[i][1];
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }
  const nx = track.normals[best][0];
  const ny = track.normals[best][1];
  const lateral = (x - track.points[best][0]) * nx + (y - track.points[best][1]) * ny;
  return { index: best, lateral, distance: Math.sqrt(bestDistance) };
}

/** Progress in samples from the start line, 0..count, for lap counting and the standings. */
export function progressOf(track, index) {
  return wrapIndex(track, index);
}

/**
 * A grid slot just past the start line: `row` rows forward along the track, `side` picks the left
 * or right lane, and the car faces the racing direction. Starting past the line means every car's
 * first crossing at the end of its first circuit counts lap one.
 */
export function gridSlot(track, row, side) {
  const index = wrapIndex(track, track.startIndex + 8 + row * 16);
  const point = track.points[index];
  const normal = track.normals[index];
  return {
    x: point[0] + normal[0] * side,
    y: point[1] + normal[1] * side,
    angle: Math.atan2(track.tangents[index][1], track.tangents[index][0]),
    index,
  };
}
