import {
  fileForContentTypes,
  FileForRelThumbnail,
  to3dmodel,
} from "@jscadui/3mf-export";

import { strToU8, Zippable, zipSync } from "fflate";

interface To3MF {
  meshes: Array<Mesh3MF>;
  components: [];
  items: [{ objectID: string }];
  precision: number;
  header: Header;
}

interface Mesh3MF {
  id: string;
  vertices: Float32Array;
  indices: Uint32Array;
  name?: string;
}

interface Header {
  unit?: "micron" | "millimeter" | "centimeter" | "inch" | "foot" | "meter";
  title?: string;
  author?: string;
  description?: string;
  application?: string;
  creationDate?: string;
  license?: string;
  modificationDate?: string;
}

export function export3MF(vertices: Float32Array, indices: Uint32Array): Blob {
  const objectID = "1"; // ID of the object containing the mesh; starts at 1

  const to3mf: To3MF = {
    meshes: [{ vertices, indices, id: objectID }],
    components: [],
    items: [{ objectID }],
    precision: 7,

    header: {
      unit: "millimeter",
      title: "skapa-ikea-skadis",
      description: "",
      application: "",
    },
  };

  const model = to3dmodel(to3mf);

  const files: Zippable = {};

  const fileForRelThumbnail = new FileForRelThumbnail();
  fileForRelThumbnail.add3dModel("/3D/3dmodel.model"); // OPC part name, must start with slash
  files["3D/3dmodel.model"] = strToU8(model); // path in zip, does not start with slash
  files[fileForContentTypes.name] = strToU8(fileForContentTypes.content);
  files[fileForRelThumbnail.name] = strToU8(fileForRelThumbnail.content);
  const zipFile = zipSync(files);

  return new Blob([zipFile], {
    type: "application/vnd.ms-package.3dmanufacturing-3dmodel+xml",
  });
}
