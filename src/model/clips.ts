// The SKÅDIS clips on the back of the box. Used by both the preview
// (manifold.ts) and the downloads (step.ts).

// NOTE: all values are in mm

export const CLIP_HEIGHT = 12;

// Outline of one (right-hand) clip, seen from above, as [x, y] points. The wall
// is at y = 0 and positive y points away from it. The last point joins back to
// the first one.
export const CLIP_PROFILE: [number, number][] = [
  [0.95, 0],
  [2.45, 0],
  [2.45, 3.7],
  [3.05, 4.3],
  [3.05, 5.9],
  [2.45, 6.5],
  [0.95, 6.5],
];

// Distances from one clip pair to the next, center to center
export const CLIP_GAP_X = 40; // horizontally
export const CLIP_GAP_Z = 40; // vertically

// Smallest distance from a rounded corner to the center of the nearest clip pair
export const CLIP_PADDING = 5;
