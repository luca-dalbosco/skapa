// Builds the downloadable files off the main thread, as the CAD kernel would
// otherwise freeze the page
import init from "replicad-opencascadejs";
import wasm from "replicad-opencascadejs/wasm?url";
import { setOC } from "replicad";
import { box, triangulate } from "./step";
import { export3MF } from "./export";

export type Dimensions = Parameters<typeof box>;
export type Request = { id: number; dimensions: Dimensions };
export type Response = { id: number } & (
  { stepBlob: Blob; tmfBlob: Blob; positions: Float32Array } | { error: string }
);

// Loaded right away, without waiting for the first request.
// 'print' silences OpenCascade's chatter.
const kernel = init({ locateFile: () => wasm, print: () => {} }).then(setOC);

// The newest request not yet built; newer requests supersede older ones
let latest: Request | undefined;

self.onmessage = ({ data }: MessageEvent<Request>) => {
  latest = data;
  // Build in a separate task, to let queued messages arrive first
  setTimeout(buildLatest);
};

async function buildLatest() {
  await kernel.catch(() => {}); // reported below
  const request = latest;
  if (request === undefined) return;
  latest = undefined;

  const { id, dimensions } = request;
  try {
    await kernel;
    const solid = box(...dimensions);
    try {
      const stepBlob = solid.blobSTEP();
      const { vertices, indices } = triangulate(solid);
      const tmfBlob = export3MF(vertices, indices);

      // The same triangles, unindexed, for the screen
      const positions = new Float32Array(3 * indices.length);
      indices.forEach((ix, i) => {
        positions.set(vertices.subarray(3 * ix, 3 * ix + 3), 3 * i);
      });

      const response: Response = { id, stepBlob, tmfBlob, positions };
      self.postMessage(response, { transfer: [positions.buffer] });
    } finally {
      solid.delete(); // Free the kernel's memory
    }
  } catch (error) {
    const response: Response = { id, error: String(error) };
    self.postMessage(response);
  }
}
