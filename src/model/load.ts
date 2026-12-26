import type { Dimensions, Request, Response } from "./step.worker";

type Result = {
  stepBlob: Blob;
  tmfBlob: Blob;
  positions: Float32Array;
  filename: string /* without extension */;
};

// A model loader, that builds the exact model in a worker and makes the files
// and triangles available when ready
export class ModelLoader {
  private worker = new Worker(new URL("./step.worker.ts", import.meta.url), {
    type: "module",
  });

  // The latest request, and its result when ready
  private id = 0;
  private filename = "";
  private result?: Result;

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<Response>) => {
      // Ignore answers to older requests: this ensures we can never take()
      // an outdated model
      if (data.id !== this.id) return;

      if ("error" in data) {
        console.error("Could not build the model:", data.error);
        return;
      }

      const { stepBlob, tmfBlob, positions } = data;
      this.result = { stepBlob, tmfBlob, positions, filename: this.filename };
    };
    this.worker.onerror = (e) => console.error("CAD worker failed:", e.message);
  }

  load(dimensions: Dimensions, filename: string) {
    this.result = undefined;
    this.filename = filename;
    const request: Request = { id: ++this.id, dimensions };
    this.worker.postMessage(request);
  }

  take(): undefined | Result {
    const result = this.result;
    // Ensure the model is taken only once
    this.result = undefined;
    return result;
  }
}
