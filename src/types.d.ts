declare module "@jscadui/3mf-export";

declare module "*.wasm?url";

declare module "replicad-opencascadejs/wasm?url" {
  const url: string;
  export default url;
}

declare module "*?raw" {
  const content: string;
  export default content;
}
