// The exact (CAD) version of the box in manifold.ts, built with OpenCascade
// through replicad. The downloads are made from this solid.
//
// The kernel must be loaded (setOC) before calling anything here.
import { draw, drawRoundedRectangle, makeCompound } from "replicad";
import type { Drawing, Shape3D, Sketch } from "replicad";

// NOTE: all values are in mm, and mirror manifold.ts

const CLIP_HEIGHT = 12;

// Right-hand clip profile, seen from above. The wall is at y = 0.
const CLIP_PROFILE: [number, number][] = [
  [0.95, 0],
  [2.45, 0],
  [2.45, -3.7],
  [3.05, -4.3],
  [3.05, -5.9],
  [2.45, -6.5],
  [0.95, -6.5],
];

// Same facet size as the preview's corners (90° / 11)
const MESH_OPTIONS = { tolerance: 0.01, angularTolerance: Math.PI / 2 / 11 };

const extrude = (drawing: Drawing, z: number, height: number) =>
  (drawing.sketchOnPlane("XY", z) as Sketch).extrude(height) as Shape3D;

// The box (without clips) with origin in the middle of the bottom face
function base(
  height: number,
  width: number,
  depth: number,
  radius: number,
  wall: number,
  bottom: number,
): Shape3D {
  const outer = extrude(drawRoundedRectangle(width, depth, radius), 0, height);
  const inner = extrude(
    drawRoundedRectangle(
      width - 2 * wall,
      depth - 2 * wall,
      Math.max(0, radius - wall),
    ),
    bottom,
    height - bottom,
  );
  const res = outer.cut(inner);
  outer.delete();
  inner.delete();
  return res;
}

// One clip. side: 1 = right, -1 = left (mirrored).
// If chamfer is true, the bottom of the clip has a 45 deg chamfer
// (to print without supports)
function clip(side: 1 | -1, chamfer: boolean): Shape3D {
  const [first, ...rest] = CLIP_PROFILE.map(([x, y]): [number, number] => [
    side * x,
    y,
  ]);
  const pen = draw(first);
  rest.forEach((point) => pen.lineTo(point));
  const solid = extrude(pen.close(), 0, CLIP_HEIGHT);

  if (!chamfer) return solid;

  const wedge = (
    draw([0, 0])
      .lineTo([-10, 0])
      .lineTo([-10, 10])
      .close()
      .sketchOnPlane("YZ", -5) as Sketch
  ).extrude(10) as Shape3D;
  const res = solid.cut(wedge);
  solid.delete();
  wedge.delete();
  return res;
}

// The box (with clips), with origin where clips meet the box.
// The caller must delete() the result.
export function box(
  height: number,
  width: number,
  depth: number,
  radius: number,
  wall: number,
  bottom: number,
): Shape3D {
  const padding = 5; /* mm */
  const W = width - 2 * radius - 2 * padding; // Working area
  const gw = 40; // (horizontal) gap between clip origins
  const N = Math.floor(W / gw + 1); // How many (pairs of) clips we can fit
  const M = N - 1;
  const dx = ((-1 * M) / 2) * gw; // where to place the clips

  const H = height - CLIP_HEIGHT; // Total height minus clip height
  const gh = 40;
  const NV = Math.floor(H / gh + 1);

  const clips: Shape3D[] = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < NV; j++) {
      for (const side of [1, -1] as const) {
        // For all but the first level, chamfer the clips
        clips.push(
          clip(side, j > 0).translate(i * gw + dx, -depth / 2, j * gh),
        );
      }
    }
  }

  // Fusing all clips in one go is much faster than one by one
  const body = base(height, width, depth, radius, wall, bottom);
  const compound = makeCompound(clips) as Shape3D;
  const res = body.fuse(compound);
  body.delete();
  compound.delete();
  return res;
}

// Triangles of the solid, with the vertices shared between faces merged so
// that the mesh is closed (replicad returns separate vertices for each face)
export function triangulate(solid: Shape3D) {
  const mesh = solid.mesh(MESH_OPTIONS);

  const vertices: number[] = [];
  const welded = new Map<string, number>();
  const remap: number[] = [];
  for (let i = 0; i < mesh.vertices.length; i += 3) {
    const vertex = mesh.vertices.slice(i, i + 3);
    const key = vertex.map((v) => Math.round(v * 1e4)).join();
    let index = welded.get(key);
    if (index === undefined) {
      index = vertices.length / 3;
      welded.set(key, index);
      vertices.push(...vertex);
    }
    remap.push(index);
  }

  const indices: number[] = [];
  for (let i = 0; i < mesh.triangles.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => remap[mesh.triangles[i + j]]);
    // Drop triangles that collapsed to a line
    if (a !== b && b !== c && c !== a) indices.push(a, b, c);
  }

  return {
    vertices: new Float32Array(vertices),
    indices: new Uint32Array(indices),
  };
}
