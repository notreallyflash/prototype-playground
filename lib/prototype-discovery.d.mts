import type { PrototypeMetadata } from "./metadata.mjs";

export type Theme = "light" | "dark";

export declare const THEMES: readonly Theme[];
export declare const DOC_FILE: string;
export declare function prototypesDir(root: string): string;
export declare function thumbnailsDir(root: string): string;
export { thumbnailFileName, parseThumbnailFile } from "./thumbnail-name.mjs";
export declare function discoverPrototypes(root: string): {
  prototypes: { slug: string; metadata: PrototypeMetadata }[];
  errors: string[];
};
