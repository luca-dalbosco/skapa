// The shape of the box, written once. The preview (manifold.ts) and the
// downloads (step.ts) both follow this recipe, each with its own engine.
import {
  CLIP_GAP_X,
  CLIP_GAP_Z,
  CLIP_HEIGHT,
  CLIP_PADDING,
  CLIP_PROFILE,
} from "./clips";

// NOTE: all values are in mm

type Point2 = [number, number];
type Point3 = [number, number, number];

// What an engine must be able to do. An operation uses up the shapes given to
// it: only use the shape it returns.
export interface Engine<Shape> {
  // An upright block with rounded vertical edges, centered on the origin,
  // with its bottom at z = 0. The bottom edge gets a 45 deg chamfer of the
  // given size (0 = none)
  roundedBlock(
    width: number,
    depth: number,
    height: number,
    radius: number,
    chamfer: number,
  ): Shape;
  // A closed outline (in either direction) pulled up from z = 0 to z = height
  prism(points: Point2[], height: number): Shape;
  move(shape: Shape, offset: Point3): Shape;
  // Cuts along a plane and keeps the side that the normal points to. The offset
  // is the distance from the origin to the plane, in the direction of the normal
  trimByPlane(shape: Shape, normal: Point3, offset: number): Shape;
  cut(shape: Shape, tool: Shape): Shape;
  join(body: Shape, parts: Shape[]): Shape;
}

// The box (without clips) with origin in the middle of the bottom face
function base<Shape>(
  engine: Engine<Shape>,
  height: number,
  width: number,
  depth: number,
  radius: number,
  wall: number,
  bottom: number,
  chamfer: number,
): Shape {
  const innerRadius = Math.max(0, radius - wall);
  const outer = engine.roundedBlock(width, depth, height, radius, chamfer);
  const inner = engine.roundedBlock(
    width - 2 * wall,
    depth - 2 * wall,
    height - bottom,
    innerRadius,
    0,
  );

  return engine.cut(outer, engine.move(inner, [0, 0, bottom]));
}

// One skadis clip, starting at the origin and pointing in -Y.
// side: 1 = right, -1 = left (mirrored).
// If chamfer is true, the bottom of the clip has a 45 deg chamfer
// (to print without supports)
function clip<Shape>(
  engine: Engine<Shape>,
  side: 1 | -1,
  chamfer: boolean,
): Shape {
  const points = CLIP_PROFILE.map(([x, y]): Point2 => [side * x, -y]);
  const solid = engine.prism(points, CLIP_HEIGHT);

  if (!chamfer) return solid;

  // a 45deg normal defining the trim plane
  return engine.trimByPlane(solid, [0, 1, 1], 0);
}

// A lowest clip pair and a block reaching into the back wall, as one solid,
// starting at the origin. The block keeps the box's bottom edge square behind
// the pair: these clips start on the print bed, and over a chamfer they would
// come loose from the box on the first layers. Above the chamfer the block is
// buried in the wall. It is as wide as the pair where it meets the wall
function lowestPair<Shape>(engine: Engine<Shape>, chamfer: number): Shape {
  const atWall = CLIP_PROFILE.filter(([, y]) => y === 0);
  const half = Math.max(...atWall.map(([x]) => x));
  // Past the chamfer to overlap the body, but not as far as the inner face
  const reach = 1.5 * chamfer;
  // Both clips start and end where they meet the wall
  const [first, ...rest] = CLIP_PROFILE.map(([x, y]): Point2 => [x, -y]);
  const right: Point2[] = [...rest, first];
  const left = right.map(([x, y]): Point2 => [-x, y]).reverse();

  return engine.prism(
    [[-half, reach], [half, reach], ...right, ...left],
    CLIP_HEIGHT,
  );
}

// The box (with clips), with origin where clips meet the box
export function box<Shape>(
  engine: Engine<Shape>,
  height: number,
  width: number,
  depth: number,
  radius: number,
  wall: number,
  bottom: number,
  chamfer: number,
): Shape {
  const W = width - 2 * radius - 2 * CLIP_PADDING; // Working area
  const N = Math.floor(W / CLIP_GAP_X + 1); // How many (pairs of) clips we can fit
  const M = N - 1;
  const dx = ((-1 * M) / 2) * CLIP_GAP_X; // where to place the clips

  // Same as horizontal, but vertically (slightly simpler because we always start
  // from 0 and we don't need to take the radius into account)
  const H = height - CLIP_HEIGHT; // Total height minus clip height
  const NV = Math.floor(H / CLIP_GAP_Z + 1);

  const body = base(
    engine,
    height,
    width,
    depth,
    radius,
    wall,
    bottom,
    chamfer,
  );

  const clips: Shape[] = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < NV; j++) {
      const x = i * CLIP_GAP_X + dx;
      if (j === 0 && chamfer > 0) {
        const pair = lowestPair(engine, chamfer);
        clips.push(engine.move(pair, [x, -depth / 2, 0]));
        continue;
      }
      for (const side of [-1, 1] as const) {
        // For all but the first level, chamfer the clips
        const solid = clip(engine, side, j > 0);
        clips.push(engine.move(solid, [x, -depth / 2, j * CLIP_GAP_Z]));
      }
    }
  }

  return engine.join(body, clips);
}
