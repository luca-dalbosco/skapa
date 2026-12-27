import type { Vec2, CrossSection, Manifold } from "manifold-3d";
import type { ManifoldToplevel } from "manifold-3d";
import init from "manifold-3d";
import manifold_wasm from "manifold-3d/manifold.wasm?url";
import * as recipe from "./recipe";

// The preview: the box from recipe.ts, built as a mesh with Manifold

// NOTE: all values are in mm

// Load manifold 3d
class ManifoldModule {
  private static wasm: ManifoldToplevel | undefined = undefined;
  static async get(): Promise<ManifoldToplevel> {
    if (this.wasm !== undefined) {
      return this.wasm;
    }

    this.wasm = await init({ locateFile: () => manifold_wasm });

    await this.wasm.setup();
    return this.wasm;
  }
}

// Generates a CCW arc (quarter)
function generateArc({
  center,
  radius,
}: {
  center: Vec2;
  radius: number;
}): Vec2[] {
  // Number of segments (total points - 2)
  const N_SEGMENTS = 10;
  const N_POINTS = N_SEGMENTS + 2;

  const pts: Vec2[] = [];
  for (let i = 0; i < N_POINTS; i++) {
    const angle = (i * (Math.PI / 2)) / (N_POINTS - 1);

    pts.push([
      center[0] + radius * Math.cos(angle),
      center[1] + radius * Math.sin(angle),
    ]);
  }

  return pts;
}

// Rounded rect centered at (0,0)
function roundedRectangle(
  { CrossSection }: ManifoldToplevel,
  size: Vec2,
  cornerRadius: number,
): CrossSection {
  const w = size[0];
  const h = size[1];
  const basicArc = generateArc({
    center: [w / 2 - cornerRadius, h / 2 - cornerRadius],
    radius: cornerRadius,
  });

  // Reuse the basic arc and mirror & reverse as necessary for each corner of
  // the cube
  const topRight: Vec2[] = basicArc;
  const topLeft: Vec2[] = Array.from(basicArc.map(([x, y]) => [-x, y]));
  topLeft.reverse();
  const bottomLeft: Vec2[] = basicArc.map(([x, y]) => [-x, -y]);
  const bottomRight: Vec2[] = Array.from(basicArc.map(([x, y]) => [x, -y]));
  bottomRight.reverse();

  const vertices: Vec2[] = [
    ...topRight,
    ...topLeft,
    ...bottomLeft,
    ...bottomRight,
  ];

  return new CrossSection(vertices);
}

// A rounded block with a chamfered bottom edge. The shape is convex, so it is
// the hull of its outlines: the smaller one on the bed, the full one above
function chamferedBlock(
  wasm: ManifoldToplevel,
  [width, depth, height]: [number, number, number],
  radius: number,
  chamfer: number,
): Manifold {
  const outline = (inset: number, z: number) =>
    roundedRectangle(
      wasm,
      [width - 2 * inset, depth - 2 * inset],
      radius - inset,
    )
      .toPolygons()
      .flat()
      .map(([x, y]): [number, number, number] => [x, y, z]);

  return wasm.Manifold.hull([
    ...outline(chamfer, 0),
    ...outline(0, chamfer),
    ...outline(0, height),
  ]);
}

// The recipe's operations, done by Manifold
function engine(wasm: ManifoldToplevel): recipe.Engine<Manifold> {
  return {
    roundedBlock: (width, depth, height, radius, chamfer) =>
      chamfer > 0
        ? chamferedBlock(wasm, [width, depth, height], radius, chamfer)
        : roundedRectangle(wasm, [width, depth], radius).extrude(height),
    // "NonZero" also accepts outlines that go clockwise
    prism: (points, height) =>
      new wasm.CrossSection(points, "NonZero").extrude(height),
    move: (shape, offset) => shape.translate(offset),
    trimByPlane: (shape, normal, offset) => shape.trimByPlane(normal, offset),
    cut: (shape, tool) => shape.subtract(tool),
    join: (body, parts) => parts.reduce((res, part) => res.add(part), body),
  };
}

// The box (with clips), with origin where clips meet the box
export async function box(
  height: number,
  width: number,
  depth: number,
  radius: number,
  wall: number,
  bottom: number,
  chamfer: number,
): Promise<Manifold> {
  const wasm = await ManifoldModule.get();
  return recipe.box(
    engine(wasm),
    height,
    width,
    depth,
    radius,
    wall,
    bottom,
    chamfer,
  );
}
