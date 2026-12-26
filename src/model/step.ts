// The exact (CAD) version of the box: recipe.ts built with OpenCascade through
// replicad. The downloads are made from this solid.
//
// The kernel must be loaded (setOC) before calling anything here.
import {
  asDir,
  asPnt,
  cast,
  draw,
  drawRoundedRectangle,
  getOC,
  makeCompound,
} from "replicad";
import type { Drawing, Shape3D, Sketch } from "replicad";
import * as recipe from "./recipe";

// NOTE: all values are in mm

// Same facet size as the preview's corners (90° / 11)
const MESH_OPTIONS = { tolerance: 0.01, angularTolerance: Math.PI / 2 / 11 };

const extrude = (drawing: Drawing, height: number) =>
  (drawing.sketchOnPlane("XY") as Sketch).extrude(height) as Shape3D;

// OpenCascade keeps a shape in memory until delete() is called
function cut(shape: Shape3D, tool: Shape3D): Shape3D {
  const res = shape.cut(tool);
  shape.delete();
  tool.delete();
  return res;
}

// Cuts away everything behind a plane: the "half space" opposite the normal
function trimByPlane(
  shape: Shape3D,
  normal: [number, number, number],
  offset: number,
): Shape3D {
  const length = Math.hypot(...normal);
  const [x, y, z] = normal.map((v) => v / length);
  // The point of the plane closest to the origin, and one 1 mm behind it
  const origin = asPnt([offset * x, offset * y, offset * z]);
  const behind = asPnt([(offset - 1) * x, (offset - 1) * y, (offset - 1) * z]);
  const direction = asDir([x, y, z]);

  const oc = getOC();
  const plane = new oc.gp_Pln(origin, direction);
  const maker = new oc.BRepBuilderAPI_MakeFace(plane);
  const face = maker.Face();
  const halfSpace = new oc.BRepPrimAPI_MakeHalfSpace(face, behind);
  const solid = halfSpace.Solid();
  const tool = cast(solid) as Shape3D; // a copy, so the original can go too
  [origin, behind, direction, plane, maker, face, halfSpace, solid].forEach(
    (o) => o.delete(),
  );

  return cut(shape, tool);
}

// The recipe's operations, done by replicad
const engine: recipe.Engine<Shape3D> = {
  roundedBlock: (width, depth, height, radius, chamfer) => {
    const block = extrude(drawRoundedRectangle(width, depth, radius), height);
    if (!(chamfer > 0)) return block;

    const res = block.chamfer(chamfer, (edges) => edges.inPlane("XY", 0));
    block.delete();
    return res;
  },
  prism: ([first, ...rest], height) => {
    const pen = draw(first);
    rest.forEach((point) => pen.lineTo(point));
    return extrude(pen.close(), height);
  },
  move: (shape, offset) => shape.translate(offset),
  trimByPlane,
  cut,
  join: (body, parts) => {
    // Fusing all parts in one go is much faster than one by one
    const compound = makeCompound(parts) as Shape3D;
    const res = body.fuse(compound);
    body.delete();
    compound.delete();
    return res;
  },
};

// The box (with clips), with origin where clips meet the box.
// The caller must delete() the result.
export function box(
  height: number,
  width: number,
  depth: number,
  radius: number,
  wall: number,
  bottom: number,
  chamfer: number,
): Shape3D {
  return recipe.box(
    engine,
    height,
    width,
    depth,
    radius,
    wall,
    bottom,
    chamfer,
  );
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
